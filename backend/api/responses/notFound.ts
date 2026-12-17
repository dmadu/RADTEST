import { sendError, ResponseContext } from '../../lib/error-response';

export = function notFound(this: ResponseContext, data?: unknown): void {
  sendError(this, 404, 'not_found', 'The requested resource was not found.', data);
};
