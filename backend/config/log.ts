/**
 * Log configuration (sails.config.log)
 *
 * Level comes from LOG_LEVEL (via lib/env.ts) and falls back to the Sails
 * default 'info' when unset.
 */
import { getLogLevel } from '../lib/env';

module.exports.log = {
  level: getLogLevel(),
};
