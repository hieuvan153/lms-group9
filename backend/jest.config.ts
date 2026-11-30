import { createDefaultEsmPreset, type JestConfigWithTsJest } from 'ts-jest';

export const jestConfig: JestConfigWithTsJest = {
  ...createDefaultEsmPreset(),
  rootDir: '.',
  testEnvironment: 'node',
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
};

export default {
  ...jestConfig,
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  collectCoverage: true,
  collectCoverageFrom: [
    'src/**/*.service.ts',
    'src/policy/**/*.ts',
    'src/prisma/db-error.ts',
    'src/assessments/answer-key.ts',
  ],
  coverageThreshold: { global: { statements: 80 } },
};
