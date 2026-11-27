export type Code = 'bad_request' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'validation_failed' | 'rate_limited' | 'unavailable' | 'internal';
const STATUS: Record<Code, number> = { bad_request: 400, unauthorized: 401, forbidden: 403, not_found: 404, conflict: 409, validation_failed: 422, rate_limited: 429, unavailable: 503, internal: 500 };
export class HttpError extends Error {
  constructor(public code: Code, message: string, public details?: unknown) { super(message); }
  get status() { return STATUS[this.code]; }
}
export const E = {
  forbidden: () => new HttpError('forbidden', 'You do not have permission to do that'),
  notFound: (w = 'Resource') => new HttpError('not_found', `${w} not found`),
  conflict: (m: string) => new HttpError('conflict', m),
};
