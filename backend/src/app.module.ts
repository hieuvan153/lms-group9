import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AdminModule } from './admin/admin.module.js';
import { AssessmentsModule } from './assessments/assessments.module.js';
import { AttemptsModule } from './attempts/attempts.module.js';
import { AuthModule } from './auth/auth.module.js';
import { RolesGuard } from './auth/roles.guard.js';
import { SessionGuard } from './auth/session.guard.js';
import { ClassesModule } from './classes/classes.module.js';
import { RequestLoggerMiddleware } from './common/request-logger.middleware.js';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { MaterialsModule } from './materials/materials.module.js';
import { MATERIALS_ACCESS } from './materials/materials-access.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PolicyModule } from './policy/policy.module.js';
import { ClassPolicy } from './policy/class-policy.service.js';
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
    MaterialsModule.withAccess({ provide: MATERIALS_ACCESS, useExisting: ClassPolicy }),
    AssessmentsModule,
    AttemptsModule,
    ResultsModule,
    NotificationsModule,
  ],
  providers: [
    RequestLoggerMiddleware,
    // Global guards, in this order: session first, then roles (plan.md D3).
    { provide: APP_GUARD, useExisting: SessionGuard },
    { provide: APP_GUARD, useExisting: RolesGuard },
  ],
})
export class AppModule {}
