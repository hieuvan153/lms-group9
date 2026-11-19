import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Logger, PayloadTooLargeException, type ArgumentsHost } from '@nestjs/common';
import { ApiError } from './api-error.js';
import { ApiExceptionFilter } from './api-exception.filter.js';

describe('ApiExceptionFilter', () => {
  const json = jest.fn();
  const status = jest.fn<(code: number) => { json: typeof json }>().mockReturnValue({ json });
  const requestId = 'test-request-id';
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status, getHeader: () => requestId }) }),
  } as unknown as ArgumentsHost;
  const filter = new ApiExceptionFilter();

  beforeEach(() => {
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the status, code and message of an API error', () => {
    filter.catch(new ApiError(403, 'not_allowed', 'Not allowed'), host);
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: null,
      error: { code: 'not_allowed', message: 'Not allowed' },
    });
  });

  it('returns a neutral 500 response for an unexpected error', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    filter.catch(new Error('password=private-detail'), host);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: null,
      error: { code: 'internal_error', message: `Something went wrong. Reference: ${requestId}` },
    });
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining(requestId),
      expect.stringContaining('at '),
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain('private-detail');
  });

  it('returns a stable 413 response without parser details', () => {
    filter.catch(new PayloadTooLargeException('Private parser detail'), host);
    expect(status).toHaveBeenCalledWith(413);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: null,
      error: { code: 'file_too_large', message: 'The file is too large.' },
    });
  });
});
