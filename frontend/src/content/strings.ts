/**
 * All user-facing text for the RAD SPA.
 *
 * Architecture rule: components never hard-code user-facing text. Everything
 * visible to the user (labels, aria-labels, headings, errors) lives here.
 */
export const strings = {
  app: {
    title: 'RAD',
    skipToContent: 'Skip to main content',
    mainNavigationLabel: 'Main navigation',
    loading: 'Loading…',
    notFound: 'The page you are looking for could not be found.',
  },
  nav: {
    ariaLabel: 'Main navigation',
    home: 'Home',
    dashboard: 'Dashboard',
  },
  bootstrap: {
    errorTitle: 'RAD could not start',
    errorMessage: 'Sign-in is temporarily unavailable. Please refresh the page or try again later.',
  },
  auth: {
    signIn: 'Sign in',
    signInAriaLabel: 'Sign in with your UTS account',
    signOut: 'Sign out',
    signOutAriaLabel: 'Sign out of RAD',
    signingIn: 'Signing you in…',
    signedInAs: (name: string): string => `Signed in as ${name}`,
    configErrorTitle: 'Sign-in is unavailable',
    configErrorMessage: 'We could not load the sign-in configuration. Please try again later.',
    errors: {
      generic: 'We could not sign you in. Please try again.',
      popupBlocked: 'Your browser blocked the sign-in window. Please allow pop-ups and try again.',
      interactionRequired: 'Your session has expired. Please sign in again.',
      configUnavailable: 'Sign-in is temporarily unavailable. Please try again later.',
      forbidden: 'You do not have access to this area.',
    },
  },
  authGuard: {
    checking: 'Checking your sign-in…',
    redirecting: 'Redirecting you to sign in…',
    redirectFailed: 'We could not start sign-in. Please refresh the page and try again.',
  },
  home: {
    title: 'Welcome to RAD',
    intro: 'Sign in with your UTS account to get started.',
    loginButton: 'Log in',
    loginAriaLabel: 'Log in to RAD with your UTS account',
    signingIn: 'Signing you in…',
  },
  dashboard: {
    title: 'Dashboard',
    loading: 'Loading your dashboard…',
    loadError: 'We could not load your dashboard. Please try again later.',
    errorTitle: 'Something went wrong',
    errorMessage: 'We could not load your dashboard. Please try again later.',
    intro: 'This is your RAD dashboard.',
    genericWelcome: 'Welcome',
    welcome: (name: string): string => `Welcome, ${name}`,
    profileHeading: 'Your profile',
    nameLabel: 'Name',
    emailLabel: 'Email',
    rolesLabel: 'Roles',
    noRoles: 'No roles assigned',
    startWithIdea: {
      label: 'Start with an Idea',
      ariaLabel: 'Start with an Idea: open the Copilot chat and type your idea',
    },
  },
  notFound: {
    title: 'Page not found',
    message: 'The page you are looking for could not be found.',
  },
  chat: {
    title: 'Copilot',
    panelTitle: 'Copilot chat',
    panelLabel: 'Copilot chat',
    panelPlaceholder: 'Connecting to Copilot…',
    toggleLabel: 'Copilot chat',
    toggleOpenText: 'Chat with Copilot',
    toggleCloseText: 'Hide chat',
    openButtonLabel: 'Open Copilot chat',
    closeButtonLabel: 'Close Copilot chat',
    loading: 'Connecting to Copilot…',
    connecting: 'Connecting to Copilot…',
    error: 'Copilot chat is unavailable right now. Please try again later.',
    tokenError: 'Copilot chat is unavailable right now. Please try again later.',
    connectionDropped: 'The connection to Copilot was lost.',
    retry: 'Try again',
    retryAriaLabel: 'Try connecting to Copilot again',
  },
} as const;

export type Strings = typeof strings;

/** Dashboard heading: personalised when a name is known, generic otherwise. */
export function formatDashboardWelcome(name: string | null | undefined): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed.length > 0 ? strings.dashboard.welcome(trimmed) : strings.dashboard.genericWelcome;
}

export default strings;
