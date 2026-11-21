import type { CurrentUser } from '../auth/current-user.js';
import type { ClassPolicy } from '../policy/class-policy.service.js';

export type MaterialActor = Pick<CurrentUser, 'id' | 'roles' | 'ip'>;

// Materials consumes verified users and the shared policy; session checks remain in feature 002.
export const MATERIALS_ACCESS = Symbol('MATERIALS_ACCESS');
export type MaterialsAccess = Pick<
  ClassPolicy,
  'classRoleOf' | 'isTeachingCourse' | 'canViewMaterial'
>;
