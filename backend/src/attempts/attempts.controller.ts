import { Controller } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';

/** `AttemptsController` of specs/007-exam-taking/contracts/api.md. Students only (plan D2). */
@Roles('STUDENT')
@Controller()
export class AttemptsController {}
