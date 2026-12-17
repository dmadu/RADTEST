import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { EventType, type EventMessage } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { CurrentUserContext, toCurrentUser } from './currentUser';

export type { CurrentUser } from './currentUser';

export interface UserProviderProps {
  children?: ReactNode;
}

const ACCOUNT_EVENTS: ReadonlySet<string> = new Set<string>([
  EventType.ACTIVE_ACCOUNT_CHANGED,
  EventType.LOGIN_SUCCESS,
  EventType.LOGOUT_SUCCESS,
  EventType.HANDLE_REDIRECT_END,
  EventType.ACCOUNT_ADDED,
  EventType.ACCOUNT_REMOVED,
]);

/**
 * Provides the signed-in user's identity, derived from the active MSAL
 * account. Must be mounted inside MsalProvider.
 */
export function UserProvider({ children }: UserProviderProps): JSX.Element {
  const { instance, accounts, inProgress } = useMsal();
  const [accountVersion, setAccountVersion] = useState(0);

  useEffect(() => {
    const callbackId = instance.addEventCallback((message: EventMessage) => {
      if (ACCOUNT_EVENTS.has(message.eventType)) {
        setAccountVersion((v) => v + 1);
      }
    });
    return () => {
      if (callbackId) {
        instance.removeEventCallback(callbackId);
      }
    };
  }, [instance]);

  const activeAccount = instance.getActiveAccount();
  const activeKey = activeAccount ? activeAccount.homeAccountId : null;

  const value = useMemo(
    () => toCurrentUser(instance.getActiveAccount()),
    // accounts, inProgress and accountVersion are intentional triggers so the
    // value is recomputed after login, logout or redirect completion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instance, activeKey, accounts, inProgress, accountVersion],
  );

  return <CurrentUserContext.Provider value={value}>{children}</CurrentUserContext.Provider>;
}
