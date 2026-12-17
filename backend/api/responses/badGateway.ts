import { sendError, safeRoute, ResponseContext } from '../../lib/error-response';

export = function badGateway(this: ResponseContext, data?: unknown): void {
  sails.log.warn(`upstream_error on ${safeRoute(this.req)}`);
  sendError(this, 502, 'upstream_error', 'An upstream service failed.', data);
};
