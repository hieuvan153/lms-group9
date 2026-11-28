import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import {
  assessment_kind,
  assessment_purpose,
  score_policy,
} from '../../generated/prisma/client.js';
import { RULE_MESSAGES } from '../../prisma/rule-messages.js';

export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
export const present = (_object: unknown, value: unknown) => value !== undefined;

const ONE_ATTEMPT =
  'A midterm or final exam and every other assessed activity allow one attempt. A further attempt needs an approved exception.';
const HIGHEST_SCORE = 'The highest score of a practice assessment counts.';

/** FR-004 (C7, F5): assessed means one attempt; a practice assessment takes the highest score. */
export function attemptRuleErrors(
  kind: assessment_kind,
  maxAttempts: number,
  scorePolicy: score_policy,
): string[] {
  const errors: string[] = [];
  if (kind === 'assessed' && maxAttempts !== 1) errors.push(ONE_ATTEMPT);
  if (kind === 'practice' && scorePolicy !== 'highest') errors.push(HIGHEST_SCORE);
  return errors;
}

export interface SettingsValues {
  kind: assessment_kind;
  purpose: assessment_purpose;
  openAt?: Date | string | null;
  closeAt?: Date | string | null;
  maxAttempts: number;
  scorePolicy: score_policy;
}

/** The cross-field rules of contracts/api.md "Settings in a request", on a complete set of values. */
export function settingsErrors(values: SettingsValues): string[] {
  const errors: string[] = [];
  const { openAt, closeAt } = values;
  if (openAt && closeAt && new Date(closeAt).getTime() <= new Date(openAt).getTime()) {
    errors.push(RULE_MESSAGES.ck_assessments_open_close);
  }
  if ((values.purpose === 'midterm' || values.purpose === 'final') && values.kind !== 'assessed') {
    errors.push(RULE_MESSAGES.ck_assessments_exam_is_assessed);
  }
  return [...errors, ...attemptRuleErrors(values.kind, values.maxAttempts, values.scorePolicy)];
}

/** Checks the whole request against `settingsErrors` (a create request carries every setting). */
function MeetsSettingsRules(): PropertyDecorator {
  return ValidateBy({
    name: 'meetsSettingsRules',
    validator: {
      validate: (_value, args) => settingsErrors(args!.object as SettingsValues).length === 0,
      defaultMessage: (args) => settingsErrors(args!.object as SettingsValues).join(' '),
    },
  });
}

export const Title = () => applyDecorators(Transform(trim), IsString(), Length(1, 200));
export const Instructions = () => applyDecorators(IsOptional(), IsString(), Length(0, 10_000));
export const Time = () =>
  applyDecorators(
    IsOptional(),
    IsISO8601({ strict: true }),
    Matches(/(?:Z|[+-]\d{2}:\d{2})$/, { message: '$property must give its time zone offset' }),
  );
const durationMessage = { message: RULE_MESSAGES.ck_assessments_duration };
export const Duration = () =>
  applyDecorators(
    IsOptional(),
    IsInt(durationMessage),
    Min(1, durationMessage),
    Max(600, durationMessage),
  );
const attemptsMessage = { message: RULE_MESSAGES.ck_assessments_max_attempts };
export const Attempts = () =>
  applyDecorators(
    ValidateIf(present),
    IsInt(attemptsMessage),
    Min(1, attemptsMessage),
    Max(100, attemptsMessage),
  );

/** The settings of a new draft (contracts/api.md "Settings in a request"). */
export class CreateAssessmentDto {
  @Title()
  title!: string;

  @Instructions()
  instructions?: string | null;

  @IsEnum(assessment_kind)
  @MeetsSettingsRules()
  kind!: assessment_kind;

  @IsEnum(assessment_purpose)
  purpose!: assessment_purpose;

  @Time()
  openAt?: string | null;

  @Time()
  closeAt?: string | null;

  @Duration()
  durationMinutes?: number | null;

  @Attempts()
  maxAttempts: number = 1;

  @ValidateIf(present)
  @IsEnum(score_policy)
  scorePolicy: score_policy = 'highest';
}
