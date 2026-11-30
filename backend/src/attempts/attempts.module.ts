import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { AttemptsController } from './attempts.controller.js';
import { AttemptsService } from './attempts.service.js';
import { AutoSubmitJob } from './auto-submit.job.js';

@Module({
  imports: [AuthModule, PolicyModule, NotificationsModule],
  controllers: [AttemptsController],
  providers: [AttemptsService, AutoSubmitJob],
})
export class AttemptsModule {}
