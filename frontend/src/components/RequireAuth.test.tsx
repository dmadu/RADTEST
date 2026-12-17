import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { InteractionStatus } from '@azure/msal-browser';
import { RequireAuth } from './RequireAuth';
import { strings } from '../content/strings';

const loginRedirect = vi.fn<[unknown], Promise<void>>();
const msalState: { inProgress: InteractionStatus; isAuthenticated: boolean } = {
  inProgress: InteractionStatus.None,
  isAuthenticated: false,
};

vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({
    instance: { loginRedirect },
    inProgress: msalState.inProgress,
    accounts: msalState.isAuthenticated ? [{ homeAccountId: 'acc-1' }] : [],
  }),
  useIsAuthenticated: () => msalState.isAuthenticated,
}));

const loginRequest = { scopes: ['openid', 'profile', 'api://rad/access'] };
vi.mock('../auth/useLoginRequest', () => ({
  useLoginRequest: () => loginRequest,
}));

const captureAuthError = vi.fn<[unknown], void>();
vi.mock('../auth/authErrorCapture', () => ({
  captureAuthError: (error: unknown) => captureAuthError(error),
}));

function Protected(): JSX.Element {
  return <p>protected-content</p>;
}

describe('RequireAuth', () => {
  beforeEach(() => {
    loginRedirect.mockReset();
    loginRedirect.mockResolvedValue(undefined);
    captureAuthError.mockReset();
    msalState.inProgress = InteractionStatus.None;
    msalState.isAuthenticated = false;
  });

  it('redirects to sign-in once when unauthenticated and idle', async () => {
    render(
      <StrictMode>
        <RequireAuth>
          <Protected />
        </RequireAuth>
      </StrictMode>,
    );

    await waitFor(() => expect(loginRedirect).toHaveBeenCalledTimes(1));
    expect(loginRedirect).toHaveBeenCalledWith(loginRequest);
    expect(screen.getByRole('status')).toHaveTextContent(strings.authGuard.redirecting);
    expect(screen.queryByText('protected-content')).toBeNull();
  });

  it('shows the loading message and does not redirect while an interaction is in progress', () => {
    msalState.inProgress = InteractionStatus.HandleRedirect;

    render(
      <RequireAuth>
        <Protected />
      </RequireAuth>,
    );

    expect(loginRedirect).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(strings.authGuard.checking);
    expect(screen.queryByText('protected-content')).toBeNull();
  });

  it('renders children when authenticated', () => {
    msalState.isAuthenticated = true;

    render(
      <RequireAuth>
        <Protected />
      </RequireAuth>,
    );

    expect(screen.getByText('protected-content')).toBeInTheDocument();
    expect(loginRedirect).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('passes a rejected loginRedirect to the auth error capture', async () => {
    const failure = new Error('interaction_in_progress');
    loginRedirect.mockRejectedValue(failure);

    render(
      <RequireAuth>
        <Protected />
      </RequireAuth>,
    );

    await waitFor(() => expect(captureAuthError).toHaveBeenCalledWith(failure));
    expect(loginRedirect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(strings.authGuard.redirectFailed);
    expect(screen.queryByText('interaction_in_progress')).toBeNull();
    expect(screen.queryByText('protected-content')).toBeNull();
  });
});
