import { sendError, safeRoute, ResponseContext } from '../../lib/error-response';

export = function serverError(this: ResponseContext, data?: unknown): void {
  sails.log.error(`server_error on ${safeRoute(this.req)}`);
  sendError(this, 500, 'server_error', 'An unexpected error occurred.', data);
};
