import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { pcaCtor } = vi.hoisted(() => ({ pcaCtor: vi.fn() }));

vi.mock('@azure/msal-browser', () => ({
  PublicClientApplication: class {
    constructor(cfg: unknown) {
      pcaCtor(cfg);
    }
  },
}));

import {
  AuthConfigError,
  CLIENT_CONFIG_PATH,
  buildLoginRequest,
  buildMsalConfiguration,
  createMsalInstance,
  resolveAuthConfig,
} from './msalConfig';

type FetchFn = typeof fetch;

function fakeResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

const serverConfig = {
  tenantId: 'server-tenant',
  spaClientId: 'server-spa-client',
  apiScope: 'api://server-api/access_as_user',
  apiBaseUrl: '/api',
};

describe('resolveAuthConfig', () => {
  let fetchMock: ReturnType<typeof vi.fn<Parameters<FetchFn>, ReturnType<FetchFn>>>;

  beforeEach(() => {
    fetchMock = vi.fn<Parameters<FetchFn>, ReturnType<FetchFn>>();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('uses VITE_ env values when all three are set and does not call fetch', async () => {
    vi.stubEnv('VITE_ENTRA_TENANT_ID', 'env-tenant');
    vi.stubEnv('VITE_ENTRA_SPA_CLIENT_ID', 'env-spa');
    vi.stubEnv('VITE_ENTRA_API_SCOPE', 'api://env-api/access_as_user');

    await expect(resolveAuthConfig()).resolves.toEqual({
      tenantId: 'env-tenant',
      spaClientId: 'env-spa',
      apiScope: 'api://env-api/access_as_user',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to /api/client-config without Authorization when a VITE_ var is missing', async () => {
    vi.stubEnv('VITE_ENTRA_TENANT_ID', 'env-tenant');
    vi.stubEnv('VITE_ENTRA_SPA_CLIENT_ID', '');
    vi.stubEnv('VITE_ENTRA_API_SCOPE', 'api://env-api/access_as_user');
    fetchMock.mockResolvedValue(fakeResponse(200, serverConfig));

    await expect(resolveAuthConfig()).resolves.toEqual({
      tenantId: 'server-tenant',
      spaClientId: 'server-spa-client',
      apiScope: 'api://server-api/access_as_user',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(CLIENT_CONFIG_PATH);
    const headers = new Headers(init?.headers);
    expect(headers.has('Authorization')).toBe(false);
  });

  it('rejects with AuthConfigError on a non-2xx response', async () => {
    vi.stubEnv('VITE_ENTRA_TENANT_ID', '');
    vi.stubEnv('VITE_ENTRA_SPA_CLIENT_ID', '');
    vi.stubEnv('VITE_ENTRA_API_SCOPE', '');
    fetchMock.mockResolvedValue(fakeResponse(500, { error: { code: 'server_error', message: 'x' } }));

    const promise = resolveAuthConfig();
    await expect(promise).rejects.toBeInstanceOf(AuthConfigError);
    await expect(promise).rejects.toMatchObject({ reason: 'http_error', status: 500 });
  });

  it('rejects with AuthConfigError when fields are missing', async () => {
    vi.stubEnv('VITE_ENTRA_TENANT_ID', '');
    vi.stubEnv('VITE_ENTRA_SPA_CLIENT_ID', '');
    vi.stubEnv('VITE_ENTRA_API_SCOPE', '');
    fetchMock.mockResolvedValue(fakeResponse(200, { tenantId: 't', apiBaseUrl: '/api' }));

    await expect(resolveAuthConfig()).rejects.toMatchObject({
      name: 'AuthConfigError',
      reason: 'invalid_payload',
    });
  });

  it('rejects with AuthConfigError when fields are empty', async () => {
    vi.stubEnv('VITE_ENTRA_TENANT_ID', '');
    vi.stubEnv('VITE_ENTRA_SPA_CLIENT_ID', '');
    vi.stubEnv('VITE_ENTRA_API_SCOPE', '');
    fetchMock.mockResolvedValue(
      fakeResponse(200, { tenantId: 't', spaClientId: '  ', apiScope: '', apiBaseUrl: '/api' }),
    );

    await expect(resolveAuthConfig()).rejects.toBeInstanceOf(AuthConfigError);
  });
});

describe('createMsalInstance', () => {
  afterEach(() => {
    pcaCtor.mockReset();
  });

  it('configures the tenant authority, client ID and origin redirect URI', () => {
    const config = { tenantId: 'tenant-123', spaClientId: 'spa-456', apiScope: 'api://x/y' };
    createMsalInstance(config);

    expect(pcaCtor).toHaveBeenCalledTimes(1);
    const expected = {
      auth: {
        clientId: 'spa-456',
        authority: 'https://login.microsoftonline.com/tenant-123',
        redirectUri: window.location.origin,
      },
      cache: {
        cacheLocation: 'sessionStorage',
        storeAuthStateInCookie: false,
      },
    };
    expect(pcaCtor.mock.calls[0]?.[0]).toMatchObject(expected);
    expect(buildMsalConfiguration(config)).toMatchObject(expected);
  });
});

describe('buildLoginRequest', () => {
  it('requests the OpenID scopes and the RAD API scope', () => {
    expect(buildLoginRequest({ apiScope: 'api://x/y' })).toEqual({
      scopes: ['openid', 'profile', 'email', 'api://x/y'],
    });
  });
});
