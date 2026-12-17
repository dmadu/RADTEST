import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { strings } from '../content/strings';
import { ChatBubble } from './ChatBubble';
import { ChatProvider } from './ChatContext';

type Listener = (status: number) => void;

function createFakeDirectLine() {
  const listeners = new Set<Listener>();
  return {
    connectionStatus$: {
      subscribe(next: Listener) {
        listeners.add(next);
        return { unsubscribe: () => listeners.delete(next) };
      },
    },
    end: vi.fn(),
    emit(status: number) {
      listeners.forEach((l) => l(status));
    },
  };
}

const mocks = vi.hoisted(() => ({
  fetchCopilotToken: vi.fn(),
  createDirectLine: vi.fn(),
  webChatProps: [] as Array<Record<string, unknown>>,
}));

vi.mock('../api/client', () => ({ fetchCopilotToken: mocks.fetchCopilotToken }));

vi.mock('../auth/useCurrentUser', () => {
  const useCurrentUser = () => ({ oid: 'user-oid', name: 'Test User', email: 't@uts.edu.au', roles: [] });
  return { useCurrentUser, default: useCurrentUser };
});

vi.mock('botframework-webchat', () => {
  const ReactWebChat = (props: Record<string, unknown>) => {
    mocks.webChatProps.push(props);
    return <div data-testid="webchat" />;
  };
  return { createDirectLine: mocks.createDirectLine, ReactWebChat, default: ReactWebChat };
});

const toggle = () => fireEvent.click(screen.getByTestId('chat-toggle'));

function renderBubble() {
  return render(
    <ChatProvider>
      <ChatBubble />
    </ChatProvider>,
  );
}

describe('CopilotChat', () => {
  let fake: ReturnType<typeof createFakeDirectLine>;

  beforeEach(() => {
    fake = createFakeDirectLine();
    mocks.fetchCopilotToken.mockReset();
    mocks.createDirectLine.mockReset();
    mocks.webChatProps.length = 0;
    mocks.fetchCopilotToken.mockResolvedValue({ token: 'dl-token', expiresIn: 3600 });
    mocks.createDirectLine.mockReturnValue(fake);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('connects once when the chat is first opened and binds Web Chat to dl_<oid>', async () => {
    renderBubble();
    expect(mocks.fetchCopilotToken).not.toHaveBeenCalled();

    toggle();

    await screen.findByTestId('webchat');
    expect(mocks.fetchCopilotToken).toHaveBeenCalledTimes(1);
    expect(mocks.createDirectLine).toHaveBeenCalledWith({ token: 'dl-token' });
    const props = mocks.webChatProps.at(-1);
    expect(props?.directLine).toBe(fake);
    expect(props?.userID).toBe('dl_user-oid');
  });

  it('keeps the same conversation when the chat is closed and reopened', async () => {
    renderBubble();
    toggle();
    await screen.findByTestId('webchat');

    toggle();
    toggle();

    await screen.findByTestId('webchat');
    expect(mocks.fetchCopilotToken).toHaveBeenCalledTimes(1);
    expect(mocks.createDirectLine).toHaveBeenCalledTimes(1);
  });

  it('shows the token error with a retry button, and retry connects again', async () => {
    mocks.fetchCopilotToken.mockRejectedValueOnce(new Error('copilot_token_502'));
    renderBubble();
    toggle();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(strings.chat.tokenError);
    expect(screen.queryByTestId('webchat')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: strings.chat.retryAriaLabel }));

    await screen.findByTestId('webchat');
    expect(mocks.fetchCopilotToken).toHaveBeenCalledTimes(2);
  });

  it('reports a dropped connection and reconnects with a new Direct Line on retry', async () => {
    renderBubble();
    toggle();
    await screen.findByTestId('webchat');

    // ConnectionStatus.FailedToConnect
    act(() => fake.emit(4));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(strings.chat.connectionDropped);
    expect(fake.end).toHaveBeenCalled();

    const second = createFakeDirectLine();
    mocks.createDirectLine.mockReturnValue(second);
    fireEvent.click(screen.getByRole('button', { name: strings.chat.retryAriaLabel }));

    await waitFor(() => expect(mocks.webChatProps.at(-1)?.directLine).toBe(second));
    expect(mocks.fetchCopilotToken).toHaveBeenCalledTimes(2);
  });

  it('ignores non-failure connection statuses', async () => {
    renderBubble();
    toggle();
    await screen.findByTestId('webchat');

    // ConnectionStatus.Connecting, then Online
    act(() => {
      fake.emit(1);
      fake.emit(2);
    });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(fake.end).not.toHaveBeenCalled();
  });
});
