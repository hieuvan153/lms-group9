import { Param, ParseUUIDPipe } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import { lowerCasePipe } from '../common/lower-case.js';

/**
 * A route id that is not a UUID answers 403, as an unknown id does (nothing can be probed). An id
 * in upper case is the same id: it enters in lower case.
 */
export const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }), lowerCasePipe);
