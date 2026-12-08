/*
 * Access rules for feature authors
 * --------------------------------
 * 1. Every access decision calls an operation of ClassPolicy that takes the `user`
 *    (CurrentUser), so that a revoked role takes effect on the next request.
 *    `isTeaching` and `hasActiveEnrollment` take a user id and ignore roles: use them only
 *    for data rules such as the exclusivity check of the roster import.
 * 2. A caller who is not allowed gets `notAllowed()` (403) whether or not the resource
 *    exists, so that an id cannot be probed.
 * 3. Answer 404 only to a caller who would be allowed to see the resource.
 */
import { Injectable } from '@nestjs/common';
import type { Prisma, publication_status, teaching_role } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * The client of a read: the root client by default, the transaction client inside a
 * transaction, so that the read does not borrow a second connection from the pool.
 */
export type PolicyClient = Pick<Prisma.TransactionClient, 'teaching_assignments' | 'enrollments'>;

export interface PolicyUser {
  id: string;
  roles: readonly string[];
}

export type ClassRole = teaching_role | 'student';

export interface PublicationWindow {
  class_id: string;
  status: publication_status;
  release_at: Date | null;
  available_until: Date | null;
}

/** The shared class checks of plan.md D7 (Class Diagram 4a, `ClassPolicy`). */
@Injectable()
export class ClassPolicy {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
  ) {}

  async isTeaching(userId: string, classId: string): Promise<boolean> {
    const row = await this.prisma.teaching_assignments.findFirst({
      where: { lecturer_id: userId, class_id: classId, valid_to: null },
      select: { id: true },
    });
    return row !== null;
  }

  async hasActiveEnrollment(
    userId: string,
    classId: string,
    client: PolicyClient = this.prisma,
  ): Promise<boolean> {
    const row = await client.enrollments.findFirst({
      where: { student_id: userId, class_id: classId, status: 'active' },
      select: { id: true },
    });
    return row !== null;
  }

  async classRoleOf(
    user: PolicyUser,
    classId: string,
    client: PolicyClient = this.prisma,
  ): Promise<ClassRole | null> {
    if (user.roles.includes('LECTURER')) {
      const assignment = await client.teaching_assignments.findFirst({
        where: { lecturer_id: user.id, class_id: classId, valid_to: null },
        select: { teaching_role: true },
      });
      if (assignment) return assignment.teaching_role;
    }
    if (
      user.roles.includes('STUDENT') &&
      (await this.hasActiveEnrollment(user.id, classId, client))
    ) {
      return 'student';
    }
    return null;
  }

  async isResponsibleLecturer(
    user: PolicyUser,
    classId: string,
    client: PolicyClient = this.prisma,
  ): Promise<boolean> {
    return (await this.classRoleOf(user, classId, client)) === 'responsible';
  }

  async canManageRoster(user: PolicyUser, classId: string): Promise<boolean> {
    if (user.roles.includes('ADMIN')) return true;
    if (!user.roles.includes('LECTURER')) return false;
    const row = await this.prisma.teaching_assignments.findFirst({
      where: {
        lecturer_id: user.id,
        class_id: classId,
        valid_to: null,
        teaching_role: 'responsible',
        can_manage_roster: true,
      },
      select: { id: true },
    });
    return row !== null;
  }

  async isTeachingCourse(user: PolicyUser, courseId: string): Promise<boolean> {
    if (!user.roles.includes('LECTURER')) return false;
    const row = await this.prisma.teaching_assignments.findFirst({
      where: { lecturer_id: user.id, valid_to: null, classes: { course_id: courseId } },
      select: { id: true },
    });
    return row !== null;
  }

  /** Lecturers of the class see every state; a student only a released, published entry. */
  async canViewMaterial(user: PolicyUser, publication: PublicationWindow): Promise<boolean> {
    const role = await this.classRoleOf(user, publication.class_id);
    if (role === 'responsible' || role === 'supporting') return true;
    if (role !== 'student' || publication.status !== 'published') return false;
    const now = (await this.clock.now()).getTime();
    return (
      (publication.release_at === null || publication.release_at.getTime() <= now) &&
      (publication.available_until === null || now < publication.available_until.getTime())
    );
  }
}
