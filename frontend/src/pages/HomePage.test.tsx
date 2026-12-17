import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { InteractionStatus, type RedirectRequest } from '@azure/msal-browser';
import { HomePage } from './HomePage';
import { strings } from '../content/strings';

const mocks = vi.hoisted(() => {
  const state: { inProgress: string; isAuthenticated: boolean } = {
    inProgress: 'none',
    isAuthenticated: false,
  };
  return {
    state,
    loginRedirect: vi.fn<[RedirectRequest], Promise<void>>(),
    apiScope: 'api://rad-api-test/access_as_user',
  };
});

vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({
    instance: { loginRedirect: mocks.loginRedirect },
    inProgress: mocks.state.inProgress,
    accounts: [],
  }),
  useIsAuthenticated: () => mocks.state.isAuthenticated,
}));

vi.mock('../auth/useLoginRequest', () => {
  const useLoginRequest = (): RedirectRequest => ({ scopes: [mocks.apiScope] });
  return { useLoginRequest, default: useLoginRequest };
});

const DASHBOARD_STUB_TEXT = 'dashboard-stub';

function renderHome(): void {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/dashboard" element={<div data-testid={DASHBOARD_STUB_TEXT} />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('HomePage', () => {
  beforeEach(() => {
    mocks.state.inProgress = InteractionStatus.None;
    mocks.state.isAuthenticated = false;
    mocks.loginRedirect.mockReset();
    mocks.loginRedirect.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it('renders welcome copy and an accessible Login button when unauthenticated', () => {
    renderHome();

    expect(screen.getByRole('heading', { name: strings.home.title })).toBeTruthy();
    expect(screen.getByText(strings.home.intro)).toBeTruthy();

    const button = screen.getByRole('button', { name: strings.home.loginAriaLabel });
    expect(button.tagName).toBe('BUTTON');
    expect(button.textContent).toBe(strings.home.loginButton);
    expect(screen.queryByTestId(DASHBOARD_STUB_TEXT)).toBeNull();
  });

  it('calls loginRedirect once with the API scope when Login is activated', async () => {
    renderHome();

    const button = screen.getByRole('button', { name: strings.home.loginAriaLabel });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(mocks.loginRedirect).toHaveBeenCalledTimes(1);
    const request = mocks.loginRedirect.mock.calls[0][0];
    expect(request.scopes).toContain(mocks.apiScope);
  });

  it('does not start a second loginRedirect while the first is pending', async () => {
    mocks.loginRedirect.mockImplementation(() => new Promise<void>(() => undefined));
    renderHome();

    const button = screen.getByRole('button', { name: strings.home.loginAriaLabel });
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });

    expect(mocks.loginRedirect).toHaveBeenCalledTimes(1);
  });

  it('handles a rejected loginRedirect without an unhandled rejection or raw codes', async () => {
    mocks.loginRedirect.mockRejectedValue(new Error('user_cancelled: AADB2C90091'));
    renderHome();

    const button = screen.getByRole('button', { name: strings.home.loginAriaLabel });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(mocks.loginRedirect).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/AADB2C90091|user_cancelled/)).toBeNull();
    const again = screen.getByRole('button', { name: strings.home.loginAriaLabel });
    expect((again as HTMLButtonElement).disabled).toBe(false);
  });

  it('navigates to /dashboard when authenticated and no interaction is in progress', () => {
    mocks.state.isAuthenticated = true;
    renderHome();

    expect(screen.getByTestId(DASHBOARD_STUB_TEXT)).toBeTruthy();
    expect(screen.queryByRole('button', { name: strings.home.loginAriaLabel })).toBeNull();
  });

  it('does not redirect or trigger login while an interaction is in progress', () => {
    mocks.state.inProgress = InteractionStatus.HandleRedirect;
    mocks.state.isAuthenticated = true;
    renderHome();

    expect(screen.queryByTestId(DASHBOARD_STUB_TEXT)).toBeNull();
    expect(screen.queryByRole('button', { name: strings.home.loginAriaLabel })).toBeNull();
    expect(mocks.loginRedirect).not.toHaveBeenCalled();
  });

  it('does not render a chat bubble or chat toggle', () => {
    renderHome();

    expect(screen.queryByRole('button', { name: /chat|copilot/i })).toBeNull();
    expect(screen.queryByTestId('chat-bubble')).toBeNull();
    expect(screen.queryByTestId('chat-toggle')).toBeNull();
    expect(document.querySelector('[aria-expanded]')).toBeNull();
  });
});
