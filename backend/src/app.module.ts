import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdminModule } from './admin/admin.module.js';
import { AssessmentsModule } from './assessments/assessments.module.js';
import { AttemptsModule } from './attempts/attempts.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ClassesModule } from './classes/classes.module.js';
import { RequestLoggerMiddleware } from './common/request-logger.middleware.js';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { MaterialsModule } from './materials/materials.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PolicyModule } from './policy/policy.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ResultsModule } from './results/results.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ envFilePath: '../.env', isGlobal: true, validate: validateEnv }),
    PrismaModule,
    HealthModule,
    AuthModule,
    PolicyModule,
    AdminModule,
    ClassesModule,
    MaterialsModule,
    AssessmentsModule,
    AttemptsModule,
    ResultsModule,
    NotificationsModule,
  ],
  providers: [RequestLoggerMiddleware],
})
export class AppModule {}
