import { describe, expect, it, vi } from 'vitest';
import type { AccountInfo, AuthenticationResult } from '@azure/msal-browser';
import { ensureActiveAccount, handleRedirectAndSetActiveAccount } from './activeAccount';

function account(id: string): AccountInfo {
  return {
    homeAccountId: id,
    environment: 'login.microsoftonline.com',
    tenantId: 'tid',
    username: `${id}@uts.edu.au`,
    localAccountId: id,
  } as AccountInfo;
}

function makeInstance(opts: {
  result: AuthenticationResult | null;
  active?: AccountInfo | null;
  all?: AccountInfo[];
}) {
  let active: AccountInfo | null = opts.active ?? null;
  return {
    handleRedirectPromise: vi.fn(() => Promise.resolve(opts.result)),
    getActiveAccount: vi.fn(() => active),
    setActiveAccount: vi.fn((a: AccountInfo | null) => {
      active = a;
    }),
    getAllAccounts: vi.fn(() => opts.all ?? []),
  };
}

describe('handleRedirectAndSetActiveAccount', () => {
  it('sets the active account from the redirect result', async () => {
    const redirectAccount = account('redirect');
    const instance = makeInstance({
      result: { account: redirectAccount } as AuthenticationResult,
      active: account('old'),
    });
    await handleRedirectAndSetActiveAccount(instance);
    expect(instance.handleRedirectPromise).toHaveBeenCalledTimes(1);
    expect(instance.setActiveAccount).toHaveBeenCalledWith(redirectAccount);
    expect(instance.getActiveAccount()).toBe(redirectAccount);
  });

  it('falls back to an existing signed-in account', async () => {
    const existing = account('existing');
    const instance = makeInstance({ result: null, all: [existing] });
    await handleRedirectAndSetActiveAccount(instance);
    expect(instance.getActiveAccount()).toBe(existing);
  });

  it('keeps the current active account when no redirect account', async () => {
    const current = account('current');
    const instance = makeInstance({ result: null, active: current, all: [account('other')] });
    await handleRedirectAndSetActiveAccount(instance);
    expect(instance.setActiveAccount).not.toHaveBeenCalled();
    expect(instance.getActiveAccount()).toBe(current);
  });

  it('leaves no active account when none exist', () => {
    const instance = makeInstance({ result: null });
    expect(ensureActiveAccount(instance)).toBeNull();
  });
});
