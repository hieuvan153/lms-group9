import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { notFound } from '../common/api-error.js';
import { PageQueryDto } from '../common/pagination.js';
import { CoursesService } from './courses.service.js';
import {
  CreateCourseDto,
  CreateTermDto,
  ListCoursesDto,
  UpdateCourseDto,
  UpdateTermDto,
} from './dto/catalog.dto.js';
import { TermsService } from './terms.service.js';

/** Admin-only routes answer 404 for an id that is not a UUID, as for an unknown one. */
const Id = () => Param('id', new ParseUUIDPipe({ exceptionFactory: () => notFound() }));

/** `CoursesController` of contracts/api.md (US-1.1). */
@Roles('ADMIN')
@Controller('courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Get()
  list(@Query() query: ListCoursesDto) {
    return this.courses.list(query);
  }

  @Post()
  create(@Body() body: CreateCourseDto) {
    return this.courses.create(body);
  }

  @Patch(':id')
  update(@Id() id: string, @Body() body: UpdateCourseDto) {
    return this.courses.update(id, body);
  }

  @Post(':id/archive')
  @HttpCode(200)
  archive(@Id() id: string) {
    return this.courses.archive(id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Id() id: string): Promise<void> {
    await this.courses.remove(id);
  }
}

/** `TermsController` of contracts/api.md (US-1.1). */
@Roles('ADMIN')
@Controller('terms')
export class TermsController {
  constructor(private readonly terms: TermsService) {}

  @Get()
  list(@Query() query: PageQueryDto) {
    return this.terms.list(query);
  }

  @Post()
  create(@Body() body: CreateTermDto) {
    return this.terms.create(body);
  }

  @Patch(':id')
  update(@Id() id: string, @Body() body: UpdateTermDto) {
    return this.terms.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Id() id: string): Promise<void> {
    await this.terms.remove(id);
  }
}
