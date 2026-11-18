import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiError, notFound } from './api-error.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const error = this.toApiError(exception);
    response.status(error.getStatus()).json({
      success: false,
      data: null,
      error: { code: error.code, message: error.message },
    });
  }

  private toApiError(exception: unknown): ApiError {
    if (exception instanceof ApiError) return exception;
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status === 404) return notFound();
      const body = exception.getResponse();
      if (
        status === 400 &&
        typeof body === 'object' &&
        'message' in body &&
        Array.isArray(body.message)
      ) {
        return new ApiError(status, 'validation_failed', body.message.join('; '));
      }
      return new ApiError(status, 'http_error', exception.message);
    }

    this.logger.error(exception instanceof Error ? exception.stack : 'Unknown error');
    return new ApiError(500, 'internal_error', 'Something went wrong.');
  }
}
