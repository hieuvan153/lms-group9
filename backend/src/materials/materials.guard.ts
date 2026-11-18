import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ApiError } from '../common/api-error.js';
import {
  MATERIALS_ACCESS,
  type MaterialsAccess,
  type MaterialsRequest,
} from './materials-access.js';
import { MaterialsService } from './materials.service.js';

@Injectable()
export class MaterialsGuard implements CanActivate {
  constructor(@Inject(MATERIALS_ACCESS) private readonly access: MaterialsAccess) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<MaterialsRequest>();
    request.materialActor = await this.access.authenticate(request);
    return true;
  }
}

@Injectable()
export class MaterialUploadGuard implements CanActivate {
  constructor(private readonly materials: MaterialsService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<MaterialsRequest>();
    const courseId = request.params.courseId;
    const materialId = request.params.materialId;
    const id = courseId ?? materialId;
    if (typeof id !== 'string' || !isUUID(id)) {
      throw new ApiError(400, 'validation_failed', 'The resource id must be a UUID.');
    }
    if (courseId)
      request.materialUploadScope = await this.materials.assertCourseUploadAccess(
        id,
        request.materialActor,
      );
    else await this.materials.assertVersionUploadAccess(id, request.materialActor);
    return true;
  }
}
