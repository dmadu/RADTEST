import { createRemoteJWKSet, type JWTVerifyGetKey } from 'jose';

const cache = new Map<string, JWTVerifyGetKey>();

/**
 * Test seam key. Kept on globalThis (not module state) so it survives Sails
 * re-requiring app modules when a test lifts the app again.
 */
const OVERRIDE_KEY = Symbol.for('rad.jwks.override');

type OverrideHolder = { [OVERRIDE_KEY]?: JWTVerifyGetKey | null };

/**
 * Returns a cached remote JWKS for the Entra tenant. Stubbed in tests.
 */
export function getJwks(tenantId: string): JWTVerifyGetKey {
  const override = (globalThis as OverrideHolder)[OVERRIDE_KEY];
  if (override) {
    return override;
  }
  let jwks = cache.get(tenantId);
  if (!jwks) {
    jwks = createRemoteJWKSet(
      new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`),
    );
    cache.set(tenantId, jwks);
  }
  return jwks;
}

/**
 * Test seam: makes getJwks return the given key set (null restores the remote
 * Entra JWKS). Used by the Mocha root hooks so no test calls Entra.
 */
export function setJwksOverride(keySet: JWTVerifyGetKey | null): void {
  (globalThis as OverrideHolder)[OVERRIDE_KEY] = keySet;
}
