import type { DashboardData, UserIdentity } from '../../../types/domain';

/**
 * GET /api/dashboard
 *
 * Returns the personalised dashboard payload for the signed-in user.
 * The payload is built only from req.me, which isAuthenticated populates.
 * It uses no database, no session and no external calls.
 *
 * Security: the object is built field by field. req.me is never spread, so
 * rawToken, tid and any other claim cannot leak into the response.
 */

interface DashboardActionContext {
  req: {
    me?: UserIdentity;
  };
}

interface DashboardExits {
  success: (data: DashboardData) => void;
  unauthorized: () => void;
}

function resolveWelcomeName(me: UserIdentity): string {
  const name = typeof me.name === 'string' ? me.name.trim() : '';
  if (name !== '') {
    return name;
  }
  return typeof me.email === 'string' ? me.email : '';
}

const action = {
  friendlyName: 'Get dashboard',

  description:
    'Return the personalised dashboard data (user identity and welcome name) for the signed-in user, derived only from validated token claims.',

  inputs: {},

  exits: {
    success: {
      description: 'Dashboard data for the signed-in user.',
    },
    unauthorized: {
      description: 'No authenticated user is available on the request.',
      responseType: 'unauthorized',
    },
  },

  fn: async function (
    this: DashboardActionContext,
    _inputs: Record<string, never>,
    exits: DashboardExits,
  ): Promise<void> {
    const me = this.req.me;

    if (!me) {
      // isAuthenticated guarantees req.me; this is purely defensive.
      return exits.unauthorized();
    }

    const data: DashboardData = {
      user: {
        oid: me.oid,
        name: me.name,
        email: me.email,
        roles: Array.isArray(me.roles) ? [...me.roles] : [],
      },
      welcomeName: resolveWelcomeName(me),
    };

    return exits.success(data);
  },
};

export = action;
