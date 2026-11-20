import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const ROLE_TYPES = ['STUDENT', 'LECTURER', 'ADMIN'] as const;
export type RoleType = (typeof ROLE_TYPES)[number];

/** The signed-in user that `SessionGuard` attaches to every request that is not public. */
export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  roles: RoleType[];
  mustChangePassword: boolean;
  hasLocalPassword: boolean;
  ip: string | null;
}

export type AuthenticatedRequest = Request & { user?: CurrentUser };

/** `@CurrentUser()` injects the signed-in user into a handler parameter. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
