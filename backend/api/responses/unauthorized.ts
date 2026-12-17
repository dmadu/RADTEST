import { sendError, ResponseContext } from '../../lib/error-response';

export = function unauthorized(this: ResponseContext, data?: unknown): void {
  sendError(this, 401, 'unauthorized', 'Authentication is required.', data);
};
