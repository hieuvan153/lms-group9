import type { Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export async function createTestApp(
  overrides?: (builder: TestingModuleBuilder) => void,
  controllers: Type[] = [],
) {
  const builder = Test.createTestingModule({ imports: [AppModule], controllers });
  overrides?.(builder);
  const module = await builder.compile();
  const app = module.createNestApplication();
  configureApp(app);
  try {
    await app.init();
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}
