import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trim } from './create-assessment.dto.js';

export class CancelAssessmentDto {
  @Transform(trim)
  @IsString()
  @Length(1, 500, { message: 'The reason must have 1 to 500 characters.' })
  reason!: string;
}
