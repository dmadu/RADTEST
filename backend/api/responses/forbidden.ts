import { sendError, ResponseContext } from '../../lib/error-response';

export = function forbidden(this: ResponseContext, data?: unknown): void {
  sendError(this, 403, 'forbidden', 'You do not have access to this resource.', data);
};
