/**
 * Local RS256 keypair and token signer for tests. Tokens are verified against
 * a local JWKS (never login.microsoftonline.com): the root hooks point
 * lib/jwks.ts at it, and suites may also stub getJwks with getLocalJwks().
 */
import { generateKeyPairSync, type KeyObject } from 'crypto';
import sinon from 'sinon';
import { SignJWT, createLocalJWKSet, type JWK, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import * as jwks from '../../lib/jwks';
import { parseList } from '../../lib/env';
import { TEST_ENV } from './env-fixtures';

const KID = 'rad-test-key';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

const PUBLIC_JWK: JWK = {
  ...(publicKey.export({ format: 'jwk' }) as JWK),
  kid: KID,
  alg: 'RS256',
  use: 'sig',
};

const LOCAL_JWKS: JWTVerifyGetKey = createLocalJWKSet({ keys: [PUBLIC_JWK] });

/** Local JWKS that verifies tokens from signTestToken. Synchronous so it can feed sinon .returns(). */
export function getLocalJwks(): JWTVerifyGetKey {
  return LOCAL_JWKS;
}

/** Stubs lib/jwks.ts getJwks with the local JWKS. Undo with sinon.restore() or the returned stub. */
export function stubJwks(): sinon.SinonStub {
  return sinon.stub(jwks, 'getJwks').returns(LOCAL_JWKS);
}

export const DEFAULT_TEST_CLAIMS: JWTPayload = {
  oid: '00000000-0000-0000-0000-0000000000a1',
  name: 'Test User',
  preferred_username: 'test.user@uts.edu.au',
  roles: [],
};

export interface SignOptions {
  tenantId?: string;
  audience?: string;
  issuer?: string;
  expiresIn?: string | number;
  privateKey?: KeyObject;
}

function defaultEntra(): { tenantId: string; audience: string } {
  const entra = typeof sails === 'undefined' ? undefined : sails?.config?.custom?.entra;
  return {
    tenantId: entra?.tenantId ?? TEST_ENV.ENTRA_TENANT_ID,
    audience: entra?.apiAudiences?.[0] ?? parseList(TEST_ENV.ENTRA_API_AUDIENCE)[0],
  };
}

/**
 * Signs an RS256 token shaped like an Entra v2 access token. Claims default to
 * DEFAULT_TEST_CLAIMS; tenant and audience default to the lifted app's config.
 */
export async function signTestToken(
  claims: JWTPayload = DEFAULT_TEST_CLAIMS,
  options: SignOptions = {},
): Promise<string> {
  const defaults = defaultEntra();
  const tenantId = options.tenantId ?? defaults.tenantId;
  return new SignJWT({ tid: tenantId, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: KID, typ: 'JWT' })
    .setIssuer(options.issuer ?? `https://login.microsoftonline.com/${tenantId}/v2.0`)
    .setAudience(options.audience ?? defaults.audience)
    .setIssuedAt()
    .setNotBefore('0s')
    .setExpirationTime(options.expiresIn ?? '10m')
    .sign(options.privateKey ?? privateKey);
}

/** Alias of signTestToken, used by the tasks suite. */
export const createTestToken = signTestToken;
