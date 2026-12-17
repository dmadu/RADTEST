// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { AccountInfo } from '@azure/msal-browser';
import { UserProvider } from './UserContext';
import { useCurrentUser } from './useCurrentUser';
import { toCurrentUser } from './currentUser';

const msalState: { active: AccountInfo | null } = { active: null };

vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({
    instance: {
      getActiveAccount: () => msalState.active,
      addEventCallback: () => 'cb-1',
      removeEventCallback: () => undefined,
    },
    accounts: msalState.active ? [msalState.active] : [],
    inProgress: 'none',
  }),
}));

function makeAccount(claims: Record<string, unknown>): AccountInfo {
  return {
    homeAccountId: 'home-1',
    environment: 'login.microsoftonline.com',
    tenantId: 'tid-1',
    username: 'user@uts.edu.au',
    localAccountId: 'oid-1',
    idTokenClaims: claims,
  } as AccountInfo;
}

function Probe(): JSX.Element {
  const user = useCurrentUser();
  return <pre data-testid="user">{JSON.stringify(user)}</pre>;
}

function renderUser(): Record<string, unknown> {
  render(
    <UserProvider>
      <Probe />
    </UserProvider>,
  );
  return JSON.parse(screen.getByTestId('user').textContent ?? '{}') as Record<string, unknown>;
}

beforeEach(() => {
  msalState.active = null;
});

afterEach(() => {
  cleanup();
});

describe('UserProvider / useCurrentUser', () => {
  it('exposes the authenticated user from the active account', () => {
    msalState.active = makeAccount({
      oid: 'oid-1',
      tid: 'tid-1',
      name: 'Jane Doe',
      preferred_username: 'jane@uts.edu.au',
      roles: ['Admin', 'Reader'],
      groups: ['Reader', 'g-123'],
    });
    const user = renderUser();
    expect(user).toEqual({
      oid: 'oid-1',
      tid: 'tid-1',
      name: 'Jane Doe',
      email: 'jane@uts.edu.au',
      roles: ['Admin', 'Reader', 'g-123'],
      isAuthenticated: true,
    });
  });

  it('reports the unauthenticated state without an account', () => {
    const user = renderUser();
    expect(user).toEqual({
      oid: null,
      tid: null,
      name: null,
      email: null,
      roles: [],
      isAuthenticated: false,
    });
  });

  it('throws when used outside UserProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow(/UserProvider/);
    spy.mockRestore();
  });
});

describe('toCurrentUser', () => {
  it('handles only roles present', () => {
    expect(toCurrentUser(makeAccount({ roles: ['A', 'A', 'B'] })).roles).toEqual(['A', 'B']);
  });

  it('handles only groups present and filters non-strings', () => {
    expect(toCurrentUser(makeAccount({ groups: ['g1', 42, null, 'g2'] })).roles).toEqual([
      'g1',
      'g2',
    ]);
  });

  it('returns empty roles when neither claim is present', () => {
    expect(toCurrentUser(makeAccount({})).roles).toEqual([]);
  });

  it('uses preferred_username, then email, then upn', () => {
    expect(
      toCurrentUser(makeAccount({ preferred_username: 'p@x', email: 'e@x', upn: 'u@x' })).email,
    ).toBe('p@x');
    expect(toCurrentUser(makeAccount({ email: 'e@x', upn: 'u@x' })).email).toBe('e@x');
    expect(toCurrentUser(makeAccount({ upn: 'u@x' })).email).toBe('u@x');
    expect(toCurrentUser(makeAccount({})).email).toBeNull();
  });

  it('does not expose raw claims or tokens', () => {
    const user = toCurrentUser(makeAccount({ oid: 'o', secret: 'x', idToken: 'abc' }));
    expect(Object.keys(user).sort()).toEqual(
      ['email', 'isAuthenticated', 'name', 'oid', 'roles', 'tid'].sort(),
    );
  });

  it('returns unauthenticated for null account', () => {
    expect(toCurrentUser(null).isAuthenticated).toBe(false);
  });
});
