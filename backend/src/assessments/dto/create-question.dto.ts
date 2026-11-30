import { Transform } from 'class-transformer';
import { IsEnum, IsString, Length, ValidateIf } from 'class-validator';
import { question_type } from '../../generated/prisma/client.js';
import { SaveQuestionVersionDto } from './save-question-version.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;

/** A new question: its topic, its type (fixed for all versions) and version 1. */
export class CreateQuestionDto extends SaveQuestionVersionDto {
  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(0, 150)
  topic?: string;

  @IsEnum(question_type)
  questionType!: question_type;
}
