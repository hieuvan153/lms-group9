import { Controller } from '@nestjs/common';
import { AssessmentApprovalsService } from './assessment-approvals.service.js';

/** `AssessmentApprovalsController` of contracts/api.md. */
@Controller()
export class AssessmentApprovalsController {
  constructor(private readonly approvals: AssessmentApprovalsService) {}
}
