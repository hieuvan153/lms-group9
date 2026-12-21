import { Param, ParseUUIDPipe } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';

export const ResourceId = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }));
