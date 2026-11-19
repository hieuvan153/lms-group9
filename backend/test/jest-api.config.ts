import { jestConfig } from '../jest.config.ts';

export default {
  ...jestConfig,
  rootDir: '..',
  testMatch: ['<rootDir>/test/**/*.api-spec.ts'],
};
