import { Controller } from '@nestjs/common';
import { AssessmentReleaseService } from './assessment-release.service.js';

/** `AssessmentReleaseController` of contracts/api.md: its routes come with story 5. */
@Controller()
export class AssessmentReleaseController {
  constructor(private readonly releases: AssessmentReleaseService) {}
}
