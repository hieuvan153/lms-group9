import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import { lowerCase } from '../../common/lower-case.js';
import { RULE_MESSAGES } from '../../prisma/rule-messages.js';

export const EXCEPTION_TYPES = ['time_extension', 'extra_attempt', 'cancellation'] as const;
export type ExceptionType = (typeof EXCEPTION_TYPES)[number];
export const SCORE_POLICIES = ['highest', 'latest'] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const typeOf = (object: unknown) => (object as RecordExceptionDto).type;

/** The field is sent: it is then validated, and refused when the type does not take it. */
const FieldOfTypes = (allowed: readonly ExceptionType[], name: string) =>
  ValidateBy({
    name: 'fieldOfTypes',
    validator: {
      validate: (value, args) =>
        value === undefined || allowed.includes(typeOf(args!.object) as ExceptionType),
      defaultMessage: () => `${name} is not allowed for this type of exception.`,
    },
  });

/**
 * A field of the table of plan.md D8: validated when the type requires it or the request sends
 * it, so that a field the type forbids is refused (400) whatever its value.
 */
const Field = (
  required: readonly ExceptionType[],
  allowed: readonly ExceptionType[],
  name: string,
) =>
  applyDecorators(
    ValidateIf((object, value) => value !== undefined || required.includes(typeOf(object))),
    FieldOfTypes(allowed, name),
  );

const Instant = () =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(/(?:Z|[+-]\d{2}:\d{2})$/, { message: '$property must give its time zone offset' }),
  );

/** Both ends of the make-up window or none. */
const WithTheOtherEnd = (other: 'effectiveFrom' | 'effectiveUntil') =>
  ValidateBy({
    name: 'bothOrNone',
    validator: {
      validate: (_value, args) => (args!.object as Record<string, unknown>)[other] !== undefined,
      defaultMessage: () => 'effectiveFrom and effectiveUntil are given together.',
    },
  });

const AfterStart = () =>
  ValidateBy({
    name: 'afterStart',
    validator: {
      validate: (value, args) => {
        const from = (args!.object as RecordExceptionDto).effectiveFrom;
        return from === undefined || new Date(String(value)).getTime() > new Date(from).getTime();
      },
      defaultMessage: () => RULE_MESSAGES.ck_assessment_exceptions_period,
    },
  });

/**
 * The body of `POST /api/assessments/:assessmentId/exceptions` (contracts/api.md; plan.md D8):
 * which fields are required, optional or forbidden depends on `type`.
 */
export class RecordExceptionDto {
  @IsIn(EXCEPTION_TYPES)
  type!: ExceptionType;

  @Transform(trim)
  @IsString()
  @Length(1, 1000, { message: 'The reason must have 1 to 1,000 characters.' })
  reason!: string;

  @Field(['time_extension', 'extra_attempt'], ['time_extension', 'extra_attempt'], 'studentCode')
  @IsString()
  @Length(1, 20)
  studentCode?: string;

  @Field(['time_extension'], ['time_extension'], 'extraMinutes')
  @IsInt()
  @Min(1)
  @Max(600)
  extraMinutes?: number;

  @Field(['extra_attempt'], ['extra_attempt'], 'scorePolicy')
  @IsIn(SCORE_POLICIES)
  scorePolicy?: (typeof SCORE_POLICIES)[number];

  @Field([], ['extra_attempt'], 'effectiveFrom')
  @Instant()
  @WithTheOtherEnd('effectiveUntil')
  effectiveFrom?: string;

  @Field([], ['extra_attempt'], 'effectiveUntil')
  @Instant()
  @WithTheOtherEnd('effectiveFrom')
  @AfterStart()
  effectiveUntil?: string;

  @Field(['cancellation'], ['extra_attempt', 'cancellation'], 'attemptId')
  @Transform(lowerCase)
  @IsUUID()
  attemptId?: string;
}
