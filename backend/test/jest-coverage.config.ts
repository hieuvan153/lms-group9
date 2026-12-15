import { jestConfig } from '../jest.config.ts';
export default {
  ...jestConfig,
  rootDir: '..',
  testMatch: ['<rootDir>/src/**/*.spec.ts', '<rootDir>/test/**/*.api-spec.ts'],
  collectCoverage: true,
  collectCoverageFrom: [
    'src/materials/**/*.ts',
    '!src/materials/**/*.spec.ts',
    'src/admin/audit-log.service.ts',
    'src/admin/backup.service.ts',
  ],
  coverageThreshold: {
    './src/materials/materials.service.ts': { statements: 80 },
    './src/materials/local-volume-storage.ts': { statements: 80 },
    './src/admin/audit-log.service.ts': { statements: 80 },
    './src/admin/backup.service.ts': { statements: 80 },
  },
};
