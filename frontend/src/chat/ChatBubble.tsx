import { useState } from 'react';
import { strings } from '../content/strings';
import { useChat } from './ChatContext';
import { CopilotChat } from './CopilotChat';

const PANEL_ID = 'rad-chat-panel';

export function ChatBubble(): JSX.Element {
  const { isOpen, toggle } = useChat();
  const [hasOpened, setHasOpened] = useState<boolean>(isOpen);

  if (isOpen && !hasOpened) setHasOpened(true);

  return (
    <div className="chat-bubble">
      <div
        id={PANEL_ID}
        className="chat-bubble__panel"
        role="region"
        aria-label={strings.chat.panelLabel}
        hidden={!isOpen}
      >
        <h2 className="chat-bubble__title">{strings.chat.title}</h2>
        {hasOpened && <CopilotChat />}
      </div>
      <button
        type="button"
        className="chat-bubble__toggle"
        data-testid="chat-toggle"
        aria-expanded={isOpen}
        aria-controls={PANEL_ID}
        aria-label={isOpen ? strings.chat.closeButtonLabel : strings.chat.openButtonLabel}
        onClick={toggle}
      >
        {strings.chat.title}
      </button>
    </div>
  );
}

export default ChatBubble;
