/**
 * CSRF off: no sessions, tokens travel only in the Bearer header.
 * CORS off: the SPA is served from the same origin.
 */
export const security = {
  csrf: false,
  cors: {
    allRoutes: false,
  },
};
