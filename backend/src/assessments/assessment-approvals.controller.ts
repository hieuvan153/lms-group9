import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { AssessmentApprovalsService } from './assessment-approvals.service.js';
import { Id } from './assessments.controller.js';
import { DecideApprovalDto } from './dto/decide-approval.dto.js';
import { ListApprovalsDto } from './dto/list-approvals.dto.js';

/**
 * `AssessmentApprovalsController` of contracts/api.md. The class role and the lead-lecturer
 * designation are checked in `AssessmentApprovalsService` (plan.md D2).
 */
@Controller()
export class AssessmentApprovalsController {
  constructor(private readonly approvals: AssessmentApprovalsService) {}

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/approval-requests')
  submit(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.approvals.submitForApproval(assessmentId, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/withdraw-from-approval')
  @HttpCode(200)
  withdraw(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.approvals.withdraw(assessmentId, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/return-to-draft')
  @HttpCode(200)
  returnToDraft(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.approvals.returnToDraft(assessmentId, user);
  }

  @Roles('LECTURER')
  @Get('assessment-approvals')
  list(@Query() query: ListApprovalsDto, @CurrentUser() user: CurrentUser) {
    return this.approvals.listForLead(user, query);
  }

  @Roles('LECTURER')
  @Post('assessment-approvals/:approvalId/decision')
  @HttpCode(200)
  decide(
    @Id('approvalId') approvalId: string,
    @Body() body: DecideApprovalDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.approvals.decide(approvalId, body.decision, body.note, user);
  }
}
