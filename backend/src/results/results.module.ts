import { Module } from '@nestjs/common';
import { GradingJob } from './grading.job.js';
import { GradingService } from './grading.service.js';

@Module({
  providers: [GradingService, GradingJob],
  exports: [GradingService],
})
export class ResultsModule {}
