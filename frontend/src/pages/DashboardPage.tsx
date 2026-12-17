import type { JSX } from 'react';
import { useApi } from '../api/useApi';
import type { DashboardData } from '../api/types';
import { formatDashboardWelcome, strings } from '../content/strings';

/** API path for the dashboard payload. All requests go through the shared useApi hook and client. */
export const DASHBOARD_API_PATH = '/api/dashboard';

/**
 * Dashboard page shown after sign-in. It is rendered inside RequireAuth and
 * AuthenticatedLayout, so only authenticated users reach it.
 */
export function DashboardPage(): JSX.Element {
  const { data, error, loading } = useApi<DashboardData>(DASHBOARD_API_PATH);

  if (loading) {
    return (
      <section aria-busy="true" className="dashboard">
        <p role="status" aria-live="polite">
          {strings.dashboard.loading}
        </p>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="dashboard">
        <div role="alert">
          <h1>{strings.dashboard.errorTitle}</h1>
          <p>{strings.dashboard.errorMessage}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="dashboard" aria-labelledby="dashboard-welcome">
      <h1 id="dashboard-welcome">{formatDashboardWelcome(data.welcomeName)}</h1>
      <p>{strings.dashboard.intro}</p>
    </section>
  );
}

export default DashboardPage;
