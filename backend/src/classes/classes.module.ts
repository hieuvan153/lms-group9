import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { CoursesController, TermsController } from './catalog.controllers.js';
import { ClassesController } from './classes.controller.js';
import { ClassesService } from './classes.service.js';
import { CoursesService } from './courses.service.js';
import { EnrollmentsService } from './enrollments.service.js';
import { RosterImportService } from './roster-import.service.js';
import { RosterUploadGuard, RosterUploadInterceptor } from './roster-upload.js';
import { TermsService } from './terms.service.js';

@Module({
  imports: [AuthModule, PolicyModule],
  controllers: [CoursesController, TermsController, ClassesController],
  providers: [
    ClassesService,
    CoursesService,
    TermsService,
    EnrollmentsService,
    RosterImportService,
    RosterUploadGuard,
    RosterUploadInterceptor,
  ],
  exports: [ClassesService, EnrollmentsService],
})
export class ClassesModule {}
