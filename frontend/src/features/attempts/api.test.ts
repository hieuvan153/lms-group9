import { afterEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { answersEqual, fetchMyAssessments, type StudentAssessment } from './api';

function makeAssessment(id: string): StudentAssessment {
  return {
    id,
    title: `Assessment ${id}`,
    instructions: null,
    class: { id: 'c1', classCode: 'SE101-A', courseTitle: 'SE' },
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: '2026-11-28T08:00:00.000Z',
    closeAt: '2026-11-29T08:00:00.000Z',
    durationMinutes: 20,
    scorePolicy: 'highest',
    attemptsAllowed: 3,
    attemptsUsed: 0,
    attemptsLeft: 3,
    state: 'open',
    inProgressAttempt: null,
    lastAttempt: null,
  };
}

describe('attempts api helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC-007-US4-01 fetches all pages of /me/assessments using limit=100 and meta.total', async () => {
    const getSpy = vi
      .spyOn(http, 'get')
      .mockResolvedValueOnce({
        data: [makeAssessment('a1'), makeAssessment('a2')],
        meta: { total: 3, page: 1, limit: 2 },
      })
      .mockResolvedValueOnce({
        data: [makeAssessment('a3')],
        meta: { total: 3, page: 2, limit: 2 },
      });

    const result = await fetchMyAssessments({ classId: 'c1' });

    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(getSpy).toHaveBeenNthCalledWith(1, '/me/assessments?classId=c1&page=1&limit=100');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/me/assessments?classId=c1&page=2&limit=100');
    expect(result.data.map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
  });

  it('AC-007-US2-10 compares single_choice by selectedOptionId even when selectedOptionIds is []', () => {
    expect(
      answersEqual(
        'single_choice',
        { selectedOptionId: 'opt-a', textAnswer: null, selectedOptionIds: [] },
        { selectedOptionId: 'opt-b', textAnswer: null, selectedOptionIds: [] },
      ),
    ).toBe(false);

    expect(
      answersEqual(
        'multiple_choice',
        { selectedOptionIds: ['opt-1', 'opt-2'] },
        { selectedOptionIds: ['opt-2', 'opt-1'] },
      ),
    ).toBe(true);
  });
});
