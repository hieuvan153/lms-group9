import { Transform } from 'class-transformer';
import { IsString, IsUUID, Length } from 'class-validator';
import { trim } from './trim.js';

/** The body of `POST /api/assessments/:assessmentId/regrades` (contracts/api.md). */
export class RegradeDto {
  @IsUUID()
  assessmentItemId!: string;

  @IsUUID()
  toQuestionVersionId!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 2000, { message: 'The reason must have 1 to 2,000 characters.' })
  reason!: string;
}
