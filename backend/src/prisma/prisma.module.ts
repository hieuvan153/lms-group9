import { Global, Module } from '@nestjs/common';
import { DbClock } from './db-clock.js';
import { PrismaService } from './prisma.service.js';
import { SessionPool } from './session-pool.js';

@Global()
@Module({
  providers: [PrismaService, DbClock, SessionPool],
  exports: [PrismaService, DbClock, SessionPool],
})
export class PrismaModule {}
