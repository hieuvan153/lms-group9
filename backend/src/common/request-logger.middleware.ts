import { randomUUID } from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(request: Request & { user?: { id: string } }, response: Response, next: NextFunction) {
    const started = performance.now();
    const requestId = request.get('X-Request-Id') || randomUUID();
    response.setHeader('X-Request-Id', requestId);

    response.once('finish', () => {
      console.log(
        JSON.stringify({
          time: new Date().toISOString(),
          method: request.method,
          path: request.originalUrl.split('?', 1)[0],
          status: response.statusCode,
          durationMs: Math.round(performance.now() - started),
          userId: request.user?.id ?? null,
          requestId,
        }),
      );
    });
    next();
  }
}
