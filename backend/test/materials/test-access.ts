import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { ApiError } from '../../src/common/api-error.js';
import type { material_publications } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { DbClock } from '../../src/prisma/db-clock.js';
import type {
  MaterialActor,
  MaterialRole,
  MaterialsAccess,
  ClassRole,
} from '../../src/materials/materials-access.js';
import { fixtureSessionSecret } from './helpers.js';

// Exercises the agreed feature-002 contract against real database fixtures; never registered in AppModule.
@Injectable()
export class TestMaterialsAccess implements MaterialsAccess {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
  ) {}
  async authenticate(request: Request): Promise<MaterialActor> {
    let cookie = '';
    try {
      cookie = decodeURIComponent(
        /(?:^|;\s*)lms\.sid=([^;]+)/.exec(request.headers.cookie ?? '')?.[1] ?? '',
      );
    } catch {
      /* An invalid fixture cookie has no identity. */
    }
    const match = /^s:([a-f0-9-]+)\.([A-Za-z0-9+/]+)$/.exec(cookie);
    const signature = match
      ? createHmac('sha256', fixtureSessionSecret)
          .update(match[1])
          .digest('base64')
          .replace(/=+$/, '')
      : '';
    const valid =
      match &&
      signature.length === match[2].length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(match[2]));
    const session = valid
      ? await this.prisma.session.findUnique({ where: { sid: match[1] } })
      : null;
    const fields = session?.sess as { userId?: string; csrfToken?: string } | undefined;
    const user =
      session && session.expire > new Date() && fields?.userId
        ? await this.prisma.users.findUnique({ where: { id: fields.userId } })
        : null;
    if (!user || user.status !== 'active')
      throw new ApiError(401, 'unauthenticated', 'Sign in to continue.');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      (!fields?.csrfToken || request.get('X-CSRF-Token') !== fields.csrfToken)
    )
      throw new ApiError(403, 'csrf_token_invalid', 'The request could not be verified.');
    if (user.must_change_password)
      throw new ApiError(
        403,
        'password_change_required',
        'Change your temporary password before continuing.',
      );
    const grants = await this.prisma.user_roles.findMany({
      where: { user_id: user.id, revoked_at: null },
      select: { role_code: true },
    });
    return {
      id: user.id,
      roles: grants.map((grant) => grant.role_code as MaterialRole),
      ip: request.ip,
    };
  }
  async classRoleOf(actor: MaterialActor, classId: string): Promise<ClassRole> {
    if (actor.roles.includes('LECTURER')) {
      const assignment = await this.prisma.teaching_assignments.findFirst({
        where: { lecturer_id: actor.id, class_id: classId, valid_to: null },
      });
      if (assignment) return assignment.teaching_role;
    }
    if (
      actor.roles.includes('STUDENT') &&
      (await this.prisma.enrollments.findFirst({
        where: { student_id: actor.id, class_id: classId, status: 'active' },
      }))
    )
      return 'student';
    return null;
  }
  async isTeachingCourse(userId: string, courseId: string) {
    return !!(await this.prisma.teaching_assignments.findFirst({
      where: { lecturer_id: userId, valid_to: null, classes: { course_id: courseId } },
    }));
  }
  async canViewMaterial(actor: MaterialActor, publication: material_publications) {
    const role = await this.classRoleOf(actor, publication.class_id);
    if (role === 'responsible' || role === 'supporting') return true;
    if (role !== 'student' || publication.status !== 'published') return false;
    const now = await this.clock.now();
    return (
      (!publication.release_at || publication.release_at <= now) &&
      (!publication.available_until || now < publication.available_until)
    );
  }
}
