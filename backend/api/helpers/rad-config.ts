import type { RadConfig } from '../../types/domain';

/**
 * rad-config
 *
 * The only approved way to read RAD data (categories, news sources, tools and
 * knowledge base entries). Returns sails.config.rad (from config/rad.ts) as-is.
 * There is no database or other source, and no caching beyond the process
 * lifetime: changes to config/rad.ts take effect after a restart.
 *
 * Usage: const rad = await sails.helpers.radConfig();
 */
export = {
  friendlyName: 'RAD config',

  description: 'Return the RAD configuration (sails.config.rad) typed as RadConfig.',

  inputs: {},

  exits: {
    success: {
      outputFriendlyName: 'RAD configuration',
      outputDescription: 'The categories, newsSources, tools and knowledgeBase collections.',
      outputType: 'ref',
    },
  },

  fn: async function (): Promise<RadConfig> {
    return sails.config.rad;
  },
};
