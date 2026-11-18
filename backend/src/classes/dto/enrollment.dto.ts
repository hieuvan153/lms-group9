import { Transform } from 'class-transformer';
import { IsEnum, IsString, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import { enrollment_status } from '../../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;

export class ListEnrollmentsDto extends PageQueryDto {
  @ValidateIf(present)
  @IsEnum(enrollment_status)
  status?: enrollment_status;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  search?: string;
}
