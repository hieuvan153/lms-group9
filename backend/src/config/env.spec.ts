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

  it('defaults the roster upload limit to 5 MiB and rejects non-positive limits', () => {
    expect(validateEnv({ DATABASE_URL: databaseUrl })).toMatchObject({
      ROSTER_MAX_BYTES: 5_242_880,
    });
    expect(validateEnv({ DATABASE_URL: databaseUrl, ROSTER_MAX_BYTES: '1024' })).toMatchObject({
      ROSTER_MAX_BYTES: 1024,
    });
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, ROSTER_MAX_BYTES: '0' })).toThrow(
      'ROSTER_MAX_BYTES',
    );
  });

  it('validates material settings without requiring a feature-002 session secret', () => {
    const base = { DATABASE_URL: databaseUrl };
    expect(validateEnv(base).MATERIAL_MAX_BYTES).toBe(52_428_800);
    expect(
      validateEnv({ ...base, MATERIAL_MAX_BYTES: '1024', MATERIAL_ALLOWED_EXTENSIONS: 'pdf,zip' })
        .MATERIAL_ALLOWED_EXTENSIONS,
    ).toBe('pdf,zip');
    expect(() => validateEnv({ ...base, MATERIAL_MAX_BYTES: 0 })).toThrow('MATERIAL_MAX_BYTES');
    expect(() => validateEnv({ ...base, MATERIAL_ALLOWED_EXTENSIONS: 'pdf,../exe' })).toThrow(
      'MATERIAL_ALLOWED_EXTENSIONS',
    );
  });
});
