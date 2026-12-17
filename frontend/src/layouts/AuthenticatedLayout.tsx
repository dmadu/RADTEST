import { Outlet } from 'react-router-dom';
import { RequireAuth } from '../components/RequireAuth';
import { ChatProvider } from '../chat/ChatContext';
import { ChatBubble } from '../chat/ChatBubble';

/**
 * Layout for every authenticated route. Guards access with RequireAuth and
 * mounts the shared Copilot chat state and bubble once. The current user comes
 * from the app-wide UserProvider mounted in auth/bootstrap.tsx.
 */
export function AuthenticatedLayout(): JSX.Element {
  return (
    <RequireAuth>
      <ChatProvider>
        <div data-testid="authenticated-layout" className="authenticated-layout">
          <Outlet />
          <ChatBubble />
        </div>
      </ChatProvider>
    </RequireAuth>
  );
}

export default AuthenticatedLayout;
