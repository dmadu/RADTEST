import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChatProvider, useChat } from './ChatContext';

function Probe(): JSX.Element {
  const { isOpen, open, close, toggle } = useChat();
  return (
    <div>
      <span data-testid="state">{isOpen ? 'open' : 'closed'}</span>
      <button type="button" onClick={open}>
        open
      </button>
      <button type="button" onClick={close}>
        close
      </button>
      <button type="button" onClick={toggle}>
        toggle
      </button>
    </div>
  );
}

describe('ChatProvider', () => {
  afterEach(() => {
    cleanup();
  });

  it('starts closed and responds to open, close and toggle', () => {
    render(
      <ChatProvider>
        <Probe />
      </ChatProvider>,
    );
    const state = (): string | null => screen.getByTestId('state').textContent;
    expect(state()).toBe('closed');

    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(state()).toBe('open');

    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(state()).toBe('open');

    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(state()).toBe('closed');

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(state()).toBe('open');

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(state()).toBe('closed');
  });
});
