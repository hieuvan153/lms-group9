import { Injectable } from '@nestjs/common';

/** The timer that grades finalized attempts without a result (feature 008, plan.md D4). */
@Injectable()
export class GradingJob {}
