import { jwtVerify, type JWTPayload } from 'jose';
import { getJwks } from '../../lib/jwks';
import { normaliseRoles } from '../../lib/roles';
import type { UserIdentity } from '../../types/domain';

interface Inputs {
  token: string;
}

interface Exits {
  success: (identity: UserIdentity) => unknown;
  invalid: () => unknown;
}

/**
 * Entra issues v1 tokens (issuer sts.windows.net) unless the API registration's
 * manifest sets accessTokenAcceptedVersion to 2. Both are pinned to the tenant
 * and signed with the same keys, so accept either.
 */
function trustedIssuers(tenantId: string): string[] {
  return [
    `https://login.microsoftonline.com/${tenantId}/v2.0`,
    `https://sts.windows.net/${tenantId}/`,
  ];
}

function rejectionReason(error: unknown): Record<string, string> {
  const err = (error ?? {}) as { code?: unknown; claim?: unknown; name?: unknown };
  const reason: Record<string, string> = {
    code: typeof err.code === 'string' ? err.code : typeof err.name === 'string' ? err.name : 'unknown',
  };
  if (typeof err.claim === 'string') {
    reason.claim = err.claim;
  }
  return reason;
}

function claimString(payload: JWTPayload, name: string): string {
  const value = payload[name];
  return typeof value === 'string' ? value : '';
}

export = {
  friendlyName: 'Verify access token',
  description: 'Validate an Entra access token and map its claims to a UserIdentity.',
  inputs: {
    token: { type: 'string', required: true },
  },
  exits: {
    success: { description: 'Token valid.' },
    invalid: { description: 'Token missing, malformed, expired or not trusted.' },
  },
  fn: async function (inputs: Inputs, exits: Exits): Promise<unknown> {
    const { tenantId, apiAudiences } = sails.config.custom.entra;
    try {
      const { payload } = await jwtVerify(inputs.token, getJwks(tenantId), {
        algorithms: ['RS256'],
        issuer: trustedIssuers(tenantId),
        audience: apiAudiences,
        clockTolerance: 60,
      });
      const oid = claimString(payload, 'oid');
      if (!oid) {
        sails.log.info('Access token has no oid claim');
        return exits.invalid();
      }
      const identity: UserIdentity = {
        oid,
        tid: claimString(payload, 'tid'),
        name: claimString(payload, 'name'),
        email:
          claimString(payload, 'preferred_username') ||
          claimString(payload, 'email') ||
          claimString(payload, 'upn'),
        roles: normaliseRoles(payload),
        rawToken: inputs.token,
      };
      return exits.success(identity);
    } catch (error) {
      // Log only the jose error code and failing claim name, never the token.
      sails.log.info('Access token failed verification', rejectionReason(error));
      return exits.invalid();
    }
  },
};
