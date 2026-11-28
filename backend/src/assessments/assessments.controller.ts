import { Controller } from '@nestjs/common';
import { AssessmentsService } from './assessments.service.js';

/** `AssessmentsController` of contracts/api.md. */
@Controller()
export class AssessmentsController {
  constructor(private readonly assessments: AssessmentsService) {}
}
