import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createScenario } from '../../test/materials/helpers.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { TestMaterialsAccess } from '../../test/materials/test-access.js';
import type { MaterialActor, MaterialRole as Role } from './materials-access.js';
import { LocalVolumeStorage } from './local-volume-storage.js';
import { MaterialsService } from './materials.service.js';
import {
  CreateMaterialDto,
  ListMaterialsDto,
  PlaceMaterialDto,
  PublishMaterialDto,
} from './dto/materials.dto.js';

describe('MaterialsService transactions and business decisions', () => {
  let prisma: PrismaService;
  let service: MaterialsService;
  let root: string;
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'lms-material-service-'));
    prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
    await prisma.onModuleInit();
    const clock = new DbClock(prisma);
    service = new MaterialsService(
      prisma,
      new TestMaterialsAccess(prisma, clock),
      clock,
      new LocalVolumeStorage(new ConfigService({ FILES_DIR: root })),
    );
  });
  afterAll(async () => {
    await prisma?.onModuleDestroy();
    if (root) await rm(root, { recursive: true, force: true });
  });
  const actor = (
    user: { id: string; email: string; full_name: string },
    role: Role,
  ): MaterialActor => ({
    id: user.id,
    roles: [role],
  });
  async function file(name: string): Promise<Express.Multer.File> {
    const path = join(root, randomUUID());
    await writeFile(path, 'file-content');
    return { path, originalname: name, size: 12 } as Express.Multer.File;
  }
  it('compensates stored files when either creation or a version insert rolls back', async () => {
    const f = await createScenario(prisma);
    const user = actor(f.responsible, 'LECTURER');
    const bad = Object.assign(new CreateMaterialDto(), { title: 'x'.repeat(201) });
    await expect(
      service.createMaterial(f.course.id, bad, await file('valid.pdf'), user),
    ).rejects.toThrow();
    expect(await prisma.materials.count({ where: { course_id: f.course.id } })).toBe(0);
    const created = await service.createMaterial(
      f.course.id,
      Object.assign(new CreateMaterialDto(), { title: 'Valid' }),
      await file('valid.pdf'),
      user,
    );
    const before = (await readdir(join(root, 'materials', created.id))).length;
    await expect(
      service.addVersion(created.id, {}, await file(`${'x'.repeat(256)}.pdf`), user),
    ).rejects.toThrow();
    expect(await readdir(join(root, 'materials', created.id))).toHaveLength(before);
    expect(await prisma.material_versions.count({ where: { material_id: created.id } })).toBe(1);
  });
  it('preserves publication history across draft publication and repeated version changes', async () => {
    const f = await createScenario(prisma);
    const user = actor(f.responsible, 'LECTURER');
    const support = actor(f.supporting, 'LECTURER');
    const m = await service.createMaterial(
      f.course.id,
      Object.assign(new CreateMaterialDto(), {
        title: 'Link',
        externalUrl: 'https://example.org/one',
      }),
      undefined,
      user,
    );
    const p = await service.place(
      f.cls.id,
      Object.assign(new PlaceMaterialDto(), { materialId: m.id, unitType: 'chapter', unitNo: 1 }),
      support,
    );
    const dto = Object.assign(new PublishMaterialDto(), {
      materialId: m.id,
      materialVersionId: m.latestVersion.id,
      unitType: 'chapter',
      unitNo: 1,
    });
    expect((await service.publish(f.cls.id, dto, user)).created).toBe(false);
    expect(
      await prisma.material_publication_versions.count({ where: { publication_id: p.id } }),
    ).toBe(1);
    for (const externalUrl of ['https://example.org/two', 'https://example.org/three']) {
      const version = await service.addVersion(m.id, { externalUrl }, undefined, user);
      await service.switchVersion(p.id, { materialVersionId: version.id }, user);
    }
    expect(await service.history(p.id, user)).toHaveLength(3);
    const read = await service.listForClass(f.cls.id, actor(f.student, 'STUDENT'));
    expect(read[0]).toMatchObject({ externalUrl: 'https://example.org/three' });
    await expect(service.publish(f.cls.id, dto, user)).rejects.toMatchObject({
      code: 'already_published',
    });
    await expect(service.setHidden(p.id, user, false)).rejects.toMatchObject({
      code: 'publication_not_hidden',
    });
    await service.setHidden(p.id, user, true);
    await expect(service.setHidden(p.id, user, true)).rejects.toMatchObject({
      code: 'publication_not_published',
    });
    await expect(
      service.switchVersion(p.id, { materialVersionId: m.latestVersion.id }, user),
    ).rejects.toMatchObject({ code: 'publication_not_published' });
    await service.setHidden(p.id, user, false);
  });
  it('filters by title/category and rejects cross-course/version and download-policy violations', async () => {
    const f = await createScenario(prisma);
    const user = actor(f.responsible, 'LECTURER');
    const m = await service.createMaterial(
      f.course.id,
      Object.assign(new CreateMaterialDto(), {
        title: 'Reading',
        category: 'reading',
        externalUrl: 'https://example.org',
      }),
      undefined,
      user,
    );
    const query = Object.assign(new ListMaterialsDto(), { search: 'READ', category: 'reading' });
    expect((await service.listForCourse(f.course.id, user, query)).total).toBe(1);
    const p = await service.publish(
      f.cls.id,
      Object.assign(new PublishMaterialDto(), {
        materialId: m.id,
        materialVersionId: m.latestVersion.id,
        unitType: 'week',
        unitNo: 1,
      }),
      user,
    );
    await expect(
      service.updatePublication(p.publication.id, { allowDownload: false }, user),
    ).rejects.toMatchObject({ code: 'download_required' });
    await expect(
      service.place(
        f.cls.id,
        Object.assign(new PlaceMaterialDto(), {
          materialId: randomUUID(),
          unitType: 'week',
          unitNo: 1,
        }),
        user,
      ),
    ).rejects.toMatchObject({ code: 'validation_failed' });
    const admin = actor(f.admin, 'ADMIN');
    const other = await service.createMaterial(
      f.otherCourse.id,
      Object.assign(new CreateMaterialDto(), {
        title: 'Syllabus',
        category: 'syllabus',
        externalUrl: 'https://example.org',
      }),
      undefined,
      admin,
    );
    try {
      await service.place(
        f.cls.id,
        Object.assign(new PlaceMaterialDto(), {
          materialId: other.id,
          unitType: 'week',
          unitNo: 1,
        }),
        user,
      );
      throw new Error('Expected refusal');
    } catch (error) {
      expect(ruleIdOf(error)).toBe('material_publications_same_course');
    }
    try {
      await service.switchVersion(
        p.publication.id,
        { materialVersionId: other.latestVersion.id },
        user,
      );
      throw new Error('Expected refusal');
    } catch (error) {
      expect(ruleIdOf(error)).toBe('fk_material_publications_version');
    }
    await expect(service.getPublication(randomUUID(), user)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(service.history(randomUUID(), user)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(service.openVersionFile(randomUUID(), user, false)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await mkdir(join(root, 'tmp'), { recursive: true });
  });
  it('rolls back a publication when deferred history validation fails at commit', async () => {
    const f = await createScenario(prisma);
    const user = actor(f.responsible, 'LECTURER');
    const m = await service.createMaterial(
      f.course.id,
      Object.assign(new CreateMaterialDto(), { title: 'Link', externalUrl: 'https://example.org' }),
      undefined,
      user,
    );
    try {
      await prisma.transaction(async (tx) => {
        await tx.material_publications.create({
          data: {
            class_id: f.cls.id,
            material_id: m.id,
            material_version_id: m.latestVersion.id,
            unit_type: 'week',
            unit_no: 1,
          },
        });
      });
      throw new Error('Expected refusal at COMMIT');
    } catch (error) {
      expect(ruleIdOf(error)).toBe('material_publications_history_in_sync');
    }
    expect(await prisma.material_publications.count({ where: { class_id: f.cls.id } })).toBe(0);
  });
  it('maps a concurrent publication unique violation to the contract error', async () => {
    const f = await createScenario(prisma);
    const user = actor(f.responsible, 'LECTURER');
    const transaction = jest.spyOn(prisma, 'transaction').mockRejectedValueOnce({
      code: '23505',
      constraint: 'uq_material_publications_class_material',
    });
    try {
      await expect(
        service.publish(
          f.cls.id,
          Object.assign(new PublishMaterialDto(), {
            materialId: randomUUID(),
            materialVersionId: randomUUID(),
            unitType: 'week',
            unitNo: 1,
          }),
          user,
        ),
      ).rejects.toMatchObject({ code: 'already_published' });
    } finally {
      transaction.mockRestore();
    }
  });
  it('streams the current published file while preserving version and download access rules', async () => {
    const f = await createScenario(prisma);
    const user = actor(f.responsible, 'LECTURER');
    const learner = actor(f.student, 'STUDENT');
    const material = await service.createMaterial(
      f.course.id,
      Object.assign(new CreateMaterialDto(), { title: 'Handout' }),
      await file('Class handout.pdf'),
      user,
    );
    const detail = await service.getMaterial(material.id, user);
    expect(detail.latestVersion.versionNo).toBe(1);
    const oldVersion = await service.openVersionFile(material.latestVersion.id, user, false);
    expect(oldVersion.getHeaders().disposition).toMatch(/^inline/);
    const chunks: Buffer[] = [];
    for await (const chunk of oldVersion.getStream()) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString()).toBe('file-content');
    const published = await service.publish(
      f.cls.id,
      Object.assign(new PublishMaterialDto(), {
        materialId: material.id,
        materialVersionId: material.latestVersion.id,
        unitType: 'week',
        unitNo: 1,
        allowDownload: false,
      }),
      user,
    );
    const id = published.publication.id;
    expect(await service.getPublication(id, learner)).toMatchObject({
      title: 'Handout',
      kind: 'file',
    });
    await expect(service.openFile(id, learner, true)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    const staffDownload = await service.openFile(id, user, true);
    expect(staffDownload.getHeaders().disposition).toMatch(/^attachment/);
    for await (const chunk of staffDownload.getStream())
      expect(Buffer.from(chunk).length).toBeGreaterThan(0);
    await expect(
      service.openVersionFile(material.latestVersion.id, learner, false),
    ).rejects.toMatchObject({ code: 'not_allowed' });
    await expect(
      service.listForCourse(randomUUID(), actor(f.admin, 'ADMIN'), new ListMaterialsDto()),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});
