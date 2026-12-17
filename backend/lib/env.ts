/**
 * Environment access. This module and config/ are the only places allowed to
 * read process.env. Everything else reads settings through sails.config.
 */

export const DEFAULT_PORT = '1337';
export const DEFAULT_LOG_LEVEL = 'info';
export const DEFAULT_NODE_ENV = 'development';
export const DEFAULT_DIRECTLINE_ENDPOINT = 'https://directline.botframework.com/v3/directline';
export const DEFAULT_GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0';
export const DEFAULT_GRAPH_OBO_SCOPES = 'https://graph.microsoft.com/User.Read';

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

/**
 * Returns the trimmed value, or the default when the variable is unset or
 * blank (undefined when no default is given).
 */
export function optionalEnv(name: string, defaultValue: string): string;
export function optionalEnv(name: string): string | undefined;
export function optionalEnv(name: string, defaultValue?: string): string | undefined {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    return defaultValue;
  }
  return value.trim();
}

/**
 * Splits a comma-separated value into trimmed, non-empty, de-duplicated items.
 */
export function parseList(value: string): string[] {
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return Array.from(new Set(items));
}

/** Port the HTTP server listens on (PORT, default 1337). */
export function getPort(): number {
  const raw = optionalEnv('PORT', DEFAULT_PORT);
  const port = Number.parseInt(raw, 10);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT value: ${raw}`);
  }
  return port;
}

/** Sails log level (LOG_LEVEL, default 'info'). */
export function getLogLevel(): string {
  return optionalEnv('LOG_LEVEL', DEFAULT_LOG_LEVEL);
}

/** Every env-backed setting, validated. Exposed to the app as sails.config.custom. */
export interface EnvSettings {
  port: number;
  nodeEnv: string;
  logLevel: string;
  entra: {
    tenantId: string;
    apiClientId: string;
    /** Accepted token audiences (ENTRA_API_AUDIENCE, comma-separated). */
    apiAudiences: string[];
    clientSecret: string;
    spaClientId: string;
    apiScope: string;
  };
  directLine: {
    secret: string;
    endpoint: string;
  };
  graph: {
    baseUrl: string;
    /** Default scopes for the on-behalf-of exchange (GRAPH_OBO_SCOPES). */
    oboScopes: string[];
  };
}

/**
 * Reads and validates every setting. Throws
 * "Missing required environment variable: NAME" for the first missing one.
 */
export function loadEnv(): EnvSettings {
  const oboScopes = parseList(optionalEnv('GRAPH_OBO_SCOPES', DEFAULT_GRAPH_OBO_SCOPES));
  const apiAudiences = parseList(requireEnv('ENTRA_API_AUDIENCE'));
  if (apiAudiences.length === 0) {
    throw new Error('Missing required environment variable: ENTRA_API_AUDIENCE');
  }

  return {
    port: getPort(),
    nodeEnv: optionalEnv('NODE_ENV', DEFAULT_NODE_ENV),
    logLevel: getLogLevel(),
    entra: {
      tenantId: requireEnv('ENTRA_TENANT_ID'),
      apiClientId: requireEnv('ENTRA_API_CLIENT_ID'),
      apiAudiences,
      clientSecret: requireEnv('ENTRA_CLIENT_SECRET'),
      spaClientId: requireEnv('ENTRA_SPA_CLIENT_ID'),
      apiScope: requireEnv('ENTRA_API_SCOPE'),
    },
    directLine: {
      secret: requireEnv('DIRECTLINE_SECRET'),
      endpoint: optionalEnv('DIRECTLINE_ENDPOINT', DEFAULT_DIRECTLINE_ENDPOINT),
    },
    graph: {
      baseUrl: optionalEnv('GRAPH_BASE_URL', DEFAULT_GRAPH_BASE_URL),
      oboScopes: oboScopes.length > 0 ? oboScopes : [DEFAULT_GRAPH_OBO_SCOPES],
    },
  };
}
