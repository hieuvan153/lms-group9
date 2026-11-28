import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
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
    const { selectedOptionId, textAnswer, selectedOptionIds } = object as SaveResponseDto;
    const forms = [selectedOptionId, textAnswer, selectedOptionIds];
    return forms.filter((answer) => answer != null).length <= 1;
  }

  defaultMessage() {
    return 'Send at most one of selectedOptionId, textAnswer and selectedOptionIds.';
  }
}

/**
 * One save of one answer (plan.md D4, D12). No answer, or an empty `selectedOptionIds` (a
 * multiple-answers question), means unanswered.
 */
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

  /** The ticked options of a multiple-answers question (at most 5, decided 22 Nov 2026, F4). */
  @ValidateIf(given)
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  selectedOptionIds?: string[] | null;
}
