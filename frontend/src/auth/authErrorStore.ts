import type { AuthErrorState } from './authError';

/**
 * Minimal external store for the auth error. It is created where MSAL is
 * initialised (bootstrap.tsx) so that failures raised before React renders
 * (handleRedirectPromise, MSAL events) are not lost, and it is read by
 * UserContext through useSyncExternalStore.
 */
export interface AuthErrorStore {
  getSnapshot: () => AuthErrorState | null;
  subscribe: (listener: () => void) => () => void;
  set: (error: AuthErrorState) => void;
  clear: () => void;
}

export function createAuthErrorStore(initial: AuthErrorState | null = null): AuthErrorStore {
  let current: AuthErrorState | null = initial;
  const listeners = new Set<() => void>();

  const emit = (): void => {
    listeners.forEach((listener) => listener());
  };

  return {
    getSnapshot: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (error) => {
      if (current && current.kind === error.kind && current.code === error.code) {
        return;
      }
      current = { ...error };
      emit();
    },
    clear: () => {
      if (current === null) {
        return;
      }
      current = null;
      emit();
    },
  };
}
