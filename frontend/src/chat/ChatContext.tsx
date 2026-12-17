import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCopilotToken } from '../api/client';
import { loadWebChat, type DirectLineConnection } from './webChat';
import type { ReactNode, SyntheticEvent } from 'react';

export interface OpenChatOptions {
  /** When true, a focus request is recorded so the Web Chat send box receives focus once ready. */
  focusSendBox?: boolean;
}

export type ChatConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

/** 'token': the Direct Line token request failed. 'connection': an open conversation dropped. */
export type ChatErrorKind = 'token' | 'connection';

export interface ChatContextValue {
  /** Direct Line connection for the current conversation, once connected. */
  directLine: DirectLineConnection | null;
  connectionState: ChatConnectionState;
  errorKind: ChatErrorKind | null;
  /** Starts a conversation unless one is open or starting. */
  connect: () => Promise<void>;
  /** Ends any current connection and starts a new conversation. */
  retry: () => Promise<void>;
  /** Marks the given connection as failed (ignored if it is no longer current). */
  reportConnectionError: (connection: DirectLineConnection) => void;
  isOpen: boolean;
  /**
   * Opens the chat. Also usable directly as an onClick handler: an event
   * argument is ignored.
   */
  open: (options?: OpenChatOptions | SyntheticEvent) => void;
  close: () => void;
  toggle: () => void;
  /** True while a request to focus the Web Chat send box is pending. */
  focusRequested: boolean;
  /** Records a pending focus request without changing the open state. */
  requestFocus: () => void;
  /** Clears a pending focus request once it has been handled. */
  clearFocusRequest: () => void;
}

export const ChatContext = createContext<ChatContextValue | null>(null);

export interface ChatProviderProps {
  children: ReactNode;
  initialOpen?: boolean;
}

export function ChatProvider({ children, initialOpen = false }: ChatProviderProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(initialOpen);
  const [focusRequested, setFocusRequested] = useState<boolean>(false);

  const open = useCallback((options?: OpenChatOptions | SyntheticEvent): void => {
    setIsOpen(true);
    if (options !== undefined && 'focusSendBox' in options && options.focusSendBox === true) {
      setFocusRequested(true);
    }
  }, []);

  const close = useCallback((): void => {
    setIsOpen(false);
  }, []);

  const toggle = useCallback((): void => {
    setIsOpen((previous) => !previous);
  }, []);

  const requestFocus = useCallback((): void => {
    setFocusRequested(true);
  }, []);

  const clearFocusRequest = useCallback((): void => {
    setFocusRequested(false);
  }, []);

  const [directLine, setDirectLine] = useState<DirectLineConnection | null>(null);
  const [connectionState, setConnectionState] = useState<ChatConnectionState>('idle');
  const [errorKind, setErrorKind] = useState<ChatErrorKind | null>(null);
  const directLineRef = useRef<DirectLineConnection | null>(null);
  const connectingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      directLineRef.current?.end?.();
      directLineRef.current = null;
    };
  }, []);

  const connect = useCallback(async (): Promise<void> => {
    if (connectingRef.current || directLineRef.current) {
      return;
    }
    connectingRef.current = true;
    setConnectionState('connecting');
    setErrorKind(null);
    try {
      const [webChat, token] = await Promise.all([loadWebChat(), fetchCopilotToken()]);
      const connection = webChat.createDirectLine({ token: token.token });
      if (!mountedRef.current) {
        connection.end?.();
        return;
      }
      directLineRef.current = connection;
      setDirectLine(connection);
      setConnectionState('connected');
    } catch {
      if (mountedRef.current) {
        setConnectionState('error');
        setErrorKind('token');
      }
    } finally {
      connectingRef.current = false;
    }
  }, []);

  const reportConnectionError = useCallback((connection: DirectLineConnection): void => {
    if (directLineRef.current !== connection) {
      return;
    }
    connection.end?.();
    directLineRef.current = null;
    setDirectLine(null);
    setConnectionState('error');
    setErrorKind('connection');
  }, []);

  const retry = useCallback(async (): Promise<void> => {
    directLineRef.current?.end?.();
    directLineRef.current = null;
    setDirectLine(null);
    await connect();
  }, [connect]);

  const value = useMemo<ChatContextValue>(
    () => ({
      isOpen,
      open,
      close,
      toggle,
      focusRequested,
      requestFocus,
      clearFocusRequest,
      directLine,
      connectionState,
      errorKind,
      connect,
      retry,
      reportConnectionError,
    }),
    [
      isOpen,
      open,
      close,
      toggle,
      focusRequested,
      requestFocus,
      clearFocusRequest,
      directLine,
      connectionState,
      errorKind,
      connect,
      retry,
      reportConnectionError,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): ChatContextValue {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}

export default ChatProvider;
