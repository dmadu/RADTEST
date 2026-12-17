import type { Request, Response } from 'express';
import { hasAnyRequiredRole } from '../../lib/roles';
import type { RoleRequirements } from '../../types/sails';

const FORBIDDEN_MESSAGE = 'You do not have permission to access this resource.';

function getRequirements(): RoleRequirements {
  const map = sails.config.custom?.auth?.roleRequirements;
  return map && typeof map === 'object' ? map : {};
}

/**
 * Enforces any-of role requirements per action identity.
 * Runs after isAuthenticated. Never throws.
 */
export = async function hasRequiredRole(
  req: Request,
  res: Response,
  proceed: () => unknown,
): Promise<unknown> {
  let action = '';
  try {
    action = typeof req.options?.action === 'string' ? req.options.action : '';
    const map = getRequirements();
    const required = Object.prototype.hasOwnProperty.call(map, action) ? map[action] : undefined;

    if (!Array.isArray(required) || required.length === 0) {
      return proceed();
    }

    const userRoles = Array.isArray(req.me?.roles) ? req.me.roles : [];
    if (hasAnyRequiredRole(userRoles, required)) {
      return proceed();
    }
  } catch {
    // Fall through to deny; never throw from a policy.
  }

  sails.log.warn('Access denied: missing required role', {
    oid: req.me?.oid ?? 'unknown',
    action,
  });
  return res.forbidden(FORBIDDEN_MESSAGE);
};
