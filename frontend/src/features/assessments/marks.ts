/** Marks with at most two decimals and no trailing zeros: 5, 2.5, 1,284.25. */
export function formatMarks(marks: number): string {
  return marks.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** The totals line of an assessment (FR-008): "3 questions, 5 marks". */
export function totalsText(itemCount: number, maxTotal: number): string {
  const questions = `${itemCount} ${itemCount === 1 ? 'question' : 'questions'}`;
  const marks = `${formatMarks(maxTotal)} ${maxTotal === 1 ? 'mark' : 'marks'}`;
  return `${questions}, ${marks}`;
}

/** The marks of an item as typed: greater than 0, at most 9999.99, at most two decimals. */
export function parseMarks(text: string): number | null {
  const value = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return null;
  }
  const n = Number(value);
  return n > 0 && n <= 9999.99 ? n : null;
}

export const MARKS_MESSAGE = 'Enter marks above 0, at most 9999.99, with at most two decimals.';
