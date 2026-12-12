import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { AttemptsController } from './attempts.controller.js';
import { AttemptsService } from './attempts.service.js';
import { AutoSubmitJob } from './auto-submit.job.js';
import { ExceptionsController } from './exceptions.controller.js';
import { ExceptionsService } from './exceptions.service.js';

@Module({
  imports: [AuthModule, PolicyModule, NotificationsModule],
  controllers: [AttemptsController, ExceptionsController],
  providers: [AttemptsService, AutoSubmitJob, ExceptionsService],
})
export class AttemptsModule {}
