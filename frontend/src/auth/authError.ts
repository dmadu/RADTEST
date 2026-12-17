import { AuthError as MsalAuthError } from '@azure/msal-browser';

/**
 * Kind of authentication failure shown to the user.
 * - 'cancelled': the user cancelled sign-in (MSAL errorCode user_cancelled).
 * - 'generic': any other failure.
 */
export type AuthErrorKind = 'cancelled' | 'generic';

/**
 * Sanitised authentication error kept in the frontend auth state.
 * Only the kind and an optional short MSAL errorCode are stored. Error
 * messages, stack traces and tokens are never kept.
 */
export interface AuthErrorState {
  kind: AuthErrorKind;
  code?: string;
}

export const USER_CANCELLED_CODE = 'user_cancelled';

// MSAL error codes are short snake_case identifiers. Anything else is dropped
// so that free text (which could contain sensitive data) is never displayed.
const SAFE_CODE_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;

function readErrorCode(error: unknown): string | undefined {
  let candidate: unknown;
  if (error instanceof MsalAuthError) {
    candidate = error.errorCode;
  } else if (typeof error === 'object' && error !== null && 'errorCode' in error) {
    candidate = (error as { errorCode: unknown }).errorCode;
  }
  if (typeof candidate === 'string' && SAFE_CODE_PATTERN.test(candidate)) {
    return candidate;
  }
  return undefined;
}

/**
 * Converts any thrown value (MSAL AuthError, BrowserAuthError, Error, unknown)
 * into a sanitised AuthErrorState.
 */
export function toAuthError(error: unknown): AuthErrorState {
  const code = readErrorCode(error);
  if (code === USER_CANCELLED_CODE) {
    return { kind: 'cancelled', code };
  }
  return code ? { kind: 'generic', code } : { kind: 'generic' };
}
