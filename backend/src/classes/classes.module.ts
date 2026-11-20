import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { ClassesService } from './classes.service.js';
import { CoursesService } from './courses.service.js';
import { EnrollmentsService } from './enrollments.service.js';
import { RosterImportService } from './roster-import.service.js';
import { TermsService } from './terms.service.js';

@Module({
  imports: [AuthModule, PolicyModule],
  providers: [
    ClassesService,
    CoursesService,
    TermsService,
    EnrollmentsService,
    RosterImportService,
  ],
  exports: [ClassesService, EnrollmentsService],
})
export class ClassesModule {}
