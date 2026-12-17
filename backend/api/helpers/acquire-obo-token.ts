import type { AuthenticationResult, OnBehalfOfRequest } from '@azure/msal-node';
import type { CustomConfig } from '../../config/custom';
import { getMsalClient } from '../../lib/msal-client';

/**
 * acquire-obo-token
 *
 * Exchanges the signed-in user's access token (req.me.rawToken) for a
 * downstream access token using the MSAL on-behalf-of flow.
 *
 * Failure contract (same as generate-direct-line-token): any MSAL error, a null
 * result or a result without an access token is logged with the oid and a
 * static message, then the helper takes the `upstreamError` exit. Callers map
 * that exit to the badGateway response (502, code upstream_error).
 *
 * This helper never uses client-credential or any other app-only token.
 */

interface AcquireOboTokenInputs {
  rawToken: string;
  scopes?: string[];
  oid?: string;
}

interface UpstreamErrorOutput {
  code: 'upstream_error';
  message: string;
}

interface AcquireOboTokenExits {
  success: (accessToken: string) => unknown;
  upstreamError: (error: UpstreamErrorOutput) => unknown;
}

const FAILURE_LOG_MESSAGE = 'acquire-obo-token: on-behalf-of token exchange failed';

const UPSTREAM_ERROR: UpstreamErrorOutput = {
  code: 'upstream_error',
  message: 'The upstream service request failed.',
};

function resolveScopes(requested: string[] | undefined): string[] {
  const cleaned = (requested ?? [])
    .filter((scope): scope is string => typeof scope === 'string')
    .map((scope) => scope.trim())
    .filter((scope) => scope.length > 0);

  if (cleaned.length > 0) {
    return cleaned;
  }

  const custom = sails.config.custom as unknown as CustomConfig;
  return [...custom.graph.oboScopes];
}

function hasAccessToken(result: AuthenticationResult | null): result is AuthenticationResult {
  return (
    result !== null &&
    typeof result === 'object' &&
    typeof result.accessToken === 'string' &&
    result.accessToken.length > 0
  );
}

const acquireOboToken = {
  friendlyName: 'Acquire OBO token',

  description:
    "Exchange the signed-in user's access token for a downstream access token using the on-behalf-of flow.",

  inputs: {
    rawToken: {
      type: 'string',
      required: true,
      description: "The signed-in user's raw bearer token (req.me.rawToken). Never logged.",
    },
    scopes: {
      type: ['string'],
      description:
        'Downstream scopes to request. Defaults to sails.config.custom.graph.oboScopes when omitted or empty.',
    },
    oid: {
      type: 'string',
      description: "The user's object id. Used only for logging.",
    },
  },

  exits: {
    success: {
      outputFriendlyName: 'Access token',
      outputDescription: 'The downstream access token string.',
    },
    upstreamError: {
      description:
        'The on-behalf-of exchange failed. Callers respond with badGateway (502 upstream_error).',
    },
  },

  fn: async function (inputs: AcquireOboTokenInputs, exits: AcquireOboTokenExits): Promise<unknown> {
    const oid = inputs.oid ?? 'unknown';

    let result: AuthenticationResult | null;
    try {
      const request: OnBehalfOfRequest = {
        oboAssertion: inputs.rawToken,
        scopes: resolveScopes(inputs.scopes),
      };
      result = await getMsalClient().acquireTokenOnBehalfOf(request);
    } catch {
      // The MSAL error is intentionally not logged: it can echo request detail.
      sails.log.warn(FAILURE_LOG_MESSAGE, { oid });
      return exits.upstreamError({ ...UPSTREAM_ERROR });
    }

    if (!hasAccessToken(result)) {
      sails.log.warn(FAILURE_LOG_MESSAGE, { oid });
      return exits.upstreamError({ ...UPSTREAM_ERROR });
    }

    return exits.success(result.accessToken);
  },
};

export = acquireOboToken;
