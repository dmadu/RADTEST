import { describe, expect, it } from 'vitest';
import { AuthError, BrowserAuthError } from '@azure/msal-browser';
import { toAuthError } from './authError';

describe('toAuthError', () => {
  it('maps user_cancelled to cancelled', () => {
    expect(toAuthError(new AuthError('user_cancelled', 'User cancelled the flow.'))).toEqual({
      kind: 'cancelled',
      code: 'user_cancelled',
    });
  });

  it('maps a BrowserAuthError user_cancelled to cancelled', () => {
    expect(toAuthError(new BrowserAuthError('user_cancelled')).kind).toBe('cancelled');
  });

  it('maps any other MSAL code to generic and keeps the code', () => {
    expect(toAuthError(new AuthError('access_denied', 'AADSTS denied'))).toEqual({
      kind: 'generic',
      code: 'access_denied',
    });
    expect(toAuthError(new BrowserAuthError('interaction_in_progress'))).toEqual({
      kind: 'generic',
      code: 'interaction_in_progress',
    });
  });

  it('maps a non-MSAL error to generic without a code', () => {
    expect(toAuthError(new Error('boom with secret token abc'))).toEqual({ kind: 'generic' });
  });

  it('maps unknown values to generic', () => {
    expect(toAuthError(undefined)).toEqual({ kind: 'generic' });
    expect(toAuthError('string error')).toEqual({ kind: 'generic' });
    expect(toAuthError({ errorCode: 42 })).toEqual({ kind: 'generic' });
  });

  it('drops codes that are not safe identifiers', () => {
    expect(toAuthError({ errorCode: 'has spaces and eyJhbGciOi...' })).toEqual({ kind: 'generic' });
  });
});
