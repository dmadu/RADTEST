/**
 * call-graph
 *
 * Calls Microsoft Graph with a delegated (OBO-acquired) Bearer token using
 * native fetch and returns the parsed JSON body.
 *
 * Failures (network errors, non-2xx responses, invalid JSON) exit through
 * `upstreamError`. The error message includes the HTTP status code but
 * NEVER the token or the Authorization header.
 */

interface CallGraphInputs {
  accessToken: string;
  path: string;
}

interface CallGraphExits {
  success: (body: unknown) => unknown;
  upstreamError: (err: Error) => unknown;
}

function readString(source: unknown, key: string): string | undefined {
  if (typeof source !== 'object' || source === null) {
    return undefined;
  }
  const value: unknown = (source as Record<string, unknown>)[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function readObject(source: unknown, key: string): unknown {
  if (typeof source !== 'object' || source === null) {
    return undefined;
  }
  return (source as Record<string, unknown>)[key];
}

function resolveGraphBaseUrl(): string | undefined {
  const custom: unknown = sails.config.custom;
  return (
    readString(custom, 'graphBaseUrl') ??
    readString(custom, 'GRAPH_BASE_URL') ??
    readString(readObject(custom, 'graph'), 'baseUrl') ??
    readString(readObject(custom, 'graph'), 'baseURL')
  );
}

function upstream(message: string, status?: number): Error {
  const err = new Error(message);
  err.name = 'UpstreamError';
  if (status !== undefined) {
    (err as Error & { status?: number }).status = status;
  }
  return err;
}

export = {
  friendlyName: 'Call Graph',

  description:
    'Call Microsoft Graph with a delegated Bearer token and return the parsed JSON body.',

  inputs: {
    accessToken: {
      type: 'string',
      required: true,
      description: 'Delegated Graph access token (never logged).',
    },
    path: {
      type: 'string',
      required: true,
      description: "Graph path relative to GRAPH_BASE_URL, e.g. '/me'.",
    },
  },

  exits: {
    success: {
      description: 'Parsed JSON body returned by Microsoft Graph.',
    },
    upstreamError: {
      description: 'Microsoft Graph could not be reached or returned a non-2xx status.',
    },
  },

  fn: async function (inputs: CallGraphInputs, exits: CallGraphExits): Promise<unknown> {
    const baseUrl = resolveGraphBaseUrl();
    if (!baseUrl) {
      return exits.upstreamError(upstream('Graph base URL is not configured'));
    }

    const url = `${baseUrl.replace(/\/+$/, '')}${inputs.path.startsWith('/') ? '' : '/'}${inputs.path}`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${inputs.accessToken}`,
          Accept: 'application/json',
        },
      });
    } catch {
      return exits.upstreamError(upstream('Graph request failed: network error'));
    }

    if (!response.ok) {
      return exits.upstreamError(
        upstream(`Graph request failed with status ${response.status}`, response.status),
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return exits.upstreamError(
        upstream(`Graph response was not valid JSON (status ${response.status})`, response.status),
      );
    }

    return exits.success(body);
  },
};
