import { Link, Outlet } from 'react-router-dom';
import { strings } from '../content/strings';

export function AppLayout(): JSX.Element {
  return (
    <div>
      <header>
        <nav aria-label={strings.nav.ariaLabel}>
          <Link to="/">{strings.nav.home}</Link> <Link to="/dashboard">{strings.nav.dashboard}</Link>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
