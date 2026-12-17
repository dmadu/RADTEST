import type { IPublicClientApplication, RedirectRequest } from '@azure/msal-browser';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { getActiveAccount } from '../auth/activeAccount';
import type { DirectLineTokenResponse, ErrorBody } from './types';

type ApiErrorBody = ErrorBody;

export const API_BASE_URL = '/api';

export type AccessTokenProvider = () => Promise<string>;

let accessTokenProvider: AccessTokenProvider | null = null;

/** Registered by the auth layer so every request carries the Bearer token. */
export function setAccessTokenProvider(provider: AccessTokenProvider | null): void {
  accessTokenProvider = provider;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const err = (value as { error: unknown }).error;
  return typeof err === 'object' && err !== null && 'code' in err;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessTokenProvider) {
    headers.Authorization = `Bearer ${await accessTokenProvider()}`;
  }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Network request failed');
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (isApiErrorBody(data)) {
      throw new ApiError(response.status, data.error.code, data.error.message);
    }
    throw new ApiError(response.status, 'server_error', 'Request failed');
  }
  return data as T;
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { method: 'GET', signal });
}

export function apiPost<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body, signal });
}

/** POST /api/copilot/token - Direct Line token bound to dl_<oid>. */
export function fetchCopilotToken(signal?: AbortSignal): Promise<DirectLineTokenResponse> {
  return apiPost<DirectLineTokenResponse>('/copilot/token', undefined, signal);
}

/* ------------------------------------------------------------------------- */
/* MSAL-bound client (used through the useApi hook)                           */
/* ------------------------------------------------------------------------- */

export interface ApiClientOptions {
  msalInstance: IPublicClientApplication;
  apiScope: string;
  apiBaseUrl: string;
  loginRequest: RedirectRequest;
}

export interface ApiClient {
  get<T>(path: string, signal?: AbortSignal): Promise<T>;
  post<T, B = unknown>(path: string, body?: B, signal?: AbortSignal): Promise<T>;
}

function fallbackCode(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 502:
    case 503:
    case 504:
      return 'upstream_error';
    default:
      return 'server_error';
  }
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/**
 * Creates a client that acquires an API access token silently for every
 * request and sends it as a Bearer header. When interaction is required (or
 * no account is signed in) it starts loginRedirect and sends no request.
 * Cookies are never sent and the token is never logged.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const { msalInstance, apiScope, apiBaseUrl, loginRequest } = options;

  async function acquireToken(): Promise<string> {
    const account = getActiveAccount(msalInstance);
    if (!account) {
      await msalInstance.loginRedirect(loginRequest);
      throw new ApiError(401, 'unauthorized', 'Sign-in is required.');
    }
    try {
      const result = await msalInstance.acquireTokenSilent({ scopes: [apiScope], account });
      return result.accessToken;
    } catch (error: unknown) {
      if (error instanceof InteractionRequiredAuthError) {
        await msalInstance.loginRedirect(loginRequest);
        throw new ApiError(401, 'unauthorized', 'Sign-in is required.');
      }
      throw new ApiError(401, 'unauthorized', 'Could not acquire an access token.');
    }
  }

  async function send<T>(method: 'GET' | 'POST', path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const token = await acquireToken();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(joinUrl(apiBaseUrl, path), {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials: 'omit',
        signal,
      });
    } catch {
      throw new ApiError(0, 'network_error', 'Network request failed');
    }

    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text) as unknown;
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      if (isApiErrorBody(data)) {
        throw new ApiError(response.status, data.error.code, data.error.message);
      }
      throw new ApiError(response.status, fallbackCode(response.status), 'Request failed');
    }
    return data as T;
  }

  return {
    get: <T>(path: string, signal?: AbortSignal) => send<T>('GET', path, undefined, signal),
    post: <T, B = unknown>(path: string, body?: B, signal?: AbortSignal) => send<T>('POST', path, body, signal),
  };
}
