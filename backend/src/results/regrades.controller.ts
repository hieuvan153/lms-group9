import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { RegradeDto } from './dto/regrade.dto.js';
import { RegradeService } from './regrade.service.js';
import { Id } from './route-id.js';

/**
 * `RegradesController` of contracts/api.md. The role is checked here; whether the caller teaches
 * the class, and as which lecturer, is decided in `RegradeService`.
 */
@Roles('LECTURER')
@Controller()
export class RegradesController {
  constructor(private readonly regrades: RegradeService) {}

  @Get('assessments/:assessmentId/regrades')
  list(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.regrades.listForAssessment(assessmentId, user);
  }

  @Get('assessment-items/:itemId/regrade-options')
  options(@Id('itemId') itemId: string, @CurrentUser() user: CurrentUser) {
    return this.regrades.listOptions(itemId, user);
  }

  @Post('assessments/:assessmentId/regrades')
  regrade(
    @Id('assessmentId') assessmentId: string,
    @Body() dto: RegradeDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.regrades.regrade(assessmentId, dto, user);
  }
}
