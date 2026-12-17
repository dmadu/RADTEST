import { lazy, type ComponentType } from 'react';

/**
 * Thin wrapper around botframework-webchat 4.18. The bundle is lazy-loaded via
 * dynamic import so it never ends up in the initial SPA chunk.
 */

export interface ConnectionStatusSubscription {
  unsubscribe: () => void;
}

export interface DirectLineConnection {
  postActivity?: (activity: unknown) => unknown;
  end?: () => void;
  /** Emits Direct Line ConnectionStatus codes. */
  connectionStatus$: {
    subscribe: (next: (status: number) => void) => ConnectionStatusSubscription;
  };
}

export interface WebChatProps {
  directLine: DirectLineConnection;
  userID?: string;
  locale?: string;
}

export interface WebChatModule {
  ReactWebChat: ComponentType<WebChatProps>;
  createDirectLine: (options: { token: string }) => DirectLineConnection;
}

export interface ChatSession {
  ReactWebChat: ComponentType<WebChatProps>;
  directLine: DirectLineConnection;
  conversationId?: string;
}

interface DirectLineTokenPayload {
  token: string;
  conversationId?: string;
  expiresIn: number;
}

export async function loadWebChat(): Promise<WebChatModule> {
  const mod = await import('botframework-webchat');
  return {
    ReactWebChat: mod.default as unknown as ComponentType<WebChatProps>,
    createDirectLine: mod.createDirectLine as unknown as (options: { token: string }) => DirectLineConnection,
  };
}

export async function requestDirectLineToken(
  acquireApiToken: () => Promise<string>,
): Promise<DirectLineTokenPayload> {
  const accessToken = await acquireApiToken();
  const response = await fetch('/api/copilot/token', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) {
    throw new Error(`copilot_token_${response.status}`);
  }
  const payload = (await response.json()) as DirectLineTokenPayload;
  if (typeof payload.token !== 'string' || payload.token.length === 0) {
    throw new Error('copilot_token_invalid');
  }
  return payload;
}

let sessionPromise: Promise<ChatSession> | null = null;

async function createSession(acquireApiToken: () => Promise<string>): Promise<ChatSession> {
  const [webChat, tokenPayload] = await Promise.all([
    loadWebChat(),
    requestDirectLineToken(acquireApiToken),
  ]);
  const directLine = webChat.createDirectLine({ token: tokenPayload.token });
  return {
    ReactWebChat: webChat.ReactWebChat,
    directLine,
    conversationId: tokenPayload.conversationId,
  };
}

/**
 * Starts a Copilot conversation if none exists, otherwise resumes the existing
 * one by returning the same Direct Line connection. Concurrent callers share
 * one in-flight token request. A failed attempt is not cached.
 */
export function getOrCreateChatSession(acquireApiToken: () => Promise<string>): Promise<ChatSession> {
  if (!sessionPromise) {
    sessionPromise = createSession(acquireApiToken).catch((error: unknown) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

/** Ends and forgets the current session (used on sign-out and in tests). */
export function resetChatSession(): void {
  const current = sessionPromise;
  sessionPromise = null;
  if (current) {
    current
      .then((session) => {
        session.directLine.end?.();
      })
      .catch(() => undefined);
  }
}

/** Web Chat 4.18 send box text input (data-id and class name variants). */
export const SEND_BOX_SELECTOR =
  '[data-id="webchat-sendbox-input"], .webchat__send-box-text-box__input';

/** Finds the send box strictly inside the given container (never document-wide). */
export function findSendBox(container: ParentNode): HTMLElement | null {
  return container.querySelector<HTMLElement>(SEND_BOX_SELECTOR);
}

export function focusSendBox(container: ParentNode): boolean {
  const input = findSendBox(container);
  if (!input) {
    return false;
  }
  input.focus();
  return true;
}

export interface SendBoxLookup {
  promise: Promise<HTMLElement | null>;
  cancel: () => void;
}

export interface SendBoxLookupOptions {
  intervalMs?: number;
  timeoutMs?: number;
}

/**
 * Retries until the send box exists inside the container, so focusing works
 * while the lazy-loaded Web Chat bundle is still rendering. Resolves null on
 * timeout or cancel.
 */
export function waitForSendBox(
  container: ParentNode,
  { intervalMs = 50, timeoutMs = 10000 }: SendBoxLookupOptions = {},
): SendBoxLookup {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  let resolveLookup: (value: HTMLElement | null) => void = () => undefined;

  const promise = new Promise<HTMLElement | null>(
    (resolve) => {
      resolveLookup = resolve;
    },
  );

  const finish = (value: HTMLElement | null): void => {
    if (settled) {
      return;
    }
    settled = true;
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    resolveLookup(value);
  };

  const startedAt = Date.now();
  const attempt = (): void => {
    if (settled) {
      return;
    }
    const input = findSendBox(container);
    if (input) {
      finish(input);
      return;
    }
    if (Date.now() - startedAt >= timeoutMs) {
      finish(null);
      return;
    }
    timer = setTimeout(attempt, intervalMs);
  };

  attempt();

  return {
    promise,
    cancel: () => finish(null),
  };
}

/**
 * Direct Line ConnectionStatus codes (botframework-directlinejs):
 * 0 Uninitialized, 1 Connecting, 2 Online, 3 ExpiredToken, 4 FailedToConnect, 5 Ended.
 */
export const CONNECTION_STATUS = {
  Uninitialized: 0,
  Connecting: 1,
  Online: 2,
  ExpiredToken: 3,
  FailedToConnect: 4,
  Ended: 5,
} as const;

/** True for statuses that mean the conversation can no longer be used. */
export function isFailureStatus(status: number): boolean {
  return status === CONNECTION_STATUS.ExpiredToken || status === CONNECTION_STATUS.FailedToConnect;
}

/** Web Chat component, lazy-loaded so the bundle stays out of the initial chunk. */
export const LazyReactWebChat = lazy(async () => {
  const { ReactWebChat } = await loadWebChat();
  return { default: ReactWebChat };
});
