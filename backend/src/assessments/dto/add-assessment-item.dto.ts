import { applyDecorators } from '@nestjs/common';
import { IsNumber, IsPositive, IsUUID, Max } from 'class-validator';
import { AtMostTwoDecimals } from '../../common/two-decimals.js';
import { RULE_MESSAGES } from '../../prisma/rule-messages.js';

const range =
  'The marks must be a number greater than 0 and at most 9999.99, with two decimals at most.';

/** `numeric(6,2)` and `ck_assessment_items_max_mark`. */
export const MaxMark = () =>
  applyDecorators(
    IsNumber({}, { message: range }),
    AtMostTwoDecimals({ message: range }),
    IsPositive({ message: RULE_MESSAGES.ck_assessment_items_max_mark }),
    Max(9999.99, { message: range }),
  );

export class AddAssessmentItemDto {
  @IsUUID()
  questionVersionId!: string;

  @MaxMark()
  maxMark!: number;
}
