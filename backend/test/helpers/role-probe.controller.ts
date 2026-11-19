import { Controller, Get } from '@nestjs/common';
import { CurrentUser, Roles } from '../../src/auth/decorators.js';

// Test-only routes for the global guards: one for Admins, one for any signed-in user.
@Controller('test/roles')
export class RoleProbeController {
  @Roles('ADMIN')
  @Get('admin-only')
  adminOnly(@CurrentUser() user: CurrentUser) {
    return { id: user.id };
  }

  @Get('any-user')
  anyUser(@CurrentUser() user: CurrentUser) {
    return { id: user.id, roles: user.roles };
  }
}
