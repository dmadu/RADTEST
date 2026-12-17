import { Suspense, useEffect } from 'react';
import { useCurrentUser } from '../auth/useCurrentUser';
import { strings } from '../content/strings';
import { useChat } from './ChatContext';
import { LazyReactWebChat, isFailureStatus } from './webChat';

export function CopilotChat(): JSX.Element {
  const { directLine, connectionState, errorKind, connect, retry, reportConnectionError } = useChat();
  const user = useCurrentUser();
  const oid = user?.oid ?? '';

  useEffect(() => {
    if (connectionState === 'idle') void connect();
  }, [connectionState, connect]);

  useEffect(() => {
    if (!directLine) return undefined;
    const subscription = directLine.connectionStatus$.subscribe((status) => {
      const code: number = status;
      if (isFailureStatus(code)) reportConnectionError(directLine);
    });
    return () => subscription.unsubscribe();
  }, [directLine, reportConnectionError]);

  if (connectionState === 'error') {
    const message = errorKind === 'connection' ? strings.chat.connectionDropped : strings.chat.tokenError;
    return (
      <div className="copilot-chat copilot-chat--error">
        <p role="alert">{message}</p>
        <button type="button" aria-label={strings.chat.retryAriaLabel} onClick={() => void retry()}>
          {strings.chat.retry}
        </button>
      </div>
    );
  }

  if (!directLine || !oid) {
    return (
      <p className="copilot-chat copilot-chat--status" role="status" aria-live="polite">
        {strings.chat.connecting}
      </p>
    );
  }

  return (
    <div className="copilot-chat">
      <Suspense
        fallback={
          <p role="status" aria-live="polite">
            {strings.chat.loading}
          </p>
        }
      >
        <LazyReactWebChat directLine={directLine} userID={`dl_${oid}`} />
      </Suspense>
    </div>
  );
}

export default CopilotChat;
