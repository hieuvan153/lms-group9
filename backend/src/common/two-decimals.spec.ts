import { describe, expect, it } from '@jest/globals';
import { hasAtMostTwoDecimals } from './two-decimals.js';

describe('hasAtMostTwoDecimals', () => {
  it('accepts a number with at most two decimal places, also one that floating point holds inexactly', () => {
    for (const value of [0, 1, 2.5, 1.25, 0.29, 0.07, 1.1, 9999.99, 1e2, 1.5e1]) {
      expect({ value, ok: hasAtMostTwoDecimals(value) }).toEqual({ value, ok: true });
    }
  });

  it('refuses three decimal places, also in exponent notation, without throwing', () => {
    for (const value of [1.001, 1.234, 0.005, 1e-7, 1.5e-3, 123456.0001]) {
      expect({ value, ok: hasAtMostTwoDecimals(value) }).toEqual({ value, ok: false });
    }
  });

  it('refuses what is not a finite number', () => {
    for (const value of [Number.NaN, Infinity, -Infinity, '2', null, undefined]) {
      expect(hasAtMostTwoDecimals(value)).toBe(false);
    }
  });
});
