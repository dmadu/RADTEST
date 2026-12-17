import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { RedirectRequest } from '@azure/msal-browser';
import type { ClientConfig } from '../api/types';

export interface AuthConfigContextValue extends ClientConfig {
  /** Login request resolved at bootstrap; includes the RAD API scope. */
  loginRequest: RedirectRequest;
}

export const AuthConfigContext = createContext<AuthConfigContextValue | null>(null);

interface AuthConfigProviderProps {
  value: AuthConfigContextValue;
  children: ReactNode;
}

export function AuthConfigProvider({ value, children }: AuthConfigProviderProps): JSX.Element {
  return <AuthConfigContext.Provider value={value}>{children}</AuthConfigContext.Provider>;
}

/** Public client configuration (tenant, SPA client id, API scope, API base URL). */
export function useAuthConfig(): AuthConfigContextValue {
  const value = useContext(AuthConfigContext);
  if (!value) {
    throw new Error('useAuthConfig must be used inside AuthConfigProvider.');
  }
  return value;
}
