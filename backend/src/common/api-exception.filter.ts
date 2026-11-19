import { randomUUID } from 'node:crypto';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { toApiError as fromDatabaseError } from '../prisma/db-error.js';
import { ApiError, notFound } from './api-error.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) return;
    const header = response.getHeader('X-Request-Id');
    const requestId = typeof header === 'string' ? header : randomUUID();
    if (header !== requestId) response.setHeader('X-Request-Id', requestId);
    const error = this.toApiError(exception, requestId);
    response.status(error.getStatus()).json({
      success: false,
      data: null,
      error: { code: error.code, message: error.message },
    });
  }

  private toApiError(exception: unknown, requestId: string): ApiError {
    if (exception instanceof ApiError) return exception;
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : exception instanceof Error && 'statusCode' in exception
          ? exception.statusCode
          : undefined;
    if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
      return new ApiError(status, 'file_too_large', 'The file is too large.');
    }
    if (exception instanceof HttpException) {
      const httpStatus = exception.getStatus();
      if (httpStatus === HttpStatus.NOT_FOUND) return notFound();
      const body = exception.getResponse();
      if (
        httpStatus === HttpStatus.BAD_REQUEST &&
        typeof body === 'object' &&
        'message' in body &&
        Array.isArray(body.message)
      ) {
        return new ApiError(httpStatus, 'validation_failed', body.message.join('; '));
      }
      return new ApiError(httpStatus, 'http_error', exception.message);
    }

    const databaseError = fromDatabaseError(exception);
    if (databaseError) return databaseError;

    let frames: string | undefined;
    if (exception instanceof Error) {
      const heading = Error.prototype.toString.call(exception);
      const stack = exception.stack;
      // Omit the exception message, which may contain user or database values.
      if (stack?.startsWith(heading)) frames = stack.slice(heading.length).trimStart();
    }
    this.logger.error(`Request ${requestId} failed`, frames);
    return new ApiError(500, 'internal_error', `Something went wrong. Reference: ${requestId}`);
  }
}
