import { Transform } from 'class-transformer';
import { IsString, IsUUID, Length, ValidateIf } from 'class-validator';
import { lowerCase } from '../../common/lower-case.js';
import { trim } from './trim.js';

const present = (_object: unknown, value: unknown) => value !== undefined;

/** `reason` (1–2,000 characters after trimming) and the optional question of contracts/api.md. */
export class RequestReviewDto {
  @Transform(trim)
  @IsString()
  @Length(1, 2000, { message: 'The reason must have 1 to 2,000 characters.' })
  reason!: string;

  @ValidateIf(present)
  @Transform(lowerCase)
  @IsUUID()
  assessmentItemId?: string;
}
