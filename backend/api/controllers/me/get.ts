import type { GraphProfile } from '../../../types/domain';

/**
 * me/get
 *
 * GET /api/me - returns the signed-in user's Microsoft Graph profile,
 * obtained on-behalf-of the user (OBO). Never falls back to app-only tokens.
 */

interface MeRequestIdentity {
  oid: string;
  rawToken: string;
}

interface MeActionContext {
  req: {
    me?: MeRequestIdentity;
  };
}

interface MeExits {
  success: (body: GraphProfile) => unknown;
  badGateway: (message: string) => unknown;
}

interface HelperInvocation<T> {
  with: (args: Record<string, unknown>) => Promise<T>;
}

interface MeHelpers {
  acquireOboToken: HelperInvocation<unknown>;
  callGraph: HelperInvocation<unknown>;
}

const ROUTE = 'GET /api/me';
const UPSTREAM_MESSAGE = 'Unable to retrieve your profile from Microsoft Graph.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractAccessToken(result: unknown): string | undefined {
  if (typeof result === 'string' && result.length > 0) {
    return result;
  }
  if (isRecord(result) && typeof result.accessToken === 'string' && result.accessToken.length > 0) {
    return result.accessToken;
  }
  return undefined;
}

function requiredString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function optionalString(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' ? value : null;
}

function toGraphProfile(raw: unknown): GraphProfile | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const id = requiredString(raw, 'id');
  if (!id) {
    return undefined;
  }
  return {
    id,
    displayName: optionalString(raw, 'displayName'),
    mail: optionalString(raw, 'mail'),
    userPrincipalName: optionalString(raw, 'userPrincipalName'),
    jobTitle: optionalString(raw, 'jobTitle'),
    officeLocation: optionalString(raw, 'officeLocation'),
  };
}

export = {
  friendlyName: 'Get my Graph profile',

  description:
    "Return the signed-in user's Microsoft Graph profile, retrieved on-behalf-of the user.",

  inputs: {},

  exits: {
    success: {
      description: 'The GraphProfile of the signed-in user.',
    },
    badGateway: {
      description: 'OBO token acquisition or the Microsoft Graph call failed.',
      responseType: 'badGateway',
    },
  },

  fn: async function (this: MeActionContext, _inputs: Record<string, never>, exits: MeExits): Promise<unknown> {
    const me = this.req.me;
    const oid = me ? me.oid : 'unknown';
    const helpers = sails.helpers as unknown as MeHelpers;

    if (!me || !me.rawToken) {
      sails.log.warn(`[me/get] missing user identity oid=${oid} route=${ROUTE}`);
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    let graphToken: string | undefined;
    try {
      // Scopes default to sails.config.custom.graph.oboScopes (GRAPH_OBO_SCOPES).
      const oboResult = await helpers.acquireOboToken.with({
        rawToken: me.rawToken,
        oid,
      });
      graphToken = extractAccessToken(oboResult);
    } catch {
      sails.log.error(`[me/get] OBO token acquisition failed oid=${oid} route=${ROUTE}`);
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    if (!graphToken) {
      sails.log.error(`[me/get] OBO returned no access token oid=${oid} route=${ROUTE}`);
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    let raw: unknown;
    try {
      raw = await helpers.callGraph.with({ accessToken: graphToken, path: '/me' });
    } catch {
      sails.log.error(`[me/get] Graph /me call failed oid=${oid} route=${ROUTE}`);
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    const profile = toGraphProfile(raw);
    if (!profile) {
      sails.log.error(`[me/get] Graph /me returned an unexpected body oid=${oid} route=${ROUTE}`);
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    return exits.success(profile);
  },
};
