import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches, ValidateBy } from 'class-validator';
import { RULE_MESSAGES } from '../../prisma/rule-messages.js';

const WindowTime = () =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(/(?:Z|[+-]\d{2}:\d{2})$/, { message: '$property must give its time zone offset' }),
  );

/** `startsAt` and `endsAt` of plan.md D7; `endsAt` after `startsAt` (`ck_assessments_window_order`). */
export class RecordExamWindowDto {
  @WindowTime()
  startsAt!: string;

  @WindowTime()
  @ValidateBy({
    name: 'afterStart',
    validator: {
      validate: (value, args) =>
        new Date(String(value)).getTime() >
        new Date(String((args!.object as RecordExamWindowDto).startsAt)).getTime(),
      defaultMessage: () => RULE_MESSAGES.ck_assessments_window_order,
    },
  })
  endsAt!: string;
}
