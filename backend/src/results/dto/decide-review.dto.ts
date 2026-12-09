import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { lowerCase } from '../../common/lower-case.js';
import { AtMostTwoDecimals } from '../../common/two-decimals.js';
import { trim } from './trim.js';

export const REVIEW_DECISIONS = ['accepted', 'rejected'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** The largest mark `result_item_marks.awarded_mark` (numeric 6,2) can hold. */
const MAX_MARK = 9999.99;
const MAX_VERSION_NO = 32_767;

export class ItemMarkDto {
  @Transform(lowerCase)
  @IsUUID()
  assessmentItemId!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @AtMostTwoDecimals()
  @Min(0)
  @Max(MAX_MARK)
  awardedMark!: number;
}

/** An acceptance needs the field; a rejection must not carry it. */
const accepted = (dto: DecideReviewDto, value: unknown) =>
  dto.decision === 'accepted' || value !== undefined;

const absentForRejection = (field: string) =>
  ValidateBy({
    name: 'absentForRejection',
    validator: {
      validate: (value, args) =>
        (args!.object as DecideReviewDto).decision !== 'rejected' || value === undefined,
      defaultMessage: () => `A rejection must not carry ${field}.`,
    },
  });

/**
 * `decision`, `note`, `itemMarks` and `baseVersionNo` of `POST /api/review-requests/:id/decision`
 * (contracts/api.md; plan.md D4): an acceptance carries at least one mark and the version the
 * lecturer saw, a rejection carries neither.
 */
export class DecideReviewDto {
  @IsIn(REVIEW_DECISIONS)
  decision!: ReviewDecision;

  @Transform(trim)
  @IsString()
  @Length(1, 2000, { message: 'The note must have 1 to 2,000 characters.' })
  note!: string;

  @ValidateIf(accepted)
  @absentForRejection('itemMarks')
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((mark: ItemMarkDto) => mark?.assessmentItemId, {
    message: 'A question can appear only once.',
  })
  @ValidateNested({ each: true })
  @Type(() => ItemMarkDto)
  itemMarks?: ItemMarkDto[];

  @ValidateIf(accepted)
  @absentForRejection('baseVersionNo')
  @IsInt()
  @Min(1)
  @Max(MAX_VERSION_NO)
  baseVersionNo?: number;
}
