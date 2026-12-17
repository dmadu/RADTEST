import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  InteractionRequiredAuthError,
  type AccountInfo,
  type IPublicClientApplication,
  type RedirectRequest,
} from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { useAuthConfig } from '../auth/AuthConfigContext';
import { useLoginRequest } from '../auth/useLoginRequest';
import { getActiveAccount } from '../auth/activeAccount';
import { ApiError, createApiClient } from './client';
import { useApi } from './useApi';

vi.mock('@azure/msal-react', () => ({ useMsal: vi.fn() }));
vi.mock('../auth/AuthConfigContext', () => ({ useAuthConfig: vi.fn() }));
vi.mock('../auth/useLoginRequest', () => ({ useLoginRequest: vi.fn() }));
vi.mock('../auth/activeAccount', () => ({ getActiveAccount: vi.fn() }));

const API_SCOPE = 'api://rad-api/access_as_user';
const API_BASE_URL = '/api';
const MOCK_TOKEN = 'mock-token';

const account: AccountInfo = {
  homeAccountId: 'home-id',
  environment: 'login.microsoftonline.com',
  tenantId: 'tenant-id',
  username: 'user@uts.edu.au',
  localAccountId: 'local-id',
  name: 'Test User',
};

const loginRequest: RedirectRequest = { scopes: ['openid', 'profile', API_SCOPE] };

interface MockMsal {
  acquireTokenSilent: ReturnType<typeof vi.fn>;
  loginRedirect: ReturnType<typeof vi.fn>;
}

function createMockMsal(): MockMsal {
  return {
    acquireTokenSilent: vi.fn().mockResolvedValue({ accessToken: MOCK_TOKEN }),
    loginRedirect: vi.fn().mockResolvedValue(undefined),
  };
}

function asInstance(mock: MockMsal): IPublicClientApplication {
  return mock as unknown as IPublicClientApplication;
}

function mockResponse(status: number, bodyText: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(bodyText),
  } as unknown as Response;
}

function headersOf(call: unknown[]): Record<string, string> {
  const init = call[1] as RequestInit;
  return init.headers as Record<string, string>;
}

describe('createApiClient', () => {
  let msal: MockMsal;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    msal = createMockMsal();
    fetchMock = vi.fn().mockResolvedValue(mockResponse(200, JSON.stringify({ ok: true })));
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(getActiveAccount).mockReturnValue(account);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function client() {
    return createApiClient({
      msalInstance: asInstance(msal),
      apiScope: API_SCOPE,
      apiBaseUrl: API_BASE_URL,
      loginRequest,
    });
  }

  it('acquires a token silently with the API scope and active account and sends it as Bearer', async () => {
    await client().get('/dashboard');
    expect(msal.acquireTokenSilent).toHaveBeenCalledWith({ scopes: [API_SCOPE], account });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const headers = headersOf(fetchMock.mock.calls[0]);
    expect(headers.Authorization).toBe(`Bearer ${MOCK_TOKEN}`);
    expect(headers.Accept).toBe('application/json');
  });

  it('uses credentials omit and no Cookie header for get and post', async () => {
    const api = client();
    await api.get('/projects');
    await api.post('/copilot/token', { a: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.credentials).toBe('omit');
      const headerNames = Object.keys(headersOf(call)).map((h) => h.toLowerCase());
      expect(headerNames).not.toContain('cookie');
    }
  });

  it('serialises post bodies as JSON with Content-Type and uses the configured base URL', async () => {
    await client().post<{ ok: boolean }, { message: string }>('/copilot/token', { message: 'hi' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/copilot/token');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ message: 'hi' }));
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('prefixes get paths with the configured base URL', async () => {
    const api = createApiClient({
      msalInstance: asInstance(msal),
      apiScope: API_SCOPE,
      apiBaseUrl: 'https://rad.example/api/',
      loginRequest,
    });
    await api.get('projects');
    expect(fetchMock.mock.calls[0][0]).toBe('https://rad.example/api/projects');
  });

  it('resolves 2xx JSON responses to the typed body', async () => {
    const body = { items: [{ id: 'p1', name: 'Project' }] };
    fetchMock.mockResolvedValueOnce(mockResponse(200, JSON.stringify(body)));
    const result = await client().get<{ items: { id: string; name: string }[] }>('/projects');
    expect(result).toEqual(body);
    expect(result.items[0].id).toBe('p1');
  });

  it('rejects a 403 error body with a typed ApiError', async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse(403, JSON.stringify({ error: { code: 'forbidden', message: 'Missing role' } })),
    );
    const promise = client().get('/projects');
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await promise.catch((error: unknown) => {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(403);
      expect(apiError.code).toBe('forbidden');
      expect(apiError.message).toBe('Missing role');
    });
  });

  it('rejects a non-JSON error body with the fallback code and no raw HTML', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(500, '<html><body>Stack trace here</body></html>'));
    const error = await client()
      .get('/projects')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(500);
    expect(apiError.code).toBe('server_error');
    expect(apiError.message).not.toContain('<html>');
  });

  it('maps fallback codes from status when the body is empty', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(502, ''));
    const error = (await client()
      .get('/me')
      .catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('upstream_error');
    expect(error.status).toBe(502);
  });

  it('redirects to login on InteractionRequiredAuthError and sends no request', async () => {
    msal.acquireTokenSilent.mockRejectedValueOnce(
      new InteractionRequiredAuthError('interaction_required', 'Interaction required'),
    );
    await expect(client().get('/dashboard')).rejects.toBeInstanceOf(ApiError);
    expect(msal.loginRedirect).toHaveBeenCalledWith(loginRequest);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('redirects to login when there is no active account and sends no request', async () => {
    vi.mocked(getActiveAccount).mockReturnValue(null);
    await expect(client().post('/copilot/token')).rejects.toBeInstanceOf(ApiError);
    expect(msal.acquireTokenSilent).not.toHaveBeenCalled();
    expect(msal.loginRedirect).toHaveBeenCalledWith(loginRequest);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never logs the access token', async () => {
    const spies = [
      vi.spyOn(console, 'log').mockImplementation(() => undefined),
      vi.spyOn(console, 'info').mockImplementation(() => undefined),
      vi.spyOn(console, 'warn').mockImplementation(() => undefined),
      vi.spyOn(console, 'error').mockImplementation(() => undefined),
      vi.spyOn(console, 'debug').mockImplementation(() => undefined),
    ];
    fetchMock.mockResolvedValueOnce(mockResponse(401, 'not json'));
    await client()
      .get('/dashboard')
      .catch(() => undefined);
    for (const spy of spies) {
      const logged = JSON.stringify(spy.mock.calls);
      expect(logged).not.toContain(MOCK_TOKEN);
      spy.mockRestore();
    }
  });
});

describe('useApi', () => {
  let msal: MockMsal;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    msal = createMockMsal();
    fetchMock = vi.fn().mockResolvedValue(mockResponse(200, JSON.stringify({ welcomeName: 'Test' })));
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(getActiveAccount).mockReturnValue(account);
    vi.mocked(useMsal).mockReturnValue({ instance: asInstance(msal) } as unknown as ReturnType<typeof useMsal>);
    vi.mocked(useAuthConfig).mockReturnValue({
      tenantId: 'tenant-id',
      spaClientId: 'spa-client-id',
      apiScope: API_SCOPE,
      apiBaseUrl: API_BASE_URL,
    } as unknown as ReturnType<typeof useAuthConfig>);
    vi.mocked(useLoginRequest).mockReturnValue(loginRequest as unknown as ReturnType<typeof useLoginRequest>);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('returns working get and post bound to MSAL and the auth config', async () => {
    const { result } = renderHook(() => useApi());
    const data = await result.current.get<{ welcomeName: string }>('/dashboard');
    expect(data.welcomeName).toBe('Test');
    await result.current.post('/copilot/token', {});

    expect(msal.acquireTokenSilent).toHaveBeenCalledWith({ scopes: [API_SCOPE], account });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/dashboard');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/copilot/token');
    expect(headersOf(fetchMock.mock.calls[1]).Authorization).toBe(`Bearer ${MOCK_TOKEN}`);
  });

  it('memoises the client across renders', () => {
    const { result, rerender } = renderHook(() => useApi());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
