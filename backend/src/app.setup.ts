import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import connectPgSimple from 'connect-pg-simple';
import session from 'express-session';
import { SESSION_COOKIE } from './auth/auth.service.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { EnvelopeInterceptor } from './common/envelope.interceptor.js';
import { RequestLoggerMiddleware } from './common/request-logger.middleware.js';
import { SessionPool } from './prisma/session-pool.js';

/** Server-side sessions in table `session` (plan.md D2). */
function sessionMiddleware(app: INestApplication) {
  const config = app.get(ConfigService);
  const pool = app.get(SessionPool);
  const PgStore = connectPgSimple(session);
  const store = new PgStore({ pool, tableName: 'session', createTableIfMissing: false });
  pool.attachStore(store);
  return session({
    name: SESSION_COOKIE,
    secret: config.getOrThrow<string>('SESSION_SECRET'),
    store,
    resave: false,
    saveUninitialized: false,
    // Every request renews the idle lifetime: a session ends after SESSION_TTL_HOURS without use.
    rolling: true,
    cookie: {
      httpOnly: true,
      // Lax, not Strict: the return from Microsoft is a cross-site navigation that must carry it.
      sameSite: 'lax',
      secure: config.get<string>('NODE_ENV') === 'production',
      path: '/',
      maxAge: config.getOrThrow<number>('SESSION_TTL_HOURS') * 60 * 60 * 1000,
    },
  });
}

export function configureApp(app: INestApplication) {
  // The API runs behind Caddy: trust one proxy for the client address and the HTTPS flag.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  // Register before the body parser so rejected requests receive a request id and a log entry.
  const logger = app.get(RequestLoggerMiddleware);
  app.use(logger.use.bind(logger));
  app.use(sessionMiddleware(app));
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
