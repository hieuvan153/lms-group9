import { jestConfig } from '../jest.config.ts';

export default {
  ...jestConfig,
  rootDir: '..',
  // Real PostgreSQL and multi-user Argon2 fixtures can exceed Jest's 5s default on CI.
  // Performance scenarios retain their own explicit limits and elapsed-time assertions.
  testTimeout: 15_000,
  testMatch: ['<rootDir>/test/**/*.api-spec.ts'],
};
