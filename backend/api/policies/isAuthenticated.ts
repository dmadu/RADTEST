import type { Request, Response } from 'express';

const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Validates the Bearer token and sets req.me. Roles are normalised in lib/roles.ts
 * via the verify-access-token helper.
 */
export = async function isAuthenticated(
  req: Request,
  res: Response,
  proceed: () => unknown,
): Promise<unknown> {
  const header = req.headers.authorization;
  const match = typeof header === 'string' ? BEARER.exec(header.trim()) : null;
  if (!match) {
    return res.unauthorized('A valid bearer token is required.');
  }
  try {
    const identity = await sails.helpers.verifyAccessToken
      .with({ token: match[1] })
      .tolerate('invalid', () => null);
    if (!identity) {
      sails.log.info('Rejected invalid access token', { action: req.options?.action ?? '' });
      return res.unauthorized('The access token is invalid or expired.');
    }
    req.me = identity;
    return proceed();
  } catch {
    return res.unauthorized('The access token is invalid or expired.');
  }
};
