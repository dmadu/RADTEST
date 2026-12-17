import { useContext } from 'react';
import { CurrentUserContext, type CurrentUser } from './currentUser';

/**
 * Returns the signed-in user's identity. Throws when used outside UserProvider.
 */
export function useCurrentUser(): CurrentUser {
  const value = useContext(CurrentUserContext);
  if (value === undefined) {
    throw new Error('useCurrentUser must be used within a <UserProvider> (mounted inside MsalProvider).');
  }
  return value;
}
