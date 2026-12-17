import type { DirectLineTokenResponse } from '../../../types/domain';

interface DirectLineHelpers {
  generateDirectLineToken: {
    with: (inputs: { oid: string }) => Promise<DirectLineTokenResponse>;
  };
}

interface ActionContext {
  req: { me?: { oid: string } };
}

interface ActionExits {
  success: (body: DirectLineTokenResponse) => void;
  badGateway: (message?: string) => void;
}

const ROUTE = 'POST /api/copilot/token';
const UPSTREAM_MESSAGE = 'The Copilot token service is currently unavailable.';

const action = {
  friendlyName: 'Issue Copilot Direct Line token',

  description: 'Returns a Direct Line token bound to dl_<oid> for the signed-in user.',

  inputs: {},

  exits: {
    success: {
      description: 'Token issued.',
    },
    badGateway: {
      description: 'Direct Line failed.',
      responseType: 'badGateway',
    },
  },

  fn: async function (this: ActionContext, _inputs: Record<string, never>, exits: ActionExits): Promise<void> {
    const oid = this.req.me?.oid;
    if (!oid) {
      // Policies guarantee req.me; treat a missing oid as an upstream failure safely.
      sails.log.warn('Copilot token requested without oid', { route: ROUTE });
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    const helpers = sails.helpers as unknown as DirectLineHelpers;
    let result: DirectLineTokenResponse;
    try {
      result = await helpers.generateDirectLineToken.with({ oid });
    } catch {
      sails.log.warn('Copilot token generation failed', { oid, route: ROUTE });
      return exits.badGateway(UPSTREAM_MESSAGE);
    }

    const body: DirectLineTokenResponse = { token: result.token, expiresIn: result.expiresIn };
    if (result.conversationId) {
      body.conversationId = result.conversationId;
    }
    return exits.success(body);
  },
};

export = action;
