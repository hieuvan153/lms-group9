import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsUUID,
  Length,
  Matches,
  ValidateBy,
} from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import { AUDIT_ACTIONS } from '../audit-actions.js';

const Instant = () =>
  applyDecorators(
    IsISO8601({ strict: true, strictSeparator: true }),
    Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/, {
      message: '$property must be a date and time with a time zone offset',
    }),
  );

export class ListAuditLogsDto extends PageQueryDto {
  @IsOptional()
  @Instant()
  from?: string;

  @IsOptional()
  @Instant()
  @ValidateBy({
    name: 'auditRangeEnd',
    validator: {
      validate: (value: string, args) => {
        const { from } = args!.object as ListAuditLogsDto;
        return from === undefined || Date.parse(value) > Date.parse(from);
      },
      defaultMessage: () => 'to must be later than from',
    },
  })
  to?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100)
  actor?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? [value] : value))
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @IsIn(AUDIT_ACTIONS, { each: true })
  action?: string[];

  @IsOptional()
  @IsUUID()
  entityId?: string;
}
