import { IsIn } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';

export const APPROVAL_FILTERS = ['pending', 'approved', 'rejected', 'all'] as const;
export type ApprovalFilter = (typeof APPROVAL_FILTERS)[number];

export class ListApprovalsDto extends PageQueryDto {
  @IsIn(APPROVAL_FILTERS)
  status: ApprovalFilter = 'pending';
}
