import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChatBubble } from './ChatBubble';
import { ChatProvider, useChat } from './ChatContext';
import { strings } from '../content/strings';

// The live Copilot chat is covered by CopilotChat.test.tsx; here it is stubbed
// so the test only covers the bubble's open/close behaviour.
vi.mock('./CopilotChat', async () => {
  const { strings: text } = await import('../content/strings');
  function StubChat(): JSX.Element {
    return <p>{text.chat.panelPlaceholder}</p>;
  }
  return { CopilotChat: StubChat, default: StubChat };
});

function Controls(): JSX.Element {
  const { open, close } = useChat();
  return (
    <div>
      <button type="button" onClick={open}>
        external-open
      </button>
      <button type="button" onClick={close}>
        external-close
      </button>
    </div>
  );
}

function renderBubble(withControls = false): void {
  render(
    <ChatProvider>
      {withControls ? <Controls /> : null}
      <ChatBubble />
    </ChatProvider>,
  );
}

function getPanel(): HTMLElement | null {
  return screen.queryByRole('region', { name: strings.chat.panelTitle });
}

describe('ChatBubble', () => {
  afterEach(() => {
    cleanup();
  });

  it('is collapsed by default', () => {
    renderBubble();
    const button = screen.getByRole('button', { name: strings.chat.openButtonLabel });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe('rad-chat-panel');
    expect(getPanel()).toBeNull();
  });

  it('toggles open and closed when the button is clicked', () => {
    renderBubble();
    fireEvent.click(screen.getByRole('button', { name: strings.chat.openButtonLabel }));

    const closeButton = screen.getByRole('button', { name: strings.chat.closeButtonLabel });
    expect(closeButton.getAttribute('aria-expanded')).toBe('true');
    const panel = getPanel();
    expect(panel).not.toBeNull();
    expect(panel?.id).toBe(closeButton.getAttribute('aria-controls'));
    expect(screen.getByText(strings.chat.panelPlaceholder)).toBeTruthy();

    fireEvent.click(closeButton);
    const openButton = screen.getByRole('button', { name: strings.chat.openButtonLabel });
    expect(openButton.getAttribute('aria-expanded')).toBe('false');
    expect(getPanel()).toBeNull();
  });

  it('expands when open() is called from another component and collapses on close()', () => {
    renderBubble(true);
    fireEvent.click(screen.getByRole('button', { name: 'external-open' }));
    expect(
      screen.getByRole('button', { name: strings.chat.closeButtonLabel }).getAttribute('aria-expanded'),
    ).toBe('true');
    expect(getPanel()).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'external-close' }));
    expect(
      screen.getByRole('button', { name: strings.chat.openButtonLabel }).getAttribute('aria-expanded'),
    ).toBe('false');
    expect(getPanel()).toBeNull();
  });
});

describe('useChat', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('throws when used outside ChatProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Orphan(): JSX.Element {
      useChat();
      return <div />;
    }
    expect(() => render(<Orphan />)).toThrow(/ChatProvider/);
  });
});
