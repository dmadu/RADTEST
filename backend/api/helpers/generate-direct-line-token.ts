import type { DirectLineTokenResponse } from '../../types/domain';


interface HelperInputs {
  oid: string;
}

interface HelperExits {
  success: (result: DirectLineTokenResponse) => void;
  upstreamError: (reason?: string) => void;
}

const ROUTE = 'POST /api/copilot/token';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const helper = {
  friendlyName: 'Generate Direct Line token',

  description: 'Calls Direct Line tokens/generate and returns a token bound to dl_<oid>.',

  inputs: {
    oid: {
      type: 'string',
      required: true,
      description: 'Entra object id of the signed-in user.',
    },
  },

  exits: {
    success: {
      description: 'A Direct Line token was issued.',
    },
    upstreamError: {
      description: 'Direct Line failed or returned an invalid response.',
    },
  },

  fn: async function (inputs: HelperInputs, exits: HelperExits): Promise<void> {
    const { secret, endpoint: rawEndpoint } = sails.config.custom.directLine;
    const endpoint = String(rawEndpoint || '').replace(/\/+$/, '');
    const oid = inputs.oid;

    if (!secret || !endpoint) {
      sails.log.error('Direct Line is not configured', { oid, route: ROUTE });
      return exits.upstreamError('not_configured');
    }

    // Resolve fetch at call time so tests can stub globalThis.fetch.
    const fetchFn: typeof fetch = globalThis.fetch;

    let response: Response;
    try {
      response = await fetchFn(`${endpoint}/tokens/generate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ user: { id: `dl_${oid}` } }),
      });
    } catch {
      sails.log.warn('Direct Line request failed (network)', { oid, route: ROUTE });
      return exits.upstreamError('network');
    }

    if (!response.ok) {
      sails.log.warn('Direct Line returned an error status', {
        oid,
        route: ROUTE,
        status: response.status,
      });
      return exits.upstreamError('status');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      sails.log.warn('Direct Line returned invalid JSON', { oid, route: ROUTE });
      return exits.upstreamError('invalid_json');
    }

    if (!isRecord(payload) || typeof payload.token !== 'string' || payload.token.length === 0) {
      sails.log.warn('Direct Line response has no token', { oid, route: ROUTE });
      return exits.upstreamError('missing_token');
    }

    const expiresRaw = payload.expires_in;
    const expiresIn =
      typeof expiresRaw === 'number' ? expiresRaw : Number(expiresRaw ?? 0) || 0;

    const result: DirectLineTokenResponse = { token: payload.token, expiresIn };
    if (typeof payload.conversationId === 'string' && payload.conversationId.length > 0) {
      result.conversationId = payload.conversationId;
    }

    sails.log.verbose('Direct Line token issued', { oid, route: ROUTE });
    return exits.success(result);
  },
};

export = helper;
