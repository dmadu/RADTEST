export = {
  friendlyName: 'Health check',

  description: 'Public liveness probe used by the container HEALTHCHECK.',

  inputs: {},

  exits: {
    success: {
      description: 'The app is up.',
    },
  },

  fn: async function (): Promise<{ status: 'ok' }> {
    return { status: 'ok' };
  },
};
