import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PublicClientApplication } from '@azure/msal-browser';
import { MsalProvider } from '@azure/msal-react';
import App from '../App';
import { setAccessTokenProvider } from '../api/client';
import { strings } from '../content/strings';
import { AuthConfigProvider, type AuthConfigContextValue } from './AuthConfigContext';
import { getActiveAccount, handleRedirectAndSetActiveAccount, registerActiveAccountEvents } from './activeAccount';
import { captureAuthError, getAuthErrorStore, registerAuthErrorCapture } from './authErrorCapture';
import { createLoginRequest, createMsalConfig, fetchClientConfig } from './msalConfig';
import { UserProvider } from './UserContext';

function BootstrapError(): JSX.Element {
  return (
    <main role="alert">
      <h1>{strings.bootstrap.errorTitle}</h1>
      <p>{strings.bootstrap.errorMessage}</p>
    </main>
  );
}

export async function bootstrap(
  container: HTMLElement | null = document.getElementById('root'),
): Promise<void> {
  if (!container) {
    throw new Error('Root element not found');
  }
  const root = createRoot(container);

  try {
    const clientConfig = await fetchClientConfig();
    const instance = new PublicClientApplication(createMsalConfig(clientConfig));
    await instance.initialize();
    registerActiveAccountEvents(instance);
    registerAuthErrorCapture(instance, getAuthErrorStore());

    try {
      await handleRedirectAndSetActiveAccount(instance);
    } catch (error: unknown) {
      // A failed or cancelled redirect must not replace the app with the
      // bootstrap error screen; it is shown through the auth error store.
      captureAuthError(error);
    }

    // Module-level API helpers (e.g. fetchCopilotToken) send this token.
    setAccessTokenProvider(async () => {
      const account = getActiveAccount(instance);
      if (!account) {
        throw new Error('not_signed_in');
      }
      const result = await instance.acquireTokenSilent({ scopes: [clientConfig.apiScope], account });
      return result.accessToken;
    });

    const authConfig: AuthConfigContextValue = {
      ...clientConfig,
      loginRequest: createLoginRequest(clientConfig),
    };

    root.render(
      <StrictMode>
        <MsalProvider instance={instance}>
          <AuthConfigProvider value={authConfig}>
            <UserProvider>
              <App />
            </UserProvider>
          </AuthConfigProvider>
        </MsalProvider>
      </StrictMode>,
    );
  } catch {
    root.render(
      <StrictMode>
        <BootstrapError />
      </StrictMode>,
    );
  }
}
