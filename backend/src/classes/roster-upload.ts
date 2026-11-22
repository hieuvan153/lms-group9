import {
  Injectable,
  type CallHandler,
  type CanActivate,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { isUUID } from 'class-validator';
import { memoryStorage } from 'multer';
import { unauthenticated } from '../auth/auth.service.js';
import type { AuthenticatedRequest } from '../auth/current-user.js';
import { notAllowed } from '../common/api-error.js';
import { ClassPolicy } from '../policy/class-policy.service.js';

/**
 * Checks the roster manager before the file is read (contracts/api.md, POST
 * /api/classes/:id/roster), so a caller without the right gets 403 and never 413.
 */
@Injectable()
export class RosterUploadGuard implements CanActivate {
  constructor(private readonly policy: ClassPolicy) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user) throw unauthenticated();
    const classId = request.params.id;
    if (typeof classId !== 'string' || !isUUID(classId)) throw notAllowed();
    if (!(await this.policy.canManageRoster(user, classId))) throw notAllowed();
    return true;
  }
}

/** The part `file` in memory, at most `ROSTER_MAX_BYTES` (larger: 413 `file_too_large`). */
@Injectable()
export class RosterUploadInterceptor implements NestInterceptor {
  constructor(private readonly config: ConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const interceptor = new (FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: this.config.getOrThrow<number>('ROSTER_MAX_BYTES'),
        files: 1,
        fieldSize: 8192,
      },
    }))();
    return interceptor.intercept(context, next);
  }
}
