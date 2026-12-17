import { PublicClientApplication, type Configuration, type RedirectRequest } from '@azure/msal-browser';

/** Public endpoint that returns the non-secret client configuration. */
export const CLIENT_CONFIG_PATH = '/api/client-config';

/** Public client configuration returned by GET /api/client-config. */
export interface ClientConfig {
  tenantId: string;
  spaClientId: string;
  apiScope: string;
  apiBaseUrl: string;
}

/** The settings MSAL needs: tenant, SPA client ID and the RAD API scope. */
export type AuthConfig = Pick<ClientConfig, 'tenantId' | 'spaClientId' | 'apiScope'>;

export type AuthConfigErrorReason = 'network_error' | 'http_error' | 'invalid_payload';

/** Raised when the auth configuration cannot be loaded. Never carries config values. */
export class AuthConfigError extends Error {
  readonly reason: AuthConfigErrorReason;
  readonly status?: number;

  constructor(reason: AuthConfigErrorReason, status?: number) {
    super(`Auth configuration unavailable (${reason}${status === undefined ? '' : ` ${status}`})`);
    this.name = 'AuthConfigError';
    this.reason = reason;
    this.status = status;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parseClientConfig(value: unknown): ClientConfig {
  if (typeof value !== 'object' || value === null) {
    throw new AuthConfigError('invalid_payload');
  }
  const record = value as Record<string, unknown>;
  const { tenantId, spaClientId, apiScope, apiBaseUrl } = record;
  if (
    !isNonEmptyString(tenantId) ||
    !isNonEmptyString(spaClientId) ||
    !isNonEmptyString(apiScope) ||
    !isNonEmptyString(apiBaseUrl)
  ) {
    throw new AuthConfigError('invalid_payload');
  }
  return {
    tenantId: tenantId.trim(),
    spaClientId: spaClientId.trim(),
    apiScope: apiScope.trim(),
    apiBaseUrl: apiBaseUrl.trim(),
  };
}

/** GET /api/client-config (public; no Authorization header). */
export async function fetchClientConfig(fetchFn: typeof fetch = fetch): Promise<ClientConfig> {
  let response: Response;
  try {
    response = await fetchFn(CLIENT_CONFIG_PATH, { headers: { Accept: 'application/json' } });
  } catch {
    throw new AuthConfigError('network_error');
  }
  if (!response.ok) {
    throw new AuthConfigError('http_error', response.status);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AuthConfigError('invalid_payload');
  }
  return parseClientConfig(body);
}

/** Build-time VITE_ENTRA_* values, when all three are set. */
function authConfigFromEnv(): AuthConfig | null {
  const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID;
  const spaClientId = import.meta.env.VITE_ENTRA_SPA_CLIENT_ID;
  const apiScope = import.meta.env.VITE_ENTRA_API_SCOPE;
  if (isNonEmptyString(tenantId) && isNonEmptyString(spaClientId) && isNonEmptyString(apiScope)) {
    return { tenantId: tenantId.trim(), spaClientId: spaClientId.trim(), apiScope: apiScope.trim() };
  }
  return null;
}

/**
 * Resolves the auth configuration: the VITE_ENTRA_* build values when all
 * three are set, otherwise GET /api/client-config. Rejects with AuthConfigError.
 */
export async function resolveAuthConfig(): Promise<AuthConfig> {
  const fromEnv = authConfigFromEnv();
  if (fromEnv) {
    return fromEnv;
  }
  const { tenantId, spaClientId, apiScope } = await fetchClientConfig();
  return { tenantId, spaClientId, apiScope };
}

export function buildMsalConfiguration(config: AuthConfig): Configuration {
  return {
    auth: {
      clientId: config.spaClientId,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      redirectUri: window.location.origin,
      postLogoutRedirectUri: window.location.origin,
      navigateToLoginRequestUrl: true,
    },
    cache: {
      cacheLocation: 'sessionStorage',
      storeAuthStateInCookie: false,
    },
  };
}

export function buildLoginRequest(config: Pick<AuthConfig, 'apiScope'>): RedirectRequest {
  return {
    scopes: ['openid', 'profile', 'email', config.apiScope],
  };
}

export function createMsalInstance(config: AuthConfig): PublicClientApplication {
  return new PublicClientApplication(buildMsalConfiguration(config));
}

/** Aliases used by bootstrap.tsx. */
export const createMsalConfig = buildMsalConfiguration;
export const createLoginRequest = buildLoginRequest;
