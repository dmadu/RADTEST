/**
 * Shared builder for the {error:{code,message}} JSON error format.
 * Only caller-supplied strings are used as messages; anything else
 * (Error objects, validation details) falls back to a safe default.
 */
export interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export interface ResponseContext {
  req: SailsRequest;
  res: SailsResponse;
}

const MAX_MESSAGE_LENGTH = 500;

export function resolveMessage(data: unknown, fallback: string): string {
  if (typeof data === 'string' && data.trim().length > 0) {
    return data.slice(0, MAX_MESSAGE_LENGTH);
  }
  return fallback;
}

export function buildErrorBody(code: string, message: string): ErrorBody {
  return { error: { code, message } };
}

export function sendError(
  ctx: ResponseContext,
  status: number,
  code: string,
  fallback: string,
  data: unknown,
): void {
  const body = buildErrorBody(code, resolveMessage(data, fallback));
  ctx.res.status(status);
  ctx.res.json(body);
}

export function safeRoute(req: SailsRequest): string {
  return `${req.method} ${req.path}`;
}
