import { Inject, Injectable, Logger, StreamableFile } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { MATERIALS_ACCESS, type MaterialActor, type MaterialsAccess } from './materials-access.js';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import {
  Prisma,
  type material_versions,
  type material_publications,
} from '../generated/prisma/client.js';
import { ruleIdOf } from '../prisma/db-error.js';
import {
  activeClassRecipients,
  NotificationsService,
} from '../notifications/notifications.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FILE_STORAGE, type FileStorage } from './file-storage.js';
import { extensionOf, isInline, mimeTypeOf, storageKey } from './file-types.js';
import {
  materialInclude,
  materialView,
  publicationInclude,
  publicationView,
  releasedView,
  versionInclude,
  versionView,
  historyView,
  visibility,
  type PublicationRow,
} from './publication-view.js';
import {
  CreateMaterialDto,
  ListMaterialsDto,
  PlaceMaterialDto,
  PublishMaterialDto,
  SwitchVersionDto,
  UpdatePublicationDto,
  UploadVersionDto,
} from './dto/materials.dto.js';

const invalid = (message: string) => new ApiError(400, 'validation_failed', message);
const json = (value: object) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
function publishedValues(dto: PublishMaterialDto, actorId: string, now: Date) {
  return {
    material_version_id: dto.materialVersionId,
    unit_type: dto.unitType,
    unit_no: dto.unitNo,
    sort_order: dto.sortOrder,
    release_at: dto.releaseAt ? new Date(dto.releaseAt) : null,
    available_until: dto.availableUntil ? new Date(dto.availableUntil) : null,
    allow_download: dto.allowDownload,
    status: 'published' as const,
    published_by: actorId,
    published_at: now,
    updated_at: now,
  };
}

@Injectable()
export class MaterialsService {
  private readonly logger = new Logger(MaterialsService.name);
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MATERIALS_ACCESS) private readonly policy: MaterialsAccess,
    private readonly clock: DbClock,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly notifications: NotificationsService,
  ) {}

  private async courseAccess(
    courseId: string,
    user: MaterialActor,
    category?: string,
  ): Promise<'lecturer' | 'admin'> {
    if (await this.policy.isTeachingCourse(user, courseId)) return 'lecturer';
    if (user.roles.includes('ADMIN') && (category === undefined || category === 'syllabus')) {
      if (!(await this.prisma.courses.findUnique({ where: { id: courseId } }))) throw notFound();
      return 'admin';
    }
    throw notAllowed();
  }
  assertCourseUploadAccess(courseId: string, actor: MaterialActor) {
    return this.courseAccess(courseId, actor);
  }
  async assertVersionUploadAccess(materialId: string, actor: MaterialActor) {
    await this.materialAccess(materialId, actor);
  }
  private async materialAccess(materialId: string, user: MaterialActor) {
    const material = await this.prisma.materials.findUnique({
      where: { id: materialId },
      include: materialInclude,
    });
    if (!material) throw notAllowed();
    await this.courseAccess(material.course_id, user, material.category);
    return material;
  }
  private source(file?: Express.Multer.File, url?: string | null) {
    if (!!file === !!url) throw invalid('Provide exactly one file or web link.');
    if (file && file.size === 0) throw invalid('The file must not be empty.');
  }
  private async sourceData(materialId: string, file?: Express.Multer.File, url?: string | null) {
    if (!file) return { external_url: url! };
    const extension = extensionOf(file.originalname);
    const saved = await this.storage.save(storageKey(materialId, extension), file.path);
    return {
      storage_key: saved.key,
      file_name: file.originalname,
      size_bytes: saved.sizeBytes,
      mime_type: mimeTypeOf(extension),
    };
  }
  private async discardSource(source: { storage_key?: string }) {
    if (!source.storage_key) return;
    try {
      await this.storage.delete(source.storage_key);
    } catch {
      this.logger.error(`Could not remove uncommitted material file ${source.storage_key}.`);
    }
  }
  async createMaterial(
    courseId: string,
    dto: CreateMaterialDto,
    file: Express.Multer.File | undefined,
    actor: MaterialActor,
  ) {
    await this.courseAccess(courseId, actor, dto.category);
    this.source(file, dto.externalUrl);
    const id = randomUUID();
    const source = await this.sourceData(id, file, dto.externalUrl);
    try {
      const row = await this.prisma.transaction(async (tx) => {
        await tx.materials.create({
          data: {
            id,
            course_id: courseId,
            title: dto.title,
            category: dto.category,
            description: dto.description,
            created_by: actor.id,
          },
        });
        await tx.material_versions.create({
          data: { material_id: id, version_no: 1, created_by: actor.id, ...source },
        });
        return tx.materials.findUniqueOrThrow({ where: { id }, include: materialInclude });
      });
      return materialView(row, true);
    } catch (error) {
      await this.discardSource(source);
      throw error;
    }
  }
  async addVersion(
    materialId: string,
    dto: UploadVersionDto,
    file: Express.Multer.File | undefined,
    actor: MaterialActor,
  ) {
    await this.materialAccess(materialId, actor);
    this.source(file, dto.externalUrl);
    const source = await this.sourceData(materialId, file, dto.externalUrl);
    try {
      return await this.prisma.transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM materials WHERE id = ${materialId}::uuid FOR UPDATE`;
        const newest = await tx.material_versions.findFirst({
          where: { material_id: materialId },
          orderBy: { version_no: 'desc' },
        });
        return versionView(
          await tx.material_versions.create({
            data: {
              material_id: materialId,
              version_no: (newest?.version_no ?? 0) + 1,
              created_by: actor.id,
              change_note: dto.changeNote,
              ...source,
            },
            include: versionInclude,
          }),
        );
      });
    } catch (error) {
      await this.discardSource(source);
      throw error;
    }
  }
  async listForCourse(courseId: string, user: MaterialActor, query: ListMaterialsDto) {
    const access = await this.courseAccess(courseId, user);
    const where: Prisma.materialsWhereInput = {
      course_id: courseId,
      ...(access === 'admin'
        ? { category: 'syllabus' }
        : query.category
          ? { category: query.category }
          : {}),
      ...(query.search ? { title: { contains: query.search, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.materials.findMany({
        where,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: materialInclude,
      }),
      this.prisma.materials.count({ where }),
    ]);
    return { items: rows.map((m) => materialView(m)), total, page: query.page, limit: query.limit };
  }
  async getMaterial(materialId: string, user: MaterialActor) {
    return materialView(await this.materialAccess(materialId, user), true);
  }
  async openVersionFile(versionId: string, user: MaterialActor, download: boolean) {
    const version = await this.prisma.material_versions.findUnique({ where: { id: versionId } });
    if (!version) throw notAllowed();
    await this.materialAccess(version.material_id, user);
    return this.stream(version, download);
  }
  private async stream(version: material_versions, download: boolean) {
    if (!version.storage_key) throw notFound();
    const name = version.file_name!;
    const disposition = !download && isInline(extensionOf(name)) ? 'inline' : 'attachment';
    const fallback = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
    const encoded = encodeURIComponent(name).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    let stream: ReturnType<FileStorage['read']>;
    try {
      stream = this.storage.read(version.storage_key);
      await once(stream, 'open');
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') throw notFound();
      throw error;
    }
    return new StreamableFile(stream, {
      type: version.mime_type!,
      length: version.size_bytes!,
      disposition: `${disposition}; filename="${fallback}"; filename*=UTF-8''${encoded}`,
    });
  }
  private async lecturer(classId: string, user: MaterialActor, responsible = false) {
    const role = await this.policy.classRoleOf(user, classId);
    if (role !== 'responsible' && (responsible || role !== 'supporting')) throw notAllowed();
    return role;
  }
  private async classForWrite(
    tx: Prisma.TransactionClient,
    classId: string,
    publicationAction = false,
  ) {
    await tx.$queryRaw`SELECT id FROM classes WHERE id = ${classId}::uuid FOR SHARE`;
    const cls = await tx.classes.findUniqueOrThrow({ where: { id: classId } });
    if (cls.status === 'closed')
      throw ruleRefused(
        publicationAction ? 'material_publications_class_closed' : 'class_closed',
        'The class is closed. Nothing can be changed.',
      );
  }
  private assertDownload(version: material_versions, allowDownload: boolean) {
    if (!allowDownload && (!version.storage_key || !isInline(extensionOf(version.file_name ?? ''))))
      throw ruleRefused(
        'download_required',
        'Download can be disabled only for PDF files and images.',
      );
  }
  private async audit(
    tx: Prisma.TransactionClient,
    id: string,
    actor: MaterialActor,
    action: string,
    oldData: object | null,
    newData: object,
    reason?: string,
  ) {
    await tx.audit_logs.create({
      data: {
        entity_type: 'material_publication',
        entity_id: id,
        actor_id: actor.id,
        action,
        ...(oldData ? { old_data: json(oldData) } : {}),
        new_data: json(newData),
        reason,
        ip_address: actor.ip,
      },
    });
  }
  async place(classId: string, dto: PlaceMaterialDto, actor: MaterialActor) {
    await this.lecturer(classId, actor);
    const row = await this.prisma.transaction(async (tx) => {
      await this.classForWrite(tx, classId);
      await tx.$queryRaw`SELECT id FROM materials WHERE id = ${dto.materialId}::uuid FOR UPDATE`;
      const version = await tx.material_versions.findFirst({
        where: { material_id: dto.materialId },
        orderBy: { version_no: 'desc' },
      });
      if (!version) throw invalid('The material does not exist.');
      const row = await tx.material_publications.create({
        data: {
          class_id: classId,
          material_id: dto.materialId,
          material_version_id: version.id,
          unit_type: dto.unitType,
          unit_no: dto.unitNo,
          sort_order: dto.sortOrder,
        },
        include: publicationInclude,
      });
      await tx.material_publication_versions.create({
        data: {
          publication_id: row.id,
          material_version_id: version.id,
          changed_by: actor.id,
          note: 'Placed',
        },
      });
      return row;
    });
    return publicationView(row, await this.clock.now());
  }
  async publish(classId: string, dto: PublishMaterialDto, actor: MaterialActor) {
    await this.lecturer(classId, actor, true);
    const now = await this.clock.now();
    try {
      return await this.prisma.transaction((tx) =>
        this.publishInTransaction(tx, classId, dto, actor, now),
      );
    } catch (error) {
      if (ruleIdOf(error) === 'uq_material_publications_class_material') {
        throw ruleRefused('already_published', 'This material is already published.');
      }
      throw error;
    }
  }
  private async existingPublication(
    tx: Prisma.TransactionClient,
    classId: string,
    materialId: string,
  ) {
    const initial = await tx.material_publications.findUnique({
      where: { class_id_material_id: { class_id: classId, material_id: materialId } },
    });
    if (!initial) return null;
    await tx.$queryRaw`SELECT id FROM material_publications WHERE id = ${initial.id}::uuid FOR UPDATE`;
    const row = await tx.material_publications.findUniqueOrThrow({ where: { id: initial.id } });
    if (row.status === 'published')
      throw ruleRefused('already_published', 'This material is already published.');
    return row;
  }
  private async recordPublished(
    tx: Prisma.TransactionClient,
    row: PublicationRow,
    previous: material_publications | null,
    actor: MaterialActor,
  ) {
    if (!previous || previous.material_version_id !== row.material_version_id) {
      await tx.material_publication_versions.create({
        data: {
          publication_id: row.id,
          material_version_id: row.material_version_id,
          changed_by: actor.id,
          note: 'Published',
        },
      });
    }
    await this.audit(
      tx,
      row.id,
      actor,
      'publication.publish',
      previous ? { status: previous.status } : null,
      {
        status: row.status,
        material_version_id: row.material_version_id,
        release_at: row.release_at,
        available_until: row.available_until,
        allow_download: row.allow_download,
      },
    );
  }
  private async publishInTransaction(
    tx: Prisma.TransactionClient,
    classId: string,
    dto: PublishMaterialDto,
    actor: MaterialActor,
    now: Date,
  ) {
    await this.classForWrite(tx, classId, true);
    await tx.$queryRaw`SELECT id FROM materials WHERE id = ${dto.materialId}::uuid FOR UPDATE`;
    const [material, version] = await Promise.all([
      tx.materials.findUnique({ where: { id: dto.materialId } }),
      tx.material_versions.findUnique({ where: { id: dto.materialVersionId } }),
    ]);
    if (!material || !version) throw invalid('The material or version does not exist.');
    this.assertDownload(version, dto.allowDownload);
    const existing = await this.existingPublication(tx, classId, material.id);
    const values = publishedValues(dto, actor.id, now);
    const row = existing
      ? await tx.material_publications.update({
          where: { id: existing.id },
          data: values,
          include: publicationInclude,
        })
      : await tx.material_publications.create({
          data: { class_id: classId, material_id: material.id, ...values },
          include: publicationInclude,
        });
    await this.recordPublished(tx, row, existing, actor);
    if (!existing || existing.status === 'draft') {
      await this.notifyStudents(tx, row, actor, now, 'published');
    }
    return { created: !existing, publication: publicationView(row, now) };
  }

  private async notifyStudents(
    tx: Prisma.TransactionClient,
    row: PublicationRow,
    actor: MaterialActor,
    now: Date,
    change: 'published' | 'version_switched',
  ) {
    if (visibility(row, now) !== 'shown') return;
    await this.notifications.notify(
      tx,
      {
        eventType: 'material_update',
        entityType: 'material_publication',
        entityId: row.id,
        actorId: actor.id,
        payload: { change, title: row.material_versions.materials.title, classId: row.class_id },
      },
      await activeClassRecipients(tx, row.class_id),
    );
  }
  private async writePublication(
    id: string,
    actor: MaterialActor,
    responsible: boolean,
    action: (
      tx: Prisma.TransactionClient,
      row: PublicationRow,
      now: Date,
    ) => Promise<PublicationRow>,
    showing = false,
  ) {
    const initial = await this.prisma.material_publications.findUnique({ where: { id } });
    if (!initial) throw notAllowed();
    await this.lecturer(initial.class_id, actor, responsible);
    const now = await this.clock.now();
    const row = await this.prisma.transaction(async (tx) => {
      await this.classForWrite(tx, initial.class_id, showing);
      await tx.$queryRaw`SELECT id FROM material_publications WHERE id = ${id}::uuid FOR UPDATE`;
      return action(
        tx,
        await tx.material_publications.findUniqueOrThrow({
          where: { id },
          include: publicationInclude,
        }),
        now,
      );
    });
    return publicationView(row, now);
  }
  async updatePublication(id: string, dto: UpdatePublicationDto, actor: MaterialActor) {
    const conditions =
      dto.releaseAt !== undefined ||
      dto.availableUntil !== undefined ||
      dto.allowDownload !== undefined;
    return this.writePublication(id, actor, conditions, async (tx, row, now) => {
      this.assertDownload(row.material_versions, dto.allowDownload ?? row.allow_download);
      const values: Prisma.material_publicationsUncheckedUpdateInput = { updated_at: now };
      if (dto.unitType !== undefined) values.unit_type = dto.unitType;
      if (dto.unitNo !== undefined) values.unit_no = dto.unitNo;
      if (dto.sortOrder !== undefined) values.sort_order = dto.sortOrder;
      if (dto.releaseAt !== undefined)
        values.release_at = dto.releaseAt === null ? null : new Date(dto.releaseAt);
      if (dto.availableUntil !== undefined)
        values.available_until = dto.availableUntil === null ? null : new Date(dto.availableUntil);
      if (dto.allowDownload !== undefined) values.allow_download = dto.allowDownload;
      const updated = await tx.material_publications.update({
        where: { id },
        data: values,
        include: publicationInclude,
      });
      if (conditions)
        await this.audit(
          tx,
          id,
          actor,
          'publication.update',
          {
            release_at: row.release_at,
            available_until: row.available_until,
            allow_download: row.allow_download,
          },
          {
            release_at: updated.release_at,
            available_until: updated.available_until,
            allow_download: updated.allow_download,
          },
        );
      return updated;
    });
  }
  async switchVersion(id: string, dto: SwitchVersionDto, actor: MaterialActor) {
    return this.writePublication(id, actor, true, async (tx, row, now) => {
      if (row.status !== 'published')
        throw ruleRefused('publication_not_published', 'The material is not published.');
      if (row.material_version_id === dto.materialVersionId)
        throw ruleRefused('version_unchanged', 'This version is already published.');
      const version = await tx.material_versions.findUnique({
        where: { id: dto.materialVersionId },
      });
      if (!version) throw invalid('The version does not exist.');
      this.assertDownload(version, row.allow_download);
      const updated = await tx.material_publications.update({
        where: { id },
        data: { material_version_id: dto.materialVersionId, updated_at: now },
        include: publicationInclude,
      });
      await tx.material_publication_versions.create({
        data: {
          publication_id: id,
          material_version_id: version.id,
          changed_by: actor.id,
          note: dto.note,
        },
      });
      await this.audit(
        tx,
        id,
        actor,
        'publication.switch_version',
        { material_version_id: row.material_version_id },
        { material_version_id: version.id },
        dto.note,
      );
      await this.notifyStudents(tx, updated, actor, now, 'version_switched');
      return updated;
    });
  }
  async setHidden(id: string, actor: MaterialActor, hidden: boolean) {
    return this.writePublication(
      id,
      actor,
      true,
      async (tx, row, now) => {
        const expected = hidden ? 'published' : 'hidden';
        if (row.status !== expected)
          throw ruleRefused(
            hidden ? 'publication_not_published' : 'publication_not_hidden',
            `The material is not ${expected}.`,
          );
        const status = hidden ? 'hidden' : 'published';
        const updated = await tx.material_publications.update({
          where: { id },
          data: { status, updated_at: now },
          include: publicationInclude,
        });
        await this.audit(
          tx,
          id,
          actor,
          hidden ? 'publication.hide' : 'publication.show',
          { status: row.status },
          { status },
        );
        return updated;
      },
      !hidden,
    );
  }
  async listForClass(classId: string, user: MaterialActor) {
    const role = await this.policy.classRoleOf(user, classId);
    if (!role) throw notAllowed();
    const now = await this.clock.now();
    const where: Prisma.material_publicationsWhereInput = { class_id: classId };
    if (role === 'student')
      Object.assign(where, {
        status: 'published',
        AND: [
          { OR: [{ release_at: null }, { release_at: { lte: now } }] },
          { OR: [{ available_until: null }, { available_until: { gt: now } }] },
        ],
      });
    const rows = await this.prisma.material_publications.findMany({
      where,
      include: publicationInclude,
      orderBy: [
        { unit_type: 'asc' },
        { unit_no: 'asc' },
        { sort_order: 'asc' },
        { material_versions: { materials: { title: 'asc' } } },
      ],
    });
    return rows.map((row) => (role === 'student' ? releasedView(row) : publicationView(row, now)));
  }
  private async viewable(id: string, user: MaterialActor) {
    const row = await this.prisma.material_publications.findUnique({
      where: { id },
      include: publicationInclude,
    });
    if (!row || !(await this.policy.canViewMaterial(user, row))) throw notAllowed();
    return row;
  }
  async getPublication(id: string, user: MaterialActor) {
    const row = await this.viewable(id, user);
    return (await this.policy.classRoleOf(user, row.class_id)) === 'student'
      ? releasedView(row)
      : publicationView(row, await this.clock.now());
  }
  async openFile(id: string, user: MaterialActor, download: boolean) {
    const row = await this.viewable(id, user);
    if (
      (await this.policy.classRoleOf(user, row.class_id)) === 'student' &&
      !row.allow_download &&
      (download || !isInline(extensionOf(row.material_versions.file_name ?? '')))
    )
      throw notAllowed();
    return this.stream(row.material_versions, download);
  }
  async history(id: string, user: MaterialActor) {
    const row = await this.prisma.material_publications.findUnique({ where: { id } });
    if (!row) throw notAllowed();
    await this.lecturer(row.class_id, user);
    const rows = await this.prisma.material_publication_versions.findMany({
      where: { publication_id: id },
      include: { users: true, material_versions: true },
      orderBy: [{ changed_at: 'desc' }, { id: 'desc' }],
    });
    return rows.map(historyView);
  }
}
