import { Injectable } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ClassPolicy, type PolicyClient, type PolicyUser } from '../policy/class-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { classParticipation, ownProgressRows, toClassProgress } from './progress-queries.js';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: ClassPolicy,
  ) {}

  async getOwnProgress(user: PolicyUser) {
    return toClassProgress(await ownProgressRows(this.prisma, user.id));
  }

  async getClassParticipation(classId: string, actor: PolicyUser) {
    return this.prisma.$transaction(
      async (tx) => {
        await this.requireLecturer(tx, classId, actor);
        return classParticipation(tx, classId);
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async listNotSubmitted(assessmentId: string, actor: PolicyUser, { page, limit }: PageQueryDto) {
    return this.prisma.$transaction(
      async (tx) => {
        const assessment = await tx.assessments.findUnique({
          where: { id: assessmentId, status: 'published' },
          select: { class_id: true },
        });
        if (!assessment) throw notAllowed();
        await this.requireLecturer(tx, assessment.class_id, actor);
        const where: Prisma.enrollmentsWhereInput = {
          class_id: assessment.class_id,
          status: 'active',
          attempts: {
            none: { assessment_id: assessmentId, status: { in: ['submitted', 'auto_submitted'] } },
          },
        };
        const rows = await tx.enrollments.findMany({
          where,
          select: {
            id: true,
            student_profiles: {
              select: { student_code: true, users: { select: { full_name: true } } },
            },
            attempts: {
              where: { assessment_id: assessmentId, status: 'in_progress' },
              select: { id: true },
              take: 1,
            },
          },
          orderBy: [{ student_profiles: { student_code: 'asc' } }, { id: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
        });
        const total = await tx.enrollments.count({ where });
        return {
          items: rows.map((row) => ({
            enrollmentId: row.id,
            studentCode: row.student_profiles.student_code,
            fullName: row.student_profiles.users.full_name,
            state: row.attempts.length ? 'in_progress' : 'not_started',
          })),
          total,
          page,
          limit,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  private async requireLecturer(db: PolicyClient, classId: string, actor: PolicyUser) {
    const role = await this.policy.classRoleOf(actor, classId, db);
    if (role !== 'responsible' && role !== 'supporting') throw notAllowed();
  }
}
