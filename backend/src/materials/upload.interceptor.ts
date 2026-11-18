import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Request } from 'express';
import { catchError, concatMap } from 'rxjs';
import { ApiError, notAllowed, unprocessable } from '../common/api-error.js';
import type { MaterialsRequest } from './materials-access.js';
import { isAllowed } from './file-types.js';
@Injectable()
export class MaterialUploadInterceptor implements NestInterceptor {
  constructor(private readonly config: ConfigService) {}
  async intercept(context: ExecutionContext, next: CallHandler) {
    const directory = resolve(this.config.getOrThrow<string>('FILES_DIR'), 'tmp');
    await mkdir(directory, { recursive: true });
    const allowed = this.config.getOrThrow<string>('MATERIAL_ALLOWED_EXTENSIONS').split(',');
    const interceptor = new (FileInterceptor('file', {
      storage: diskStorage({
        destination: directory,
        filename: (_request, _file, callback) => callback(null, randomUUID()),
      }),
      limits: {
        fileSize: this.config.getOrThrow<number>('MATERIAL_MAX_BYTES'),
        files: 1,
        fieldSize: 8192,
      },
      fileFilter: (request, file, callback) => {
        if (
          (request as MaterialsRequest).materialUploadScope === 'admin' &&
          request.body.category !== 'syllabus'
        ) {
          return callback(notAllowed(), false);
        }
        const decoded = Buffer.from(file.originalname, 'latin1').toString('utf8');
        if (!decoded.includes('\uFFFD')) file.originalname = decoded;
        if (
          file.originalname.length > 255 ||
          /[\r\n]/.test(file.originalname) ||
          file.originalname.includes('\0')
        )
          return callback(
            new ApiError(400, 'validation_failed', 'The file name is invalid.'),
            false,
          );
        if (!isAllowed(file.originalname, allowed))
          return callback(
            unprocessable('file_type_not_allowed', 'This file type is not allowed.'),
            false,
          );
        callback(null, true);
      },
    }))();
    const result = await interceptor.intercept(context, next);
    const cleanup = async () => {
      const file = context.switchToHttp().getRequest<Request>().file;
      if (file) await rm(file.path, { force: true });
    };
    return result.pipe(
      concatMap(async (data: unknown) => {
        await cleanup();
        return data;
      }),
      catchError(async (error: unknown) => {
        await cleanup();
        throw error;
      }),
    );
  }
}
