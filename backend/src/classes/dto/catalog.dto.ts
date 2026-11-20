import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import type { CourseInput } from '../courses.service.js';
import type { TermInput } from '../terms.service.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const present = (_object: unknown, value: unknown) => value !== undefined;
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export class ListCoursesDto extends PageQueryDto {
  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  search?: string;

  @ValidateIf(present)
  @IsIn(['true', 'false'])
  archived?: 'true' | 'false';
}

export class CreateCourseDto implements CourseInput {
  @Transform(trim)
  @Matches(/^[A-Za-z0-9_-]{1,20}$/)
  code!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 200)
  title!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  credits!: number;

  @IsUUID()
  departmentId!: string;
}

export class UpdateCourseDto implements Partial<CourseInput> {
  @ValidateIf(present)
  @Transform(trim)
  @Matches(/^[A-Za-z0-9_-]{1,20}$/)
  code?: string;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  title?: string;

  @ValidateIf(present)
  @IsInt()
  @Min(1)
  @Max(20)
  credits?: number;

  @ValidateIf(present)
  @IsUUID()
  departmentId?: string;
}

export class CreateTermDto implements TermInput {
  @Transform(trim)
  @Matches(/^[A-Za-z0-9-]{1,10}$/)
  code!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name!: string;

  @Matches(isoDate)
  @IsDateString({ strict: true })
  startDate!: string;

  @Matches(isoDate)
  @IsDateString({ strict: true })
  endDate!: string;
}

export class UpdateTermDto implements Partial<TermInput> {
  @ValidateIf(present)
  @Transform(trim)
  @Matches(/^[A-Za-z0-9-]{1,10}$/)
  code?: string;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name?: string;

  @ValidateIf(present)
  @Matches(isoDate)
  @IsDateString({ strict: true })
  startDate?: string;

  @ValidateIf(present)
  @Matches(isoDate)
  @IsDateString({ strict: true })
  endDate?: string;
}
