import { SetMetadata } from '@nestjs/common';
import type { RoleType } from './current-user.js';

export const IS_PUBLIC = 'auth:isPublic';
export const ROLES = 'auth:roles';
export const ALLOWED_DURING_PASSWORD_CHANGE = 'auth:allowedDuringPasswordChange';

/** The route needs no session (health, sign-in, sign-out). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Only a user who holds one of these roles may call the route; others get 403 `not_allowed`. */
export const Roles = (...roles: RoleType[]) => SetMetadata(ROLES, roles);

/** The route stays open while the user must still change a temporary password. */
export const AllowedDuringPasswordChange = () => SetMetadata(ALLOWED_DURING_PASSWORD_CHANGE, true);

export { CurrentUser } from './current-user.js';
