import { IsEnum, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';
import { assessment_status } from '../../generated/prisma/client.js';
import { present } from './create-assessment.dto.js';

export class ListAssessmentsDto extends PageQueryDto {
  @ValidateIf(present)
  @IsEnum(assessment_status)
  status?: assessment_status;
}
