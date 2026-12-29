import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsFQDN,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) =>
  value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'true');
const toText = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : '');

class Environment {
  @IsUrl({ protocols: ['postgres', 'postgresql'], require_protocol: true, require_tld: false })
  DATABASE_URL!: string;

  @IsIn(['development', 'test', 'production'])
  NODE_ENV = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsString()
  @IsNotEmpty()
  FILES_DIR = './storage';

  @IsString()
  @IsNotEmpty()
  BACKUP_DIR = '../backups';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  ROSTER_MAX_BYTES = 5_242_880;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  MATERIAL_MAX_BYTES = 52_428_800;

  @IsString()
  @Matches(/^[a-z0-9]+(?:,[a-z0-9]+)*$/)
  MATERIAL_ALLOWED_EXTENSIONS = 'pdf,doc,docx,ppt,pptx,xls,xlsx,png,jpg,jpeg,gif,webp,zip';

  @IsString()
  @MinLength(32, { message: 'SESSION_SECRET must be at least 32 characters' })
  SESSION_SECRET!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24 * 30)
  SESSION_TTL_HOURS = 24;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  LOGIN_MAX_FAILURES = 5;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24 * 60)
  LOGIN_LOCK_MINUTES = 15;

  @Transform(toText)
  @IsString()
  MICROSOFT_TENANT_ID = '';

  @Transform(toText)
  @IsString()
  MICROSOFT_CLIENT_ID = '';

  @Transform(toText)
  @IsString()
  MICROSOFT_CLIENT_SECRET = '';

  @Transform(toText)
  @IsString()
  MICROSOFT_REDIRECT_URI = '';

  /**
   * Empty accepts any confirmed Microsoft e-mail; a value closes sign-in to that domain only
   * (the university-domain restriction of feature 002 is optional, kept as a closed-door switch).
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? value.trim().toLowerCase() : '',
  )
  @ValidateIf((env: Environment) => env.UNIVERSITY_EMAIL_DOMAIN !== '')
  @IsFQDN({ require_tld: false }, { message: 'UNIVERSITY_EMAIL_DOMAIN must be a domain name' })
  UNIVERSITY_EMAIL_DOMAIN = '';

  @Transform(toBoolean)
  @IsBoolean()
  OIDC_STUB = false;

  @Transform(toBoolean)
  @IsBoolean()
  ALLOW_TEST_ACCOUNTS = false;

  /** Feature 007: interval of the automatic submission job; 0 turns the job off. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  AUTO_SUBMIT_INTERVAL_MS = 30_000;

  /** Pause between two runs of the grading job (feature 008); 0 switches the job off. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  GRADING_INTERVAL_MS = 10_000;

  /** Pause between deadline reminder checks. Zero switches the job off. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  DEADLINE_REMINDER_INTERVAL_MS = 300_000;
}

export type AppEnvironment = Environment;

/** The placeholder of `.env.example`, refused in production. */
const EXAMPLE_SECRET_PREFIX = 'change-me';

export function validateEnv(values: Record<string, unknown>) {
  const env = plainToInstance(Environment, values);
  const errors = validateSync(env, { validationError: { target: false, value: false } });
  if (errors.length > 0) {
    throw new Error(errors.flatMap((error) => Object.values(error.constraints ?? {})).join('; '));
  }
  if (env.NODE_ENV === 'production' && env.SESSION_SECRET.startsWith(EXAMPLE_SECRET_PREFIX)) {
    throw new Error('SESSION_SECRET still has the value of .env.example; set a random secret');
  }
  if (env.OIDC_STUB && env.NODE_ENV === 'production') {
    throw new Error('OIDC_STUB must not be true when NODE_ENV is production');
  }
  return env;
}
