import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ApiError } from '../common/api-error.js';
import { unauthenticated } from '../auth/auth.service.js';
import type { AuthenticatedRequest } from '../auth/current-user.js';
import { MaterialsService } from './materials.service.js';

@Injectable()
export class MaterialUploadGuard implements CanActivate {
  constructor(private readonly materials: MaterialsService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const actor = request.user;
    if (!actor) throw unauthenticated();
    const courseId = request.params.courseId;
    const materialId = request.params.materialId;
    const id = courseId ?? materialId;
    if (typeof id !== 'string' || !isUUID(id)) {
      throw new ApiError(400, 'validation_failed', 'The resource id must be a UUID.');
    }
    if (courseId) await this.materials.assertCourseUploadAccess(id, actor);
    else await this.materials.assertVersionUploadAccess(id, actor);
    return true;
  }
}
