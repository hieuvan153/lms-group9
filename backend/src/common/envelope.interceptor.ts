import {
  Injectable,
  StreamableFile,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { REDIRECT_METADATA } from '@nestjs/common/constants.js';
import type { Response } from 'express';
import { map } from 'rxjs';
import { isPage } from './pagination.js';

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<unknown>) {
    if (Reflect.hasMetadata(REDIRECT_METADATA, context.getHandler())) return next.handle();

    const response = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(
      map((data) => {
        if (response.headersSent || data === undefined || data instanceof StreamableFile)
          return data;
        if (isPage(data)) {
          const { items, total, page, limit } = data;
          return { success: true, data: items, error: null, meta: { total, page, limit } };
        }
        return { success: true, data, error: null };
      }),
    );
  }
}
