/**
 * Route mappings.
 *
 * Every API route is declared explicitly here and mapped to an actions2
 * action. Blueprints are disabled. SPA client routes are listed explicitly
 * and served by spa/serve-index.
 */
export const routes = {
  // Public
  'GET /api/health': { action: 'health/get' },
  'GET /api/client-config': { action: 'client-config/get' },

  // Authenticated
  'GET /api/dashboard': { action: 'dashboard/get' },
  'GET /api/projects': { action: 'projects/list' },
  'GET /api/projects/:id': { action: 'projects/get' },
  'GET /api/tasks': { action: 'tasks/list' },
  'GET /api/tasks/:id': { action: 'tasks/get' },
  'POST /api/copilot/token': { action: 'copilot/token' },
  'GET /api/me': { action: 'me/get' },

  // SPA client routes
  'GET /': { action: 'spa/serve-index' },
  'GET /dashboard': { action: 'spa/serve-index' },
};
