import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ROLE_TYPES, type RoleType } from '../auth/current-user.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { UsersService } from '../auth/users.service.js';
import { notFound } from '../common/api-error.js';
import {
  CreateAccountDto,
  GrantRoleDto,
  ListAccountsDto,
  ResetPasswordDto,
} from './dto/account.dto.js';

const Id = () => Param('id', new ParseUUIDPipe({ exceptionFactory: () => notFound() }));

/** Account and role management for the Admin (UC-21, UC-22; contracts/api.md, module `admin`). */
@Roles('ADMIN')
@Controller('users')
export class AccountsController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: ListAccountsDto) {
    return this.users.listAccounts(query);
  }

  @Post()
  create(@Body() body: CreateAccountDto, @CurrentUser() actor: CurrentUser) {
    return this.users.createAccount(body, actor);
  }

  @Get(':id')
  get(@Id() id: string) {
    return this.users.getAccount(id);
  }

  @Post(':id/suspend')
  @HttpCode(200)
  suspend(@Id() id: string, @CurrentUser() actor: CurrentUser) {
    return this.users.setStatus(id, 'suspended', actor);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  reactivate(@Id() id: string, @CurrentUser() actor: CurrentUser) {
    return this.users.setStatus(id, 'active', actor);
  }

  @Post(':id/reset-password')
  @HttpCode(204)
  async resetPassword(
    @Id() id: string,
    @Body() body: ResetPasswordDto,
    @CurrentUser() actor: CurrentUser,
  ): Promise<void> {
    await this.users.resetPassword(id, body.temporaryPassword, actor);
  }

  @Post(':id/roles')
  grantRole(@Id() id: string, @Body() body: GrantRoleDto, @CurrentUser() actor: CurrentUser) {
    return this.users.grantRole(id, body, actor);
  }

  @Delete(':id/roles/:role')
  @HttpCode(204)
  async revokeRole(
    @Id() id: string,
    @Param('role') role: string,
    @CurrentUser() actor: CurrentUser,
  ): Promise<void> {
    if (!(ROLE_TYPES as readonly string[]).includes(role)) throw notFound();
    await this.users.revokeRole(id, role as RoleType, actor);
  }
}
