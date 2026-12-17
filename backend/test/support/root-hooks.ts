/**
 * Mocha root hooks: point token verification at the local test JWKS, lift the
 * Sails app once before every suite and lower it once after the run (see
 * lift-app.ts).
 */
import { setJwksOverride } from '../../lib/jwks';
import { liftApp, lowerApp } from './lift-app';
import { getLocalJwks } from './test-tokens';

export const mochaHooks = {
  async beforeAll(this: Mocha.Context): Promise<void> {
    this.timeout(60000);
    setJwksOverride(getLocalJwks());
    await liftApp();
  },
  async afterAll(): Promise<void> {
    await lowerApp();
    setJwksOverride(null);
  },
};
