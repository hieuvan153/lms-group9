import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { notAllowed } from '../common/api-error.js';
import type { AuthenticatedRequest, RoleType } from './current-user.js';
import { ROLES } from './decorators.js';

/** Global guard 2 of 2 (plan.md D3): `@Roles(...)` on the handler or the controller. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const required = this.reflector.getAllAndOverride<RoleType[] | undefined>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user?.roles.some((role) => required.includes(role))) throw notAllowed();
    return true;
  }
}
