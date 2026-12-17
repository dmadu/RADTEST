import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet } from 'react-router-dom';
import { InteractionStatus } from '@azure/msal-browser';
import { AppRoutes } from './App';

const loginRedirect = vi.fn<[unknown], Promise<void>>();
const msalState: { isAuthenticated: boolean } = { isAuthenticated: false };

vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({
    instance: { loginRedirect },
    inProgress: InteractionStatus.None,
    accounts: msalState.isAuthenticated ? [{ homeAccountId: 'acc-1' }] : [],
  }),
  useIsAuthenticated: () => msalState.isAuthenticated,
}));

vi.mock('./auth/useLoginRequest', () => ({
  useLoginRequest: () => ({ scopes: ['openid'] }),
}));

vi.mock('./auth/authErrorCapture', () => ({
  captureAuthError: vi.fn(),
}));

vi.mock('./layouts/AppLayout', () => ({
  AppLayout: () => (
    <div data-testid="app-layout">
      <Outlet />
    </div>
  ),
}));

vi.mock('./pages/HomePage', () => ({
  HomePage: () => <p>home-page</p>,
}));

vi.mock('./pages/DashboardPage', () => ({
  DashboardPage: () => <p>dashboard-page</p>,
}));

vi.mock('./pages/NotFoundPage', () => ({
  NotFoundPage: () => <p>not-found-page</p>,
}));

describe('App routing for /dashboard', () => {
  beforeEach(() => {
    loginRedirect.mockReset();
    loginRedirect.mockResolvedValue(undefined);
    msalState.isAuthenticated = false;
  });

  it('redirects unauthenticated users and never shows dashboard content', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await waitFor(() => expect(loginRedirect).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('dashboard-page')).toBeNull();
  });

  it('shows DashboardPage inside AuthenticatedLayout for authenticated users', () => {
    msalState.isAuthenticated = true;

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const layout = screen.getByTestId('authenticated-layout');
    expect(layout).toContainElement(screen.getByText('dashboard-page'));
    expect(loginRedirect).not.toHaveBeenCalled();
  });

  it('keeps public routes unguarded', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByText('home-page')).toBeInTheDocument();
    expect(loginRedirect).not.toHaveBeenCalled();
  });

  it('keeps the not-found route unguarded', () => {
    render(
      <MemoryRouter initialEntries={['/does-not-exist']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByText('not-found-page')).toBeInTheDocument();
    expect(loginRedirect).not.toHaveBeenCalled();
  });
});
