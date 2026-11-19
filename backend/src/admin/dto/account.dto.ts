import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { ROLE_TYPES, type RoleType } from '../../auth/current-user.js';
import type { CreateAccountInput, GrantRoleInput } from '../../auth/users.service.js';
import { trimLower } from '../../auth/dto/login.dto.js';
import { PageQueryDto } from '../../common/pagination.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const CODE = /^[A-Za-z0-9]{1,20}$/;
const codeMessage = (name: string) => `${name} must have 1 to 20 letters and digits.`;

export class CreateAccountDto implements CreateAccountInput {
  @Transform(trimLower)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 150)
  fullName!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsIn(ROLE_TYPES, { each: true })
  roles!: RoleType[];

  @ValidateIf(
    (dto: CreateAccountDto) => dto.roles?.includes('STUDENT') || dto.studentCode !== undefined,
  )
  @Transform(trim)
  @Matches(CODE, { message: codeMessage('studentCode') })
  studentCode?: string;

  @ValidateIf(
    (dto: CreateAccountDto) => dto.roles?.includes('LECTURER') || dto.staffCode !== undefined,
  )
  @Transform(trim)
  @Matches(CODE, { message: codeMessage('staffCode') })
  staffCode?: string;

  @ValidateIf(
    (dto: CreateAccountDto) => dto.roles?.includes('LECTURER') || dto.departmentId !== undefined,
  )
  @IsUUID()
  departmentId?: string;

  @ValidateIf(
    (dto: CreateAccountDto) => dto.roles?.includes('ADMIN') || dto.temporaryPassword !== undefined,
  )
  @IsString()
  @Length(10, 128)
  temporaryPassword?: string;
}

export class ListAccountsDto extends PageQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(254)
  search?: string;

  @IsOptional()
  @IsIn(ROLE_TYPES)
  role?: RoleType;

  @IsOptional()
  @IsIn(['active', 'suspended'])
  status?: 'active' | 'suspended';
}

export class ResetPasswordDto {
  @IsString()
  @Length(10, 128)
  temporaryPassword!: string;
}

export class GrantRoleDto implements GrantRoleInput {
  @IsIn(ROLE_TYPES)
  role!: RoleType;

  @IsOptional()
  @Transform(trim)
  @Matches(CODE, { message: codeMessage('studentCode') })
  studentCode?: string;

  @IsOptional()
  @Transform(trim)
  @Matches(CODE, { message: codeMessage('staffCode') })
  staffCode?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;
}
