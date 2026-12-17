import { useCallback } from 'react';
import { useMsal } from '@azure/msal-react';
import { InteractionRequiredAuthError } from '@azure/msal-browser';

interface ApiScopeConfig {
  apiScope: string;
}

let apiScopePromise: Promise<string> | null = null;

function loadApiScope(): Promise<string> {
  if (!apiScopePromise) {
    apiScopePromise = fetch('/api/client-config', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`client_config_${response.status}`);
        }
        const config = (await response.json()) as ApiScopeConfig;
        if (typeof config.apiScope !== 'string' || config.apiScope.length === 0) {
          throw new Error('client_config_invalid');
        }
        return config.apiScope;
      })
      .catch((error: unknown) => {
        apiScopePromise = null;
        throw error;
      });
  }
  return apiScopePromise;
}

/**
 * Returns a function that acquires an access token for the RAD API as the
 * signed-in user (MSAL silent flow, redirect when interaction is required).
 */
export function useAcquireApiToken(): () => Promise<string> {
  const { instance, accounts } = useMsal();

  return useCallback(async (): Promise<string> => {
    const account = instance.getActiveAccount() ?? accounts[0];
    if (!account) {
      throw new Error('not_signed_in');
    }
    const scope = await loadApiScope();
    try {
      const result = await instance.acquireTokenSilent({ scopes: [scope], account });
      return result.accessToken;
    } catch (error: unknown) {
      if (error instanceof InteractionRequiredAuthError) {
        await instance.acquireTokenRedirect({ scopes: [scope], account });
      }
      throw error;
    }
  }, [instance, accounts]);
}

export default useAcquireApiToken;
