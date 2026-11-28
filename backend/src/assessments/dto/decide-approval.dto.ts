import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, ValidateBy, ValidateIf } from 'class-validator';
import { trim } from './create-assessment.dto.js';

export const DECISIONS = ['approved', 'rejected'] as const;
export type Decision = (typeof DECISIONS)[number];

const REASON_REQUIRED = 'A rejection needs a reason.';

/** `decision` and `note` (0–2,000 characters; required for a rejection) of plan.md D6. */
export class DecideApprovalDto {
  @IsIn(DECISIONS)
  decision!: Decision;

  @Transform(trim)
  @ValidateIf((dto: DecideApprovalDto) => dto.decision === 'rejected' || dto.note != null)
  @IsString()
  @MaxLength(2000)
  @ValidateBy({
    name: 'reasonForRejection',
    validator: {
      validate: (value, args) =>
        (args!.object as DecideApprovalDto).decision !== 'rejected' ||
        (typeof value === 'string' && value.length > 0),
      defaultMessage: () => REASON_REQUIRED,
    },
  })
  note?: string | null;
}
