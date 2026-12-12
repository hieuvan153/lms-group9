import type { PipeTransform } from '@nestjs/common';

/**
 * `@Transform(lowerCase)`: a UUID is kept in its lower-case form, the one the database returns,
 * so that ids compare equal whatever the case they were sent in; other values pass.
 */
export const lowerCase = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.toLowerCase() : value;

/** The same for a route parameter (after `ParseUUIDPipe`): `Param(name, uuidPipe, lowerCasePipe)`. */
export const lowerCasePipe: PipeTransform<string, string> = {
  transform: (value) => value.toLowerCase(),
};
