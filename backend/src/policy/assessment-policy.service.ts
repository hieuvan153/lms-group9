/*
 * Lead lecturer of a subject group (feature 006, plan.md D2 and research.md R6)
 * ----------------------------------------------------------------------------
 * The lead lecturer is `departments.leader_id` of the department that owns the course of the
 * class, and holds the LECTURER role. The database repeats the check for a decision
 * (`assessment_approvals_leader`); reading an exam and listing requests need it here.
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PolicyUser } from './class-policy.service.js';

@Injectable()
export class AssessmentPolicy {
  constructor(private readonly prisma: PrismaService) {}

  async isLeadLecturerOfClass(user: PolicyUser, classId: string): Promise<boolean> {
    if (!user.roles.includes('LECTURER')) return false;
    const row = await this.prisma.classes.findFirst({
      where: { id: classId, courses: { departments: { leader_id: user.id } } },
      select: { id: true },
    });
    return row !== null;
  }

  async ledDepartmentIds(user: PolicyUser): Promise<string[]> {
    if (!user.roles.includes('LECTURER')) return [];
    const rows = await this.prisma.departments.findMany({
      where: { leader_id: user.id },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }
}
