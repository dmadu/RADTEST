import { sendError, ResponseContext } from '../../lib/error-response';

/**
 * Overrides Sails' default badRequest. actions2 validation errors arrive
 * as Error objects and are replaced by the safe default message.
 */
export = function badRequest(this: ResponseContext, data?: unknown): void {
  sendError(this, 400, 'bad_request', 'The request was invalid.', data);
};
