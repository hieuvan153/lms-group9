import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { EnvelopeInterceptor } from './common/envelope.interceptor.js';
import { RequestLoggerMiddleware } from './common/request-logger.middleware.js';

export function configureApp(app: INestApplication) {
  // Register before the body parser so rejected requests receive a request id and a log entry.
  const logger = app.get(RequestLoggerMiddleware);
  app.use(logger.use.bind(logger));
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new EnvelopeInterceptor());
}
