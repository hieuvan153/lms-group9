import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ApiError } from '../common/api-error.js';
import type { material_publications } from '../generated/prisma/client.js';

export type MaterialRole = 'ADMIN' | 'LECTURER' | 'STUDENT';
export interface MaterialActor {
  id: string;
  roles: MaterialRole[];
  ip?: string;
}
export type ClassRole = 'responsible' | 'supporting' | 'student' | null;
export interface MaterialsRequest extends Request {
  materialActor: MaterialActor;
  materialUploadScope?: 'admin' | 'lecturer';
}

// Feature 002 supplies this adapter at composition time. No session/policy implementation lives here.
export const MATERIALS_ACCESS = Symbol('MATERIALS_ACCESS');
export interface MaterialsAccess {
  authenticate(request: Request): Promise<MaterialActor>;
  classRoleOf(actor: MaterialActor, classId: string): Promise<ClassRole>;
  isTeachingCourse(userId: string, courseId: string): Promise<boolean>;
  canViewMaterial(actor: MaterialActor, publication: material_publications): Promise<boolean>;
}
export const MaterialActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<MaterialsRequest>().materialActor,
);

const unavailable = async (): Promise<never> => {
  throw new ApiError(
    503,
    'materials_access_unavailable',
    'Learning materials are not available yet.',
  );
};
export const unavailableMaterialsAccess: MaterialsAccess = {
  authenticate: unavailable,
  classRoleOf: unavailable,
  isTeachingCourse: unavailable,
  canViewMaterial: unavailable,
};
