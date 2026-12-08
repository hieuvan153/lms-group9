import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

/** The queries of a class that has a transaction open must pass its client (`client`). */
export type DbClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

@Injectable()
export class DbClock {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The database time of this statement. Inside a transaction pass its client: the root client
   * would borrow a second connection from the pool while the transaction holds one. The time is
   * that of the statement, not of the start of the transaction (`now()`), so that a check after
   * a wait for a lock sees the time after the wait, as it does without a transaction.
   */
  async now(client: DbClient = this.prisma): Promise<Date> {
    const [row] = await client.$queryRaw<{ now: Date }[]>`SELECT statement_timestamp() AS now`;
    return row.now;
  }
}
