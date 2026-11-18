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
};
