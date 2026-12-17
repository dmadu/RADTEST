import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useIsAuthenticated, useMsal } from '@azure/msal-react';
import { InteractionStatus } from '@azure/msal-browser';
import { useLoginRequest } from '../auth/useLoginRequest';
import { captureAuthError } from '../auth/authErrorCapture';
import { strings } from '../content/strings';

export interface RequireAuthProps {
  children: ReactNode;
}

/**
 * Generic route guard.
 *
 * - Renders children only when MSAL reports an authenticated account.
 * - When unauthenticated and MSAL is idle (InteractionStatus.None), starts
 *   instance.loginRedirect exactly once with the shared login request.
 * - While MSAL is busy or a redirect is pending, shows an accessible status
 *   message and never renders the protected children.
 * - A rejected loginRedirect is routed into the shared auth error capture.
 */
export function RequireAuth({ children }: RequireAuthProps): JSX.Element {
  const { instance, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const loginRequest = useLoginRequest();

  // Survives React StrictMode's simulated unmount/remount, so the redirect
  // can never be started twice from the same guard instance.
  const redirectStartedRef = useRef(false);
  const [redirectFailed, setRedirectFailed] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      return;
    }
    if (inProgress !== InteractionStatus.None) {
      return;
    }
    if (redirectStartedRef.current) {
      return;
    }
    redirectStartedRef.current = true;

    instance.loginRedirect(loginRequest).catch((error: unknown) => {
      // Do not reset the ref: retrying is the job of the auth error display,
      // not an automatic redirect loop.
      captureAuthError(error);
      setRedirectFailed(true);
    });
  }, [isAuthenticated, inProgress, instance, loginRequest]);

  if (isAuthenticated) {
    return <>{children}</>;
  }

  if (redirectFailed) {
    return (
      <p className="require-auth__status" role="alert">
        {strings.authGuard.redirectFailed}
      </p>
    );
  }

  const message =
    inProgress !== InteractionStatus.None
      ? strings.authGuard.checking
      : strings.authGuard.redirecting;

  return (
    <p className="require-auth__status" role="status" aria-live="polite">
      {message}
    </p>
  );
}

export default RequireAuth;
