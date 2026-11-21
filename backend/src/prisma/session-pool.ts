import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';

interface ClosableStore {
  close(): void | Promise<void>;
}

/**
 * The pg pool of the session store. Only the `prisma` module opens database connections
 * (Architecture 3.3); `express-session` reads and writes table `session` through this pool.
 */
@Injectable()
export class SessionPool extends pg.Pool implements OnModuleDestroy {
  private store?: ClosableStore;

  constructor(config: ConfigService) {
    super({ connectionString: config.getOrThrow<string>('DATABASE_URL'), max: 5 });
  }

  /** The session store that uses this pool; closed before the pool on shutdown. */
  attachStore(store: ClosableStore): void {
    this.store = store;
  }

  async onModuleDestroy(): Promise<void> {
    await this.store?.close();
    await this.end();
  }
}
