import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsString, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import { question_type } from '../../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;

export class ListQuestionsDto extends PageQueryDto {
  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  search?: string;

  @ValidateIf(present)
  @IsEnum(question_type)
  type?: question_type;

  @ValidateIf(present)
  @IsIn(['true', 'false'])
  hasApproved?: 'true' | 'false';

  @ValidateIf(present)
  @IsIn(['true', 'false'])
  archived?: 'true' | 'false';
}
