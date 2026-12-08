import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

/** The queries of a class that has a transaction open must pass its client (`client`). */
export type DbClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

@Injectable()
export class DbClock {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The database time. Inside a transaction pass its client: the root client would borrow a
   * second connection from the pool while the transaction holds one.
   */
  async now(client: DbClient = this.prisma): Promise<Date> {
    const [row] = await client.$queryRaw<{ now: Date }[]>`SELECT now()`;
    return row.now;
  }
}
