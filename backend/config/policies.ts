export const policies = {
  '*': ['isAuthenticated', 'hasRequiredRole'],
  'health/*': true,
  'client-config/*': true,
  'spa/*': true,
};
