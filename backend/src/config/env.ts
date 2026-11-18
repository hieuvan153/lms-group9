import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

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
}

export function validateEnv(values: Record<string, unknown>) {
  const env = plainToInstance(Environment, values);
  const errors = validateSync(env, { validationError: { target: false, value: false } });
  if (errors.length > 0) {
    throw new Error(errors.flatMap((error) => Object.values(error.constraints ?? {})).join('; '));
  }
  return env;
}
