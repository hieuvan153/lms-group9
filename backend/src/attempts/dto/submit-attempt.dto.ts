import { IsBoolean, IsOptional } from 'class-validator';

/**
 * The body of `POST /api/attempts/:attemptId/submit` (feature 010 plan.md D8, T068). The exam
 * screen sends `automatic: true` when its timer reaches zero; the button "Submit" sends no body.
 */
export class SubmitAttemptDto {
  @IsOptional()
  @IsBoolean()
  automatic?: boolean;
}
