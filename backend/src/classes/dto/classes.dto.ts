import { Transform } from 'class-transformer';
import { IsEnum, IsString, IsUUID, Matches, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import { class_status } from '../../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;

export class CreateClassDto {
  @IsUUID()
  courseId!: string;

  @IsUUID()
  termId!: string;

  @Transform(trim)
  @Matches(/^[A-Za-z0-9_-]{1,20}$/)
  classCode!: string;
}

export class ListClassesDto extends PageQueryDto {
  @ValidateIf(present)
  @IsUUID()
  termId?: string;

  @ValidateIf(present)
  @IsEnum(class_status)
  status?: class_status;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  search?: string;
}
