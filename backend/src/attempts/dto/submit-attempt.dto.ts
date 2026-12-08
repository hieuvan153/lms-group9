import { IsBoolean, ValidateIf } from 'class-validator';

/**
 * The body of `POST /api/attempts/:attemptId/submit` (feature 010 plan.md D8, T068). The exam
 * screen sends `automatic: true` when its timer reaches zero; the button "Submit" sends no body.
 * The field is a boolean when it is present: `null` is refused, not read as "not automatic".
 */
export class SubmitAttemptDto {
  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  automatic?: boolean;
}
