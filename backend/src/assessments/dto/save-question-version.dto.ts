import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsObject,
  IsString,
  Length,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import type { AnswerKeyInput } from '../answer-key.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;

export class AnswerOptionDto {
  @IsString()
  content!: string;

  @IsBoolean()
  isCorrect!: boolean;
}

/**
 * Content and answer key of a new version. The key fields of every type are typed here;
 * `validateAnswerKey` decides which of them the question type allows and their limits.
 */
export class SaveQuestionVersionDto implements AnswerKeyInput {
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  prompt!: string;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(0, 5000)
  feedback?: string;

  @ValidateIf(present)
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => AnswerOptionDto)
  options?: AnswerOptionDto[];

  @ValidateIf(present)
  @IsBoolean()
  correctAnswer?: boolean;

  @ValidateIf(present)
  @IsArray()
  @IsString({ each: true })
  acceptedAnswers?: string[];

  @ValidateIf(present)
  @IsBoolean()
  caseSensitive?: boolean;

  @ValidateIf(present)
  @IsBoolean()
  normalizeWhitespace?: boolean;
}
