import { describe, expect, it } from 'vitest';
import { assessment, midterm } from '../../test/assessment-fixtures';
import { isReady, publishReadiness } from './readiness';

function missing(items: ReturnType<typeof publishReadiness>): string[] {
  return items.filter((i) => !i.done).map((i) => i.label);
}

describe('publishReadiness', () => {
  it('AC-006-US2-03 names the opening and closing time, the duration and a question when they are missing', () => {
    const items = publishReadiness(
      assessment({ openAt: null, closeAt: null, durationMinutes: null, items: [] }),
    );

    expect(items.map((i) => i.label)).toEqual([
      'Opening and closing time',
      'Duration',
      'At least one question',
    ]);
    expect(missing(items)).toEqual([
      'Opening and closing time',
      'Duration',
      'At least one question',
    ]);
    expect(isReady(items)).toBe(false);
  });

  it('AC-006-US2-03 counts a closing time without an opening time as missing', () => {
    expect(missing(publishReadiness(assessment({ openAt: null })))).toEqual([
      'Opening and closing time',
    ]);
  });

  it('AC-006-US2-03 is complete for a ready quiz, without the two exam lines', () => {
    const items = publishReadiness(assessment());

    expect(items.map((i) => i.label)).not.toContain('Exam window');
    expect(items.map((i) => i.label)).not.toContain('Approved by the lead lecturer');
    expect(missing(items)).toEqual([]);
    expect(isReady(items)).toBe(true);
  });

  it('AC-006-US2-05 AC-006-US4-04 adds the exam window and the approval for a midterm or final exam', () => {
    const draft = publishReadiness(midterm({ examWindow: null }));
    expect(draft.map((i) => i.label)).toEqual([
      'Opening and closing time',
      'Duration',
      'At least one question',
      'Exam window',
      'Approved by the lead lecturer',
    ]);
    expect(missing(draft)).toEqual(['Exam window', 'Approved by the lead lecturer']);

    const approvedFinal = publishReadiness(midterm({ purpose: 'final', status: 'approved' }));
    expect(missing(approvedFinal)).toEqual([]);
    expect(isReady(approvedFinal)).toBe(true);
  });
});
