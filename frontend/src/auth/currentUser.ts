import { createContext } from 'react';
import type { AccountInfo } from '@azure/msal-browser';

/**
 * Signed-in user identity exposed to React components.
 *
 * Mirrors the architecture's UserIdentity fields (oid, tid, name, email,
 * roles), minus rawToken, plus isAuthenticated. Raw tokens and the full
 * claims object are never stored here.
 */
export interface CurrentUser {
  oid: string | null;
  tid: string | null;
  name: string | null;
  email: string | null;
  roles: string[];
  isAuthenticated: boolean;
}

export const UNAUTHENTICATED_USER: CurrentUser = Object.freeze({
  oid: null,
  tid: null,
  name: null,
  email: null,
  roles: [],
  isAuthenticated: false,
}) as CurrentUser;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(claims: Record<string, unknown>, key: string): string | null {
  const value = claims[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readStringArray(claims: Record<string, unknown>, key: string): string[] {
  const value = claims[key];
  if (!Array.isArray(value)) {
    return [];
  }
  const result: string[] = [];
  for (const entry of value as unknown[]) {
    if (typeof entry === 'string') {
      result.push(entry);
    }
  }
  return result;
}

/**
 * Pure derivation of the current user from an MSAL account.
 * Only selected claims are copied; the claims object itself is not retained.
 */
export function toCurrentUser(account: AccountInfo | null | undefined): CurrentUser {
  if (!account) {
    return UNAUTHENTICATED_USER;
  }

  const rawClaims: unknown = account.idTokenClaims;
  const claims: Record<string, unknown> = isRecord(rawClaims) ? rawClaims : {};

  const email =
    readString(claims, 'preferred_username') ??
    readString(claims, 'email') ??
    readString(claims, 'upn');

  const roles = Array.from(
    new Set<string>([...readStringArray(claims, 'roles'), ...readStringArray(claims, 'groups')]),
  );

  return {
    oid: readString(claims, 'oid'),
    tid: readString(claims, 'tid'),
    name: readString(claims, 'name'),
    email,
    roles,
    isAuthenticated: true,
  };
}

/** Context holding the current user. Undefined means no UserProvider is mounted. */
export const CurrentUserContext = createContext<CurrentUser | undefined>(undefined);
CurrentUserContext.displayName = 'CurrentUserContext';
