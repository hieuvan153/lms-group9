import { IsUUID, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';

const present = (_object: unknown, value: unknown) => value !== undefined;

export class ListMyAssessmentsDto extends PageQueryDto {
  @ValidateIf(present)
  @IsUUID()
  classId?: string;
}
