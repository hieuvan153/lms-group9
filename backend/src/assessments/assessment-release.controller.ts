import { Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { AssessmentReleaseService } from './assessment-release.service.js';
import { Id } from './assessments.controller.js';

/**
 * `AssessmentReleaseController` of contracts/api.md: the two releases of an assessment. The
 * role is checked here; the responsible lecturer of the class in `AssessmentReleaseService`.
 */
@Controller()
export class AssessmentReleaseController {
  constructor(private readonly releases: AssessmentReleaseService) {}

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/release-responses')
  @HttpCode(200)
  releaseResponses(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.releases.releaseResponses(assessmentId, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/release-answers')
  @HttpCode(200)
  releaseAnswers(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.releases.releaseAnswers(assessmentId, user);
  }
}
