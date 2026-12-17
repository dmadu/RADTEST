import { describe, expect, it, vi } from 'vitest';
import {
  AuthError,
  EventType,
  InteractionType,
  type EventCallbackFunction,
  type EventMessage,
  type IPublicClientApplication,
} from '@azure/msal-browser';
import { createAuthErrorStore } from './authErrorStore';
import { handleRedirectSafely, registerAuthErrorCapture } from './authErrorCapture';

interface FakeInstance {
  instance: IPublicClientApplication;
  setActiveAccount: ReturnType<typeof vi.fn>;
  removeEventCallback: ReturnType<typeof vi.fn>;
  emit: (message: EventMessage) => void;
}

function createFakeInstance(handleRedirect: () => Promise<null>): FakeInstance {
  const callbacks: EventCallbackFunction[] = [];
  const setActiveAccount = vi.fn();
  const removeEventCallback = vi.fn();
  const fake = {
    addEventCallback: (cb: EventCallbackFunction) => {
      callbacks.push(cb);
      return 'cb-1';
    },
    removeEventCallback,
    handleRedirectPromise: vi.fn(handleRedirect),
    setActiveAccount,
    getActiveAccount: () => null,
    getAllAccounts: () => [],
  };
  return {
    instance: fake as unknown as IPublicClientApplication,
    setActiveAccount,
    removeEventCallback,
    emit: (message) => callbacks.forEach((cb) => cb(message)),
  };
}

function event(
  eventType: EventMessage['eventType'],
  interactionType: InteractionType | null,
  error: EventMessage['error'] = null,
): EventMessage {
  return { eventType, interactionType, payload: null, error, timestamp: Date.now() };
}

describe('auth error capture', () => {
  it('stores a rejected handleRedirectPromise without setting an active account', async () => {
    const fake = createFakeInstance(() =>
      Promise.reject(new AuthError('user_cancelled', 'User cancelled the flow.')),
    );
    const store = createAuthErrorStore();

    const result = await handleRedirectSafely(fake.instance, store);

    expect(result).toBeNull();
    expect(store.getSnapshot()).toEqual({ kind: 'cancelled', code: 'user_cancelled' });
    expect(fake.setActiveAccount).not.toHaveBeenCalled();
  });

  it('stores a LOGIN_FAILURE event without setting an active account', () => {
    const fake = createFakeInstance(() => Promise.resolve(null));
    const store = createAuthErrorStore();
    registerAuthErrorCapture(fake.instance, store);

    fake.emit(
      event(EventType.LOGIN_FAILURE, InteractionType.Redirect, new AuthError('access_denied', 'x')),
    );

    expect(store.getSnapshot()).toEqual({ kind: 'generic', code: 'access_denied' });
    expect(fake.setActiveAccount).not.toHaveBeenCalled();
  });

  it('stores a redirect ACQUIRE_TOKEN_FAILURE but ignores silent failures', () => {
    const fake = createFakeInstance(() => Promise.resolve(null));
    const store = createAuthErrorStore();
    registerAuthErrorCapture(fake.instance, store);

    fake.emit(
      event(
        EventType.ACQUIRE_TOKEN_FAILURE,
        InteractionType.Silent,
        new AuthError('interaction_required', 'x'),
      ),
    );
    expect(store.getSnapshot()).toBeNull();

    fake.emit(
      event(
        EventType.ACQUIRE_TOKEN_FAILURE,
        InteractionType.Redirect,
        new AuthError('user_cancelled', 'x'),
      ),
    );
    expect(store.getSnapshot()).toEqual({ kind: 'cancelled', code: 'user_cancelled' });
  });

  it('clears the error on LOGIN_SUCCESS', () => {
    const fake = createFakeInstance(() => Promise.resolve(null));
    const store = createAuthErrorStore({ kind: 'generic', code: 'access_denied' });
    registerAuthErrorCapture(fake.instance, store);

    fake.emit(event(EventType.LOGIN_SUCCESS, InteractionType.Redirect));

    expect(store.getSnapshot()).toBeNull();
  });

  it('removes the event callback when the returned function is called', () => {
    const fake = createFakeInstance(() => Promise.resolve(null));
    const remove = registerAuthErrorCapture(fake.instance, createAuthErrorStore());
    remove();
    expect(fake.removeEventCallback).toHaveBeenCalledWith('cb-1');
  });
});
