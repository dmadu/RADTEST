import { useContext } from 'react';
import type { RedirectRequest } from '@azure/msal-browser';
import { AuthConfigContext } from './AuthConfigContext';

/**
 * Returns the login request resolved at bootstrap. Components must use this
 * instead of hard-coding scopes.
 */
export function useLoginRequest(): RedirectRequest {
  const value = useContext(AuthConfigContext);
  if (!value) {
    throw new Error('useLoginRequest must be used inside AuthConfigProvider.');
  }
  return value.loginRequest;
}
