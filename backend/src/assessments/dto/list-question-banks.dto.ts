import { IsIn, IsUUID, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';

const present = (_object: unknown, value: unknown) => value !== undefined;

export class ListQuestionBanksDto extends PageQueryDto {
  @ValidateIf(present)
  @IsIn(['true', 'false'])
  mine?: 'true' | 'false';

  @ValidateIf(present)
  @IsUUID()
  courseId?: string;
}
