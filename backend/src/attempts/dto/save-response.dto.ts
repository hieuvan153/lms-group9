import {
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

const given = (_object: unknown, value: unknown) => value !== null && value !== undefined;

@ValidatorConstraint({ name: 'atMostOneAnswer' })
class AtMostOneAnswer implements ValidatorConstraintInterface {
  validate(_value: unknown, { object }: ValidationArguments) {
    const { selectedOptionId, textAnswer } = object as SaveResponseDto;
    return [selectedOptionId, textAnswer].filter((answer) => answer != null).length <= 1;
  }

  defaultMessage() {
    return 'Send at most one of selectedOptionId and textAnswer.';
  }
}

/** One save of one answer (plan.md D4). Both answers null = unanswered. */
export class SaveResponseDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @Validate(AtMostOneAnswer)
  revision!: number;

  @ValidateIf(given)
  @IsUUID()
  selectedOptionId?: string | null;

  @ValidateIf(given)
  @IsString()
  @MaxLength(1000)
  textAnswer?: string | null;
}
