import {
  Injectable,
  StreamableFile,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { map } from 'rxjs';

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler<unknown>) {
    return next
      .handle()
      .pipe(
        map((data) =>
          data === undefined || data instanceof StreamableFile
            ? data
            : { success: true, data, error: null },
        ),
      );
  }
}
