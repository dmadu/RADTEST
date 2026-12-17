import { useEffect, useMemo, useState } from 'react';
import { useMsal } from '@azure/msal-react';
import { useAuthConfig } from '../auth/AuthConfigContext';
import { useLoginRequest } from '../auth/useLoginRequest';
import { createApiClient, type ApiClient } from './client';

/** '/api/dashboard' -> '/dashboard' when the base URL is '/api'. */
function stripBase(path: string, apiBaseUrl: string): string {
  const base = apiBaseUrl.replace(/\/+$/, '');
  if (base.startsWith('/') && (path === base || path.startsWith(`${base}/`))) {
    return path.slice(base.length) || '/';
  }
  return path;
}

export interface ApiQueryState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
}

/**
 * useApi()      -> memoised client with `get` and `post`, bound to the current
 *                  MSAL instance and the auth configuration.
 * useApi(path)  -> GET `path` on mount (and when it changes) and return
 *                  { data, error, loading }. `path` may be relative to the
 *                  API base URL ('/dashboard') or include it ('/api/dashboard').
 */
export function useApi(): ApiClient;
export function useApi<T>(path: string): ApiQueryState<T>;
export function useApi<T>(path?: string): ApiClient | ApiQueryState<T> {
  const { instance } = useMsal();
  const { apiScope, apiBaseUrl } = useAuthConfig();
  const loginRequest = useLoginRequest();

  const client = useMemo(
    () => createApiClient({ msalInstance: instance, apiScope, apiBaseUrl, loginRequest }),
    [instance, apiScope, apiBaseUrl, loginRequest],
  );

  const [state, setState] = useState<ApiQueryState<T>>({
    data: null,
    error: null,
    loading: path !== undefined,
  });

  const relativePath = path === undefined ? undefined : stripBase(path, apiBaseUrl);

  useEffect(() => {
    if (relativePath === undefined) {
      return undefined;
    }
    const controller = new AbortController();
    setState({ data: null, error: null, loading: true });
    client
      .get<T>(relativePath, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ data: null, error, loading: false });
      });
    return () => controller.abort();
  }, [client, relativePath]);

  return path === undefined ? client : state;
}
