/**
 * Shared error type used by both http.ts and query-client.ts.
 * Kept in its own file to avoid a circular dependency between the two modules.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
