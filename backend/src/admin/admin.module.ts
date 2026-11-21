import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccountsController } from './accounts.controller.js';
import { DepartmentsController } from './departments.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [AccountsController, DepartmentsController],
})
export class AdminModule {}
