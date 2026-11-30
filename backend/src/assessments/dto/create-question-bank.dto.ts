import { Transform } from 'class-transformer';
import { IsString, IsUUID, Length, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;

export class CreateQuestionBankDto {
  @IsUUID()
  courseId!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 150)
  name!: string;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(0, 2000)
  description?: string;
}
