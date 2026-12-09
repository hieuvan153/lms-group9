import { Transform } from 'class-transformer';
import { IsBoolean, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';

const present = (_object: unknown, value: unknown) => value !== undefined;
const fromString = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListNotificationsDto extends PageQueryDto {
  /** `true` keeps the unread notifications only; the query string carries `true` or `false`. */
  @ValidateIf(present)
  @Transform(fromString)
  @IsBoolean()
  unread?: boolean;
}
