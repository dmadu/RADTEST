/**
 * Bootstrap
 *
 * Runs once when Sails lifts, before the server starts accepting requests.
 * Reads the RAD configuration through sails.helpers.radConfig() and validates
 * it. An invalid configuration is reported as a single sails.log.error message
 * listing every problem. Bootstrap never throws and always calls done().
 */
import { formatInvalidRadConfigMessage } from '../lib/rad-config-validation';

export async function bootstrap(done: (err?: Error) => void): Promise<void> {
  try {
    const config = await sails.helpers.radConfig();
    const result = await sails.helpers.validateRadConfig(config);

    if (!result.valid) {
      sails.log.error(formatInvalidRadConfigMessage(result.errors));
    } else {
      sails.log.verbose(
        `RAD configuration loaded from config/rad.ts: ${config.categories.length} categories, ` +
          `${config.newsSources.length} news sources, ${config.tools.length} tools, ` +
          `${config.knowledgeBase.length} knowledge base entries.`,
      );
    }
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    sails.log.error(
      `Invalid RAD configuration in config/rad.ts: the configuration could not be read or validated (${reason}). ` +
        'Fix config/rad.ts and restart the app.',
    );
  }

  done();
}
