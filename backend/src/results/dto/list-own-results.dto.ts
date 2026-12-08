import { IsUUID, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';

const present = (_object: unknown, value: unknown) => value !== undefined;

/** `classId` (optional) and the paging of `GET /api/me/results` (contracts/api.md). */
export class ListOwnResultsDto extends PageQueryDto {
  @ValidateIf(present)
  @IsUUID()
  classId?: string;
}
