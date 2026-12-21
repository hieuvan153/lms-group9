import { Injectable } from '@nestjs/common';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ClassPolicy, type PolicyUser } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PostAnnouncementDto } from './dto/post-announcement.dto.js';
import { announcementInclude, toAnnouncement } from './notification-views.js';
import { activeClassRecipients } from './notifications.service.js';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: ClassPolicy,
    private readonly clock: DbClock,
  ) {}

  async listForClass(classId: string, user: PolicyUser, { page, limit }: PageQueryDto) {
    if (!(await this.policy.classRoleOf(user, classId))) throw notAllowed();
    const where = { class_id: classId, published_at: { not: null } };
    const [rows, total] = await Promise.all([
      this.prisma.announcements.findMany({
        where,
        include: announcementInclude,
        orderBy: [{ published_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.announcements.count({ where }),
    ]);
    return { items: rows.map(toAnnouncement), total, page, limit };
  }

  async post(classId: string, input: PostAnnouncementDto, actor: PolicyUser) {
    return this.prisma.transaction(async (tx) => {
      await this.checkWriteAccess(tx, classId, actor);
      const row = await tx.announcements.create({
        data: {
          class_id: classId,
          author_id: actor.id,
          title: input.title,
          body: input.body,
          published_at: await this.clock.now(tx),
        },
        include: announcementInclude,
      });
      const recipients = await activeClassRecipients(tx, classId);
      if (recipients.length) {
        await tx.notifications.createMany({
          data: recipients.map((recipient_id) => ({ recipient_id, announcement_id: row.id })),
        });
      }
      return toAnnouncement(row);
    });
  }

  private async checkWriteAccess(tx: Prisma.TransactionClient, classId: string, actor: PolicyUser) {
    const [row] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status FROM classes WHERE id = ${classId}::uuid FOR SHARE
    `;
    const role = await this.policy.classRoleOf(actor, classId, tx);
    if (!row || (role !== 'responsible' && role !== 'supporting')) throw notAllowed();
    if (row.status === 'closed')
      throw ruleRefused('class_closed', 'The class is closed. It is read-only.');
  }
}
