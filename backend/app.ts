/**
 * app.ts
 *
 * Entry point. Compiled to dist/app.js and started with `node dist/app.js`.
 * The working directory is switched to this file's folder so Sails lifts with
 * appPath=dist and reads dist/.sailsrc, dist/api and dist/config.
 */
process.chdir(__dirname);

// eslint-disable-next-line @typescript-eslint/no-var-requires
const sailsApp = require('sails') as { lift(config: Record<string, unknown>): void };
// eslint-disable-next-line @typescript-eslint/no-var-requires
const rc = require('sails/accessible/rc') as (namespace: string) => Record<string, unknown>;

sailsApp.lift(rc('sails'));
