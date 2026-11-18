import { EventEmitter } from 'node:events';
import { describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';
import { RequestLoggerMiddleware } from './request-logger.middleware.js';

describe('RequestLoggerMiddleware', () => {
  it.each(['test-request-id', undefined])('logs one safe line for request id %s', (providedId) => {
    const setHeader = jest.fn<(name: string, value: string) => void>();
    const response = Object.assign(new EventEmitter(), { setHeader, statusCode: 201 });
    const request = {
      get: jest.fn(() => providedId),
      method: 'POST',
      originalUrl: '/api/test?token=private-query',
      body: { password: 'private-password' },
      headers: { cookie: 'private-cookie', authorization: 'private-token' },
    };
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const next = jest.fn();
      new RequestLoggerMiddleware().use(
        request as unknown as Request,
        response as unknown as Response,
        next,
      );
      expect(next).toHaveBeenCalledTimes(1);
      expect(log).not.toHaveBeenCalled();
      Object.assign(request, { user: { id: 'fixture-user' } });
      response.emit('finish');
      response.emit('finish');

      expect(log).toHaveBeenCalledTimes(1);
      const line = String(log.mock.calls[0][0]);
      expect(line).not.toContain('private-');
      const requestId = setHeader.mock.calls[0][1];
      expect(setHeader).toHaveBeenCalledWith('X-Request-Id', requestId);
      if (providedId) expect(requestId).toBe(providedId);
      else expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
      expect(JSON.parse(line)).toEqual({
        time: expect.any(String),
        method: 'POST',
        path: '/api/test',
        status: 201,
        durationMs: expect.any(Number),
        userId: 'fixture-user',
        requestId,
      });
    } finally {
      log.mockRestore();
    }
  });
});
