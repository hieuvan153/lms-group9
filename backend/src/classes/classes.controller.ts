import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { UsersService } from '../auth/users.service.js';
import { ApiError, notAllowed, notFound } from '../common/api-error.js';
import { ClassPolicy } from '../policy/class-policy.service.js';
import { ClassesService } from './classes.service.js';
import {
  AssignLecturerDto,
  CreateClassDto,
  EndAssignmentDto,
  ListClassesDto,
  ReplaceResponsibleDto,
  RosterDelegationDto,
} from './dto/classes.dto.js';
import { ChangeEnrollmentStatusDto, ListEnrollmentsDto } from './dto/enrollment.dto.js';
import { EnrollmentsService } from './enrollments.service.js';
import { RosterImportService } from './roster-import.service.js';
import { RosterUploadGuard, RosterUploadInterceptor } from './roster-upload.js';

/** Admin-only routes answer 404 for an id that is not a UUID, as for an unknown one. */
const AdminId = () => Param('id', new ParseUUIDPipe({ exceptionFactory: () => notFound() }));

/**
 * Routes open to class members and roster managers: an id that is not a UUID is an unknown
 * class or enrollment, so a non-Admin gets the same 403 as for any class they cannot see.
 */
function checkId(id: string, user: CurrentUser): void {
  if (!isUUID(id)) throw user.roles.includes('ADMIN') ? notFound() : notAllowed();
}

/**
 * `ClassesController` of contracts/api.md: classes, teaching assignments, roster and
 * enrollments (US-1.2 to US-1.5). Access rules come from `ClassPolicy` (feature 002).
 */
@Controller()
export class ClassesController {
  constructor(
    private readonly classes: ClassesService,
    private readonly enrollments: EnrollmentsService,
    private readonly rosterImport: RosterImportService,
    private readonly policy: ClassPolicy,
    private readonly users: UsersService,
  ) {}

  @Get('me/classes')
  listMyClasses(@CurrentUser() user: CurrentUser) {
    return this.classes.listForUser(user);
  }

  @Roles('ADMIN')
  @Get('classes')
  list(@Query() query: ListClassesDto) {
    return this.classes.list(query);
  }

  @Roles('ADMIN')
  @Post('classes')
  createClass(@Body() body: CreateClassDto, @CurrentUser() user: CurrentUser) {
    return this.classes.create(body, user);
  }

  @Get('classes/:id')
  get(@Param('id') id: string, @CurrentUser() user: CurrentUser) {
    checkId(id, user);
    return this.classes.get(id, user, this.policy);
  }

  @Roles('ADMIN')
  @Post('classes/:id/activate')
  @HttpCode(200)
  activate(@AdminId() id: string) {
    return this.classes.activate(id);
  }

  @Roles('ADMIN')
  @Post('classes/:id/close')
  @HttpCode(200)
  close(@AdminId() id: string) {
    return this.classes.close(id);
  }

  @Roles('ADMIN')
  @Get('classes/:id/teaching-assignments')
  listAssignments(@AdminId() id: string) {
    return this.classes.listAssignments(id);
  }

  @Roles('ADMIN')
  @Post('classes/:id/teaching-assignments')
  assignLecturer(
    @AdminId() id: string,
    @Body() body: AssignLecturerDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.classes.assignLecturer(id, body.lecturerId, body.teachingRole, user, this.users);
  }

  @Roles('ADMIN')
  @Put('classes/:id/responsible-lecturer')
  replaceResponsible(
    @AdminId() id: string,
    @Body() body: ReplaceResponsibleDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.classes.replaceResponsible(id, body.lecturerId, user, this.users);
  }

  @Roles('ADMIN')
  @Post('teaching-assignments/:id/end')
  @HttpCode(200)
  endAssignment(
    @AdminId() id: string,
    @Body() body: EndAssignmentDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.classes.endAssignment(id, body.reason, user);
  }

  @Roles('ADMIN')
  @Put('classes/:id/roster-delegation')
  setRosterDelegation(
    @AdminId() id: string,
    @Body() body: RosterDelegationDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.classes.setRosterDelegation(id, body.allowed, user);
  }

  @Post('classes/:id/roster')
  @HttpCode(200)
  @UseGuards(RosterUploadGuard)
  @UseInterceptors(RosterUploadInterceptor)
  importRoster(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: CurrentUser,
    @Headers('x-request-id') requestId?: string,
  ) {
    if (!file)
      throw new ApiError(400, 'validation_failed', 'Attach the roster as the part "file".');
    return this.rosterImport.importRoster(
      id,
      { name: file.originalname, buffer: file.buffer },
      user,
      this.policy,
      this.users,
      requestId,
    );
  }

  @Get('classes/:id/enrollments')
  listEnrollments(
    @Param('id') id: string,
    @Query() query: ListEnrollmentsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    checkId(id, user);
    return this.enrollments.listForClass(id, query, user, this.policy);
  }

  @Get('enrollments/:id')
  getEnrollment(@Param('id') id: string, @CurrentUser() user: CurrentUser) {
    checkId(id, user);
    return this.enrollments.get(id, user, this.policy);
  }

  @Post('enrollments/:id/status')
  @HttpCode(200)
  changeEnrollmentStatus(
    @Param('id') id: string,
    @Body() body: ChangeEnrollmentStatusDto,
    @CurrentUser() user: CurrentUser,
  ) {
    checkId(id, user);
    return this.enrollments.changeStatus(id, body.status, body.reason, user, this.policy);
  }
}
