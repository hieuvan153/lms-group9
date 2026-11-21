import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { material_category, unit_type } from '../../generated/prisma/client.js';
import { PageQueryDto } from '../../common/pagination.js';
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
export class CreateMaterialDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @ValidateIf((_o, v) => v !== undefined) @IsEnum(material_category) category: material_category =
    'lecture';
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(2048)
  externalUrl?: string;
}
export class UploadVersionDto {
  @IsOptional() @IsString() @MaxLength(1000) changeNote?: string;
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(2048)
  externalUrl?: string;
}
export class ListMaterialsDto extends PageQueryDto {
  @IsOptional() @IsEnum(material_category) category?: material_category;
  @IsOptional() @IsString() @MaxLength(200) search?: string;
}
export class PlaceMaterialDto {
  @IsUUID() materialId!: string;
  @IsEnum(unit_type) unitType!: unit_type;
  @Type(() => Number) @IsInt() @Min(1) @Max(99) unitNo!: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(999) sortOrder = 0;
}
export class PublishMaterialDto extends PlaceMaterialDto {
  @IsUUID() materialVersionId!: string;
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) releaseAt?:
    string | null;
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) availableUntil?:
    string | null;
  @ValidateIf((_o, v) => v !== undefined) @IsBoolean() allowDownload = true;
}
export class UpdatePublicationDto {
  @ValidateIf((_o, v) => v !== undefined) @IsEnum(unit_type) unitType?: unit_type;
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  unitNo?: number;
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder?: number;
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) releaseAt?:
    string | null;
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) availableUntil?:
    string | null;
  @ValidateIf((_o, v) => v !== undefined) @IsBoolean() allowDownload?: boolean;
}
export class SwitchVersionDto {
  @IsUUID() materialVersionId!: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
