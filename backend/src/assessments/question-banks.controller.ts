import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { notAllowed, notFound } from '../common/api-error.js';
import { CreateQuestionBankDto } from './dto/create-question-bank.dto.js';
import { GrantBankPermissionDto } from './dto/grant-bank-permission.dto.js';
import { GrantCandidatesDto } from './dto/grant-candidates.dto.js';
import { ListQuestionBanksDto } from './dto/list-question-banks.dto.js';
import { QuestionBanksService } from './question-banks.service.js';

/** An id that is not a UUID is an unknown bank or grant: 404 for the Admin, 403 for others. */
function checkIds(user: CurrentUser, ...ids: string[]): void {
  if (!ids.every((id) => isUUID(id)))
    throw user.roles.includes('ADMIN') ? notFound() : notAllowed();
}

/**
 * `QuestionBanksController` of contracts/api.md (US-3.1). Who may call what is decided in
 * `QuestionBanksService` with `BankPolicy` (plan.md D3).
 */
@Controller('question-banks')
export class QuestionBanksController {
  constructor(private readonly banks: QuestionBanksService) {}

  @Get()
  list(@Query() query: ListQuestionBanksDto, @CurrentUser() user: CurrentUser) {
    return this.banks.list(user, query);
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() body: CreateQuestionBankDto, @CurrentUser() user: CurrentUser) {
    return this.banks.create(body, user);
  }

  @Get(':bankId')
  get(@Param('bankId') bankId: string, @CurrentUser() user: CurrentUser) {
    checkIds(user, bankId);
    return this.banks.get(bankId, user);
  }

  @Get(':bankId/grants')
  listGrants(@Param('bankId') bankId: string, @CurrentUser() user: CurrentUser) {
    checkIds(user, bankId);
    return this.banks.listGrants(bankId, user);
  }

  @Get(':bankId/grant-candidates')
  grantCandidates(
    @Param('bankId') bankId: string,
    @Query() query: GrantCandidatesDto,
    @CurrentUser() user: CurrentUser,
  ) {
    checkIds(user, bankId);
    return this.banks.searchGrantCandidates(bankId, query.search, user);
  }

  @Post(':bankId/grants')
  grant(
    @Param('bankId') bankId: string,
    @Body() body: GrantBankPermissionDto,
    @CurrentUser() user: CurrentUser,
  ) {
    checkIds(user, bankId);
    return this.banks.grantAccess(bankId, body.lecturerId, body.permission, user);
  }

  @Post(':bankId/grants/:grantId/revoke')
  @HttpCode(200)
  revokeGrant(
    @Param('bankId') bankId: string,
    @Param('grantId') grantId: string,
    @CurrentUser() user: CurrentUser,
  ) {
    checkIds(user, bankId, grantId);
    return this.banks.revokeGrant(bankId, grantId, user);
  }
}
