import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ApiError } from '../common/api-error.js';
import { AuthService, csrfTokenInvalid, unauthenticated } from './auth.service.js';
import type { AuthenticatedRequest } from './current-user.js';
import { ALLOWED_DURING_PASSWORD_CHANGE, IS_PUBLIC } from './decorators.js';
import { UsersService } from './users.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** A request with a body that is not JSON: what a cross-site form or a no-cors fetch can send. */
function isFormLikeBody(request: Request): boolean {
  return request.get('Content-Type') !== undefined && !request.is('application/json');
}

/** Global guard 1 of 2 (plan.md D3): session, account state, CSRF, forced password change. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      // A form on another site can post a URL-encoded, multipart or plain-text body without a
      // preflight, but not JSON: public state-changing routes (sign-in) take JSON only.
      if (!SAFE_METHODS.has(request.method) && isFormLikeBody(request)) throw csrfTokenInvalid();
      return true;
    }

    const session = this.auth.findSession(request);
    if (!session) throw unauthenticated();

    const user = await this.users.loadSessionUser(session.userId);
    if (!user || user.status !== 'active') {
      await this.auth.endSession(request, http.getResponse<Response>());
      throw unauthenticated();
    }
    if (
      !SAFE_METHODS.has(request.method) &&
      !this.auth.csrfMatches(session, request.get('X-CSRF-Token'))
    ) {
      throw csrfTokenInvalid();
    }
    if (
      user.mustChangePassword &&
      !this.reflector.getAllAndOverride<boolean>(ALLOWED_DURING_PASSWORD_CHANGE, targets)
    ) {
      throw new ApiError(
        403,
        'password_change_required',
        'Change your temporary password before you continue.',
      );
    }

    request.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
      mustChangePassword: user.mustChangePassword,
      hasLocalPassword: user.passwordHash !== null,
      ip: request.ip ?? null,
    };
    return true;
  }
}
