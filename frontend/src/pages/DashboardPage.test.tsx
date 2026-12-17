import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardData } from '../api/types';
import { formatDashboardWelcome, strings } from '../content/strings';
import { useApi } from '../api/useApi';
import { DashboardPage } from './DashboardPage';

vi.mock('../api/useApi', () => ({
  useApi: vi.fn(),
}));

const mockedUseApi = vi.mocked(useApi);

interface ApiState {
  data: DashboardData | null;
  error: unknown;
  loading: boolean;
}

function mockState(state: ApiState): void {
  // Cast through unknown so the test does not depend on extra fields useApi may return.
  mockedUseApi.mockReturnValue(state as unknown as ReturnType<typeof useApi>);
}

const sampleData: DashboardData = {
  user: { oid: 'oid-1', name: 'Ada Lovelace', email: 'ada@uts.edu.au', roles: ['staff'] },
  welcomeName: 'Ada',
};

describe('DashboardPage', () => {
  beforeEach(() => {
    mockedUseApi.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('requests /api/dashboard through useApi', () => {
    mockState({ data: null, error: null, loading: true });
    render(<DashboardPage />);
    expect(mockedUseApi).toHaveBeenCalled();
    expect(mockedUseApi.mock.calls[0]?.[0]).toBe('/api/dashboard');
  });

  it('shows an accessible loading indicator and no welcome while pending', () => {
    mockState({ data: null, error: null, loading: true });
    render(<DashboardPage />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(strings.dashboard.loading);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('renders the personalised welcome on success', () => {
    mockState({ data: sampleData, error: null, loading: false });
    render(<DashboardPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: formatDashboardWelcome('Ada') }),
    ).toBeInTheDocument();
    expect(formatDashboardWelcome('Ada')).toContain('Ada');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('falls back to the generic welcome when welcomeName is empty', () => {
    mockState({ data: { ...sampleData, welcomeName: '' }, error: null, loading: false });
    render(<DashboardPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: strings.dashboard.genericWelcome }),
    ).toBeInTheDocument();
  });

  it('falls back to the generic welcome when welcomeName is whitespace', () => {
    mockState({ data: { ...sampleData, welcomeName: '   ' }, error: null, loading: false });
    render(<DashboardPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: strings.dashboard.genericWelcome }),
    ).toBeInTheDocument();
  });

  it('renders the friendly error message for a 401 without exposing the status code', () => {
    const apiError = Object.assign(new Error('HTTP 401'), {
      status: 401,
      code: 'unauthorized',
    });
    mockState({ data: null, error: apiError, loading: false });
    render(<DashboardPage />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(strings.dashboard.errorMessage);
    expect(alert).not.toHaveTextContent('401');
    expect(alert).not.toHaveTextContent('unauthorized');
    expect(screen.queryByText(formatDashboardWelcome('Ada'))).toBeNull();
  });

  it('renders the friendly error message for a network failure', () => {
    mockState({ data: null, error: new TypeError('Failed to fetch'), loading: false });
    render(<DashboardPage />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(strings.dashboard.errorMessage);
    expect(alert).not.toHaveTextContent('Failed to fetch');
  });
});
