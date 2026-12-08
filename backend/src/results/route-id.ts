import { Param, ParseUUIDPipe } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';

/** A route id that is not a UUID answers 403, as an unknown id does (nothing can be probed). */
export const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }));
