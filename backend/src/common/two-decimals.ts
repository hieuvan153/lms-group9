import { ValidateBy, type ValidationOptions } from 'class-validator';

/**
 * A finite number with at most two decimal places. The `maxDecimalPlaces` option of
 * class-validator throws on a number written in exponent notation (`1e-7`), which became a 500;
 * this check compares the number with itself rounded to hundredths instead.
 */
export const hasAtMostTwoDecimals = (value: unknown): boolean =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  Math.abs(Math.round(value * 100) - value * 100) < 1e-9;

/**
 * `@AtMostTwoDecimals()`: a number with at most two decimal places. Pair it with `@IsNumber()`,
 * which refuses what is not a number; this decorator then leaves such a value to it.
 */
export const AtMostTwoDecimals = (options?: ValidationOptions) =>
  ValidateBy(
    {
      name: 'atMostTwoDecimals',
      validator: {
        validate: (value) => typeof value !== 'number' || hasAtMostTwoDecimals(value),
        defaultMessage: () => '$property must not have more than 2 decimal places',
      },
    },
    options,
  );
