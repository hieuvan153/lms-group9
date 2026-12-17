import { afterAll, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createUser } from '../../test/helpers/factories.js';
import { UsersService } from '../auth/users.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';

const config = new ConfigService({ DATABASE_URL: process.env.DATABASE_URL });
const db = new PrismaService(config);
afterAll(() => db.$disconnect());

it('AC-012-US2-03 rolls back an account status change when its audit insert fails', async () => {
  const admin = await createUser(db, { roles: ['ADMIN'] });
  const target = await createUser(db);
  const failure = new Error('audit row failed');
  const refusing = {
    transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
      return db.transaction((tx) =>
        work(
          new Proxy(tx, {
            get(client, key) {
              if (key === 'audit_logs') return { create: () => Promise.reject(failure) };
              return Reflect.get(client, key, client);
            },
          }),
        ),
      );
    },
  } satisfies Pick<PrismaService, 'transaction'>;
  const users = new UsersService(refusing as PrismaService, config, new DbClock(db));
  await expect(users.setStatus(target.id, 'suspended', { id: admin.id })).rejects.toBe(failure);
  await expect(db.users.findUnique({ where: { id: target.id } })).resolves.toMatchObject({
    status: 'active',
  });
  await expect(db.audit_logs.count({ where: { entity_id: target.id } })).resolves.toBe(0);
});
