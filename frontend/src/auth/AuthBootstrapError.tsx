import { strings } from '../content/strings';

/** Minimal, readable message shown when auth configuration or MSAL init fails. */
export function AuthBootstrapError(): JSX.Element {
  return (
    <main role="alert" aria-live="assertive" style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>{strings.auth.configErrorTitle}</h1>
      <p>{strings.auth.configErrorMessage}</p>
    </main>
  );
}
