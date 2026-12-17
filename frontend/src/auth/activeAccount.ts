import {
  EventType,
  type AccountInfo,
  type AuthenticationResult,
  type EventMessage,
  type IPublicClientApplication,
} from '@azure/msal-browser';

function isAuthenticationResult(payload: unknown): payload is AuthenticationResult {
  return typeof payload === 'object' && payload !== null && 'account' in payload;
}

/** Sets the first cached account as active when none is active yet. */
export function initialiseActiveAccount(instance: IPublicClientApplication): void {
  if (instance.getActiveAccount()) {
    return;
  }
  const accounts = instance.getAllAccounts();
  if (accounts.length > 0) {
    instance.setActiveAccount(accounts[0]);
  }
}

/** Sets the active account from a successful redirect result. */
export function applyRedirectResult(
  instance: IPublicClientApplication,
  result: AuthenticationResult | null,
): void {
  if (result?.account) {
    instance.setActiveAccount(result.account);
  }
}

/**
 * Keeps the active account in sync with successful logins only.
 * Failure events never change the active account.
 */
export function registerActiveAccountSync(instance: IPublicClientApplication): () => void {
  const callbackId = instance.addEventCallback((message: EventMessage) => {
    if (message.eventType === EventType.LOGIN_SUCCESS && isAuthenticationResult(message.payload)) {      instance.setActiveAccount(message.payload.account);
    }
  });
  return () => {
    if (callbackId) {
      instance.removeEventCallback(callbackId);
    }
  };
}

/** The MSAL instance members the active-account helpers rely on. */
type ActiveAccountClient = Pick<
  IPublicClientApplication,
  'getActiveAccount' | 'setActiveAccount' | 'getAllAccounts'
>;

/**
 * Returns the active account, first promoting the first cached account when
 * none is active. Returns null when no account is signed in.
 */
export function ensureActiveAccount(instance: ActiveAccountClient): AccountInfo | null {
  const active = instance.getActiveAccount();
  if (active) {
    return active;
  }
  const [first] = instance.getAllAccounts();
  if (!first) {
    return null;
  }
  instance.setActiveAccount(first);
  return first;
}

/**
 * Completes a pending login redirect, then makes sure an account is active:
 * the redirect account wins, otherwise an existing signed-in account is kept.
 */
export async function handleRedirectAndSetActiveAccount(
  instance: ActiveAccountClient & Pick<IPublicClientApplication, 'handleRedirectPromise'>,
): Promise<AccountInfo | null> {
  const result = await instance.handleRedirectPromise();
  if (result?.account) {
    instance.setActiveAccount(result.account);
    return result.account;
  }
  return ensureActiveAccount(instance);
}

/** Alias used by bootstrap.tsx. */
export const registerActiveAccountEvents = registerActiveAccountSync;

/** The active account, or the first signed-in account when none is active. */
export function getActiveAccount(
  instance: Pick<IPublicClientApplication, 'getActiveAccount' | 'getAllAccounts'>,
): AccountInfo | null {
  return instance.getActiveAccount() ?? instance.getAllAccounts()[0] ?? null;
}
