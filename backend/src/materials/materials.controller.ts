import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { MaterialActor } from './materials-access.js';
import type { MaterialActor as User } from './materials-access.js';
import { MaterialsGuard, MaterialUploadGuard } from './materials.guard.js';
import { MaterialsService } from './materials.service.js';
import { MaterialUploadInterceptor } from './upload.interceptor.js';
import {
  CreateMaterialDto,
  ListMaterialsDto,
  PlaceMaterialDto,
  PublishMaterialDto,
  SwitchVersionDto,
  UpdatePublicationDto,
  UploadVersionDto,
} from './dto/materials.dto.js';

@Controller()
@UseGuards(MaterialsGuard)
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}
  @Get('courses/:courseId/materials')
  list(
    @Param('courseId', ParseUUIDPipe) id: string,
    @Query() query: ListMaterialsDto,
    @MaterialActor() user: User,
  ) {
    return this.materials.listForCourse(id, user, query);
  }
  @Post('courses/:courseId/materials')
  @UseGuards(MaterialUploadGuard)
  @UseInterceptors(MaterialUploadInterceptor)
  create(
    @Param('courseId', ParseUUIDPipe) id: string,
    @Body() dto: CreateMaterialDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @MaterialActor() user: User,
  ) {
    return this.materials.createMaterial(id, dto, file, user);
  }
  @Get('materials/:materialId')
  get(@Param('materialId', ParseUUIDPipe) id: string, @MaterialActor() user: User) {
    return this.materials.getMaterial(id, user);
  }
  @Post('materials/:materialId/versions')
  @UseGuards(MaterialUploadGuard)
  @UseInterceptors(MaterialUploadInterceptor)
  upload(
    @Param('materialId', ParseUUIDPipe) id: string,
    @Body() dto: UploadVersionDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @MaterialActor() user: User,
  ) {
    return this.materials.addVersion(id, dto, file, user);
  }
  @Get('material-versions/:versionId/file')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  versionFile(
    @Param('versionId', ParseUUIDPipe) id: string,
    @Query('download') download: string,
    @MaterialActor() user: User,
  ) {
    return this.materials.openVersionFile(id, user, download === '1');
  }
  @Get('classes/:classId/publications')
  listClass(@Param('classId', ParseUUIDPipe) id: string, @MaterialActor() user: User) {
    return this.materials.listForClass(id, user);
  }
  @Post('classes/:classId/placements')
  place(
    @Param('classId', ParseUUIDPipe) id: string,
    @Body() dto: PlaceMaterialDto,
    @MaterialActor() user: User,
  ) {
    return this.materials.place(id, dto, user);
  }
  @Post('classes/:classId/publications')
  async publish(
    @Param('classId', ParseUUIDPipe) id: string,
    @Body() dto: PublishMaterialDto,
    @MaterialActor() user: User,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.materials.publish(id, dto, user);
    response.status(result.created ? 201 : 200);
    return result.publication;
  }
  @Get('publications/:publicationId')
  publication(@Param('publicationId', ParseUUIDPipe) id: string, @MaterialActor() user: User) {
    return this.materials.getPublication(id, user);
  }
  @Patch('publications/:publicationId')
  update(
    @Param('publicationId', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePublicationDto,
    @MaterialActor() user: User,
  ) {
    return this.materials.updatePublication(id, dto, user);
  }
  @Put('publications/:publicationId/version')
  switch(
    @Param('publicationId', ParseUUIDPipe) id: string,
    @Body() dto: SwitchVersionDto,
    @MaterialActor() user: User,
  ) {
    return this.materials.switchVersion(id, dto, user);
  }
  @Post('publications/:publicationId/hide')
  async hide(
    @Param('publicationId', ParseUUIDPipe) id: string,
    @MaterialActor() user: User,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.status(200);
    return this.materials.setHidden(id, user, true);
  }
  @Post('publications/:publicationId/show')
  async show(
    @Param('publicationId', ParseUUIDPipe) id: string,
    @MaterialActor() user: User,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.status(200);
    return this.materials.setHidden(id, user, false);
  }
  @Get('publications/:publicationId/history')
  history(@Param('publicationId', ParseUUIDPipe) id: string, @MaterialActor() user: User) {
    return this.materials.history(id, user);
  }
  @Get('publications/:publicationId/file')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  file(
    @Param('publicationId', ParseUUIDPipe) id: string,
    @Query('download') download: string,
    @MaterialActor() user: User,
  ) {
    return this.materials.openFile(id, user, download === '1');
  }
}
