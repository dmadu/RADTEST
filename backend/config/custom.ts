import { loadEnv, type EnvSettings } from '../lib/env';

/**
 * Env-backed settings, exposed as sails.config.custom.
 */
export interface CustomConfig extends EnvSettings {
  auth: {
    /** Any-of role requirements keyed by action identity, e.g. 'dashboard/get'. */
    roleRequirements: Record<string, string[]>;
  };
}

export const custom: CustomConfig = {
  ...loadEnv(),
  auth: {
    roleRequirements: {},
  },
};
