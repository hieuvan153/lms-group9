/** `@Transform(trim)`: a string loses its leading and trailing spaces; other values pass. */
export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
