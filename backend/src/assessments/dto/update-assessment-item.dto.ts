import { MaxMark } from './add-assessment-item.dto.js';

export class UpdateAssessmentItemDto {
  @MaxMark()
  maxMark!: number;
}
