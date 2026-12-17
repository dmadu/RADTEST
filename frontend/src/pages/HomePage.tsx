import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Navigate } from 'react-router-dom';
import { useIsAuthenticated, useMsal } from '@azure/msal-react';
import { InteractionStatus } from '@azure/msal-browser';
import { useLoginRequest } from '../auth/useLoginRequest';
import { strings } from '../content/strings';

const DASHBOARD_PATH = '/dashboard';

/**
 * RAD home page: the pre-login entry point.
 *
 * - Shows welcome copy and a native, keyboard-accessible Login button.
 * - Starts MSAL loginRedirect with the API scope (via useLoginRequest).
 * - Waits for MSAL to finish any interaction (including the redirect
 *   response handled in bootstrap) before deciding to render the button
 *   or redirect, so a second loginRedirect is never started.
 * - Authenticated users are sent to /dashboard with replace.
 *
 * Error/retry UI for failed sign-in is intentionally out of scope.
 */
export function HomePage(): ReactElement {
  const { instance, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const loginRequest = useLoginRequest();
  const [isStarting, setIsStarting] = useState<boolean>(false);
  // Guards synchronously: two clicks in the same tick both see isStarting=false.
  const startingRef = useRef<boolean>(false);
  const isMounted = useRef<boolean>(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const isIdle = inProgress === InteractionStatus.None;

  const handleLogin = useCallback((): void => {
    if (!isIdle || startingRef.current) {
      return;
    }
    startingRef.current = true;
    setIsStarting(true);
    instance.loginRedirect(loginRequest).catch(() => {
      // Failed/cancelled sign-in UI is handled by a separate task.
      // Swallow the rejection so it never becomes unhandled and never
      // surfaces raw MSAL error codes to the user.
      startingRef.current = false;
      if (isMounted.current) {
        setIsStarting(false);
      }
    });
  }, [instance, isIdle, loginRequest]);

  if (isIdle && isAuthenticated) {
    return <Navigate to={DASHBOARD_PATH} replace />;
  }

  return (
    <section className="home-page" aria-labelledby="home-title">
      <h1 id="home-title">{strings.home.title}</h1>
      <p className="home-page__intro">{strings.home.intro}</p>
      {isIdle ? (
        <button
          type="button"
          className="home-page__login"
          aria-label={strings.home.loginAriaLabel}
          onClick={handleLogin}
          disabled={isStarting}
        >
          {strings.home.loginButton}
        </button>
      ) : (
        <p className="home-page__status" role="status" aria-live="polite">
          {strings.home.signingIn}
        </p>
      )}
    </section>
  );
}

export default HomePage;
