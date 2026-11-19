import { Global, Module } from '@nestjs/common';
import { DbClock } from './db-clock.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({ providers: [PrismaService, DbClock], exports: [PrismaService, DbClock] })
export class PrismaModule {}
