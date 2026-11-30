import { IsEnum, ValidateIf } from 'class-validator';
import {
  assessment_kind,
  assessment_purpose,
  score_policy,
} from '../../generated/prisma/client.js';
import { Attempts, Duration, Instructions, present, Time, Title } from './create-assessment.dto.js';

/**
 * Any of the settings. The cross-field rules are checked by `AssessmentsService.updateDraft`
 * on the stored row merged with this request (plan.md D3).
 */
export class UpdateAssessmentDto {
  @ValidateIf(present)
  @Title()
  title?: string;

  @Instructions()
  instructions?: string | null;

  @ValidateIf(present)
  @IsEnum(assessment_kind)
  kind?: assessment_kind;

  @ValidateIf(present)
  @IsEnum(assessment_purpose)
  purpose?: assessment_purpose;

  @Time()
  openAt?: string | null;

  @Time()
  closeAt?: string | null;

  @Duration()
  durationMinutes?: number | null;

  @Attempts()
  maxAttempts?: number;

  @ValidateIf(present)
  @IsEnum(score_policy)
  scorePolicy?: score_policy;
}
