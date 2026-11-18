import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsString, IsUUID, Length, Matches, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import { class_status, teaching_role } from '../../generated/prisma/client.js';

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

export class AssignLecturerDto {
  @IsUUID()
  lecturerId!: string;

  @IsEnum(teaching_role)
  teachingRole!: teaching_role;
}

export class ReplaceResponsibleDto {
  @IsUUID()
  lecturerId!: string;
}

export class EndAssignmentDto {
  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason?: string;
}

export class RosterDelegationDto {
  @IsBoolean()
  allowed!: boolean;
}
