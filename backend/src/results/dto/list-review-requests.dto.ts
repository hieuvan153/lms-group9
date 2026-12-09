import { IsIn, IsOptional } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.js';

export const REVIEW_LIST_STATUSES = ['open', 'accepted', 'rejected'] as const;
export type ReviewListStatus = (typeof REVIEW_LIST_STATUSES)[number];

/** `status` (optional) and the paging of `GET /api/classes/:classId/review-requests`. */
export class ListReviewRequestsDto extends PageQueryDto {
  @IsOptional()
  @IsIn(REVIEW_LIST_STATUSES)
  status?: ReviewListStatus;
}
