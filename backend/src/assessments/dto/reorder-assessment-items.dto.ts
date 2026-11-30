import { ArrayMinSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

/** Every item of the assessment exactly once, in the new order (plan.md D4). */
export class ReorderAssessmentItemsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  itemIds!: string[];
}
