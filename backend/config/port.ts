/**
 * Top-level port setting (sails.config.port)
 *
 * Comes from PORT (via lib/env.ts), defaulting to 1337.
 */
import { getPort } from '../lib/env';

module.exports.port = getPort();
