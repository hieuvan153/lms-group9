import { describe, expect, it } from '@jest/globals';
import { validateEnv } from './env.js';

const required = {
  DATABASE_URL: 'postgresql://example:example@localhost:5432/lms',
  SESSION_SECRET: 'x'.repeat(32),
  UNIVERSITY_EMAIL_DOMAIN: 'lms.test',
};

describe('validateEnv', () => {
  it('names DATABASE_URL when it is missing', () => {
    expect(() => validateEnv({ ...required, DATABASE_URL: undefined })).toThrow('DATABASE_URL');
  });

  it('defaults the port to 3000 and converts a configured port to a number', () => {
    expect(validateEnv(required).PORT).toBe(3000);
    expect(validateEnv({ ...required, PORT: '3100' }).PORT).toBe(3100);
  });

  it('rejects an invalid port or environment name', () => {
    expect(() => validateEnv({ ...required, PORT: 'invalid' })).toThrow('PORT');
    expect(() => validateEnv({ ...required, NODE_ENV: 'unknown' })).toThrow('NODE_ENV');
  });

  it('defaults the roster upload limit to 5 MiB and rejects non-positive limits', () => {
    expect(validateEnv(required)).toMatchObject({ ROSTER_MAX_BYTES: 5_242_880 });
    expect(validateEnv({ ...required, ROSTER_MAX_BYTES: '1024' })).toMatchObject({
      ROSTER_MAX_BYTES: 1024,
    });
    expect(() => validateEnv({ ...required, ROSTER_MAX_BYTES: '0' })).toThrow('ROSTER_MAX_BYTES');
  });

  it('requires a session secret of at least 32 characters', () => {
    expect(() => validateEnv({ ...required, SESSION_SECRET: undefined })).toThrow('SESSION_SECRET');
    expect(() => validateEnv({ ...required, SESSION_SECRET: 'x'.repeat(31) })).toThrow(
      'SESSION_SECRET',
    );
  });

  it('treats the university e-mail domain as optional and lower-cases a value', () => {
    expect(validateEnv({ ...required, UNIVERSITY_EMAIL_DOMAIN: undefined })).toMatchObject({
      UNIVERSITY_EMAIL_DOMAIN: '',
    });
    expect(validateEnv({ ...required, UNIVERSITY_EMAIL_DOMAIN: '' })).toMatchObject({
      UNIVERSITY_EMAIL_DOMAIN: '',
    });
    expect(() => validateEnv({ ...required, UNIVERSITY_EMAIL_DOMAIN: 'not a domain' })).toThrow(
      'UNIVERSITY_EMAIL_DOMAIN',
    );
    expect(validateEnv({ ...required, UNIVERSITY_EMAIL_DOMAIN: ' Uni.Edu.VN ' })).toMatchObject({
      UNIVERSITY_EMAIL_DOMAIN: 'uni.edu.vn',
    });
  });

  it('ends a session after 24 hours without use by default', () => {
    expect(validateEnv(required).SESSION_TTL_HOURS).toBe(24);
    expect(validateEnv({ ...required, SESSION_TTL_HOURS: '2' }).SESSION_TTL_HOURS).toBe(2);
    expect(() => validateEnv({ ...required, SESSION_TTL_HOURS: '0' })).toThrow('SESSION_TTL_HOURS');
  });

  it('leaves Microsoft sign-in unconfigured and the switches off by default', () => {
    expect(validateEnv(required)).toMatchObject({
      MICROSOFT_TENANT_ID: '',
      MICROSOFT_CLIENT_ID: '',
      MICROSOFT_CLIENT_SECRET: '',
      MICROSOFT_REDIRECT_URI: '',
      OIDC_STUB: false,
      ALLOW_TEST_ACCOUNTS: false,
    });
    expect(
      validateEnv({ ...required, OIDC_STUB: 'true', ALLOW_TEST_ACCOUNTS: 'TRUE' }),
    ).toMatchObject({ OIDC_STUB: true, ALLOW_TEST_ACCOUNTS: true });
  });

  it('refuses the stub identity provider in production', () => {
    expect(() => validateEnv({ ...required, OIDC_STUB: 'true', NODE_ENV: 'production' })).toThrow(
      'OIDC_STUB',
    );
    expect(validateEnv({ ...required, OIDC_STUB: 'true', NODE_ENV: 'test' }).OIDC_STUB).toBe(true);
  });

  it('refuses the example session secret in production only', () => {
    const example = { ...required, SESSION_SECRET: 'change-me-to-at-least-32-random-characters' };
    expect(() => validateEnv({ ...example, NODE_ENV: 'production' })).toThrow('SESSION_SECRET');
    expect(validateEnv({ ...example, NODE_ENV: 'development' }).SESSION_SECRET).toBe(
      example.SESSION_SECRET,
    );
  });

  it('locks local sign-in after 5 failures for 15 minutes by default', () => {
    expect(validateEnv(required)).toMatchObject({ LOGIN_MAX_FAILURES: 5, LOGIN_LOCK_MINUTES: 15 });
    expect(() => validateEnv({ ...required, LOGIN_MAX_FAILURES: '0' })).toThrow(
      'LOGIN_MAX_FAILURES',
    );
  });

  it('validates material settings alongside the shared authentication settings', () => {
    const base = required;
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

  it('uses the repository backup folder by default and rejects an empty path', () => {
    expect(validateEnv(required).BACKUP_DIR).toBe('../backups');
    expect(validateEnv({ ...required, BACKUP_DIR: '/backups' }).BACKUP_DIR).toBe('/backups');
    expect(() => validateEnv({ ...required, BACKUP_DIR: '' })).toThrow('BACKUP_DIR');
  });

  it('runs the automatic submission every 30 seconds by default; 0 turns the job off', () => {
    expect(validateEnv(required).AUTO_SUBMIT_INTERVAL_MS).toBe(30_000);
    expect(validateEnv({ ...required, AUTO_SUBMIT_INTERVAL_MS: '0' }).AUTO_SUBMIT_INTERVAL_MS).toBe(
      0,
    );
    expect(() => validateEnv({ ...required, AUTO_SUBMIT_INTERVAL_MS: '-1' })).toThrow(
      'AUTO_SUBMIT_INTERVAL_MS',
    );
  });

  it('runs the grading job every 10 seconds by default; 0 switches it off', () => {
    expect(validateEnv(required).GRADING_INTERVAL_MS).toBe(10_000);
    expect(validateEnv({ ...required, GRADING_INTERVAL_MS: '0' }).GRADING_INTERVAL_MS).toBe(0);
    expect(() => validateEnv({ ...required, GRADING_INTERVAL_MS: '-1' })).toThrow(
      'GRADING_INTERVAL_MS',
    );
  });

  it('runs deadline checks every five minutes by default and accepts zero to disable them', () => {
    expect(validateEnv(required).DEADLINE_REMINDER_INTERVAL_MS).toBe(300_000);
    expect(
      validateEnv({ ...required, DEADLINE_REMINDER_INTERVAL_MS: '0' })
        .DEADLINE_REMINDER_INTERVAL_MS,
    ).toBe(0);
    expect(() => validateEnv({ ...required, DEADLINE_REMINDER_INTERVAL_MS: '-1' })).toThrow(
      'DEADLINE_REMINDER_INTERVAL_MS',
    );
  });
});
