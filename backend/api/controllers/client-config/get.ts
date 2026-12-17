import type { ClientConfig } from '../../../types/domain';

module.exports = {
  friendlyName: 'Get client config',

  description:
    'Return the public, non-secret settings the SPA needs to sign users in and call the API.',

  inputs: {},

  exits: {
    success: {
      description: 'The public client configuration.',
    },
  },

  fn: async function (): Promise<ClientConfig> {
    const { entra } = sails.config.custom;

    // Built explicitly field by field so no secret or extra field can leak.
    const clientConfig: ClientConfig = {
      tenantId: entra.tenantId,
      spaClientId: entra.spaClientId,
      apiScope: entra.apiScope,
      apiBaseUrl: '/api',
    };

    return clientConfig;
  },
};
