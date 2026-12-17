/**
 * Mocha configuration.
 *
 * Specs are TypeScript, compiled by ts-node. Node 22+ can strip TypeScript
 * types natively, and Mocha would then load specs through that path, which
 * rejects TS-only syntax such as `export =` and `import x = require()`. On
 * Node versions with that feature, run Mocha with it turned off so ts-node
 * handles every file. Node 20 (the project's target) has no such feature.
 */
const nativeTypeStripping = Boolean(process.features && process.features.typescript);

module.exports = {
  extension: ['ts'],
  require: [
    'ts-node/register/transpile-only',
    'test/support/env-fixtures.ts',
    'test/support/root-hooks.ts',
  ],
  spec: ['test/**/*.test.ts'],
  timeout: 30000,
  exit: true,
  ...(nativeTypeStripping ? { 'node-option': ['no-experimental-strip-types'] } : {}),
};
