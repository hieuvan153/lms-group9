import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { DecideReviewDto } from './dto/decide-review.dto.js';
import { ListReviewRequestsDto } from './dto/list-review-requests.dto.js';
import { RequestReviewDto } from './dto/request-review.dto.js';
import { ReviewRequestsService } from './review-requests.service.js';
import { Id } from './route-id.js';

/**
 * `ReviewRequestsController` of contracts/api.md. The role is checked here; who owns the attempt
 * and which class the caller teaches is decided in `ReviewRequestsService`.
 */
@Controller()
export class ReviewRequestsController {
  constructor(private readonly reviews: ReviewRequestsService) {}

  @Roles('STUDENT')
  @Post('attempts/:attemptId/review-requests')
  requestReview(
    @Id('attemptId') attemptId: string,
    @Body() dto: RequestReviewDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.reviews.requestReview(attemptId, dto, user);
  }

  /** No `@Roles`: the service tells the owner student from a lecturer of the class. */
  @Get('attempts/:attemptId/review-requests')
  listForAttempt(@Id('attemptId') attemptId: string, @CurrentUser() user: CurrentUser) {
    return this.reviews.listForAttempt(attemptId, user);
  }

  @Roles('LECTURER')
  @Get('classes/:classId/review-requests')
  listForClass(
    @Id('classId') classId: string,
    @Query() query: ListReviewRequestsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.reviews.listForClass(classId, user, query);
  }

  @Roles('LECTURER')
  @Post('review-requests/:requestId/decision')
  @HttpCode(200)
  decide(
    @Id('requestId') requestId: string,
    @Body() dto: DecideReviewDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.reviews.decideReview(requestId, dto, user);
  }
}
