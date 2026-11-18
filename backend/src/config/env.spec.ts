import { describe, expect, it } from '@jest/globals';
import { validateEnv } from './env.js';

const databaseUrl = 'postgresql://example:example@localhost:5432/lms';

describe('validateEnv', () => {
  it('names DATABASE_URL when it is missing', () => {
    expect(() => validateEnv({})).toThrow('DATABASE_URL');
  });

  it('defaults the port to 3000 and converts a configured port to a number', () => {
    expect(validateEnv({ DATABASE_URL: databaseUrl }).PORT).toBe(3000);
    expect(validateEnv({ DATABASE_URL: databaseUrl, PORT: '3100' }).PORT).toBe(3100);
  });

  it('rejects an invalid port or environment name', () => {
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, PORT: 'invalid' })).toThrow('PORT');
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, NODE_ENV: 'unknown' })).toThrow(
      'NODE_ENV',
    );
  });
});
