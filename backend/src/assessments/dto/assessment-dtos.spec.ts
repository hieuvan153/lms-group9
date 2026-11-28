import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AddAssessmentItemDto } from './add-assessment-item.dto.js';
import { attemptRuleErrors, CreateAssessmentDto, settingsErrors } from './create-assessment.dto.js';
import { ReorderAssessmentItemsDto } from './reorder-assessment-items.dto.js';
import { UpdateAssessmentDto } from './update-assessment.dto.js';

type Dto = new () => object;
async function messages(type: Dto, plain: object): Promise<string[]> {
  const errors = await validate(plainToInstance(type, plain), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((error) => Object.values(error.constraints ?? {}));
}

const base = { title: 'Quiz', kind: 'practice', purpose: 'weekly_quiz' };

describe('assessment DTOs', () => {
  it('AC-006-US1-01 a create request with title, kind and purpose only gets 1 attempt and the score rule highest', async () => {
    await expect(messages(CreateAssessmentDto, base)).resolves.toEqual([]);
    const dto = plainToInstance(CreateAssessmentDto, base);
    expect(dto).toMatchObject({ maxAttempts: 1, scorePolicy: 'highest' });
  });

  it('AC-006-US1-07 the closing time must be after the opening time', async () => {
    const times = { openAt: '2026-12-01T08:00:00+07:00', closeAt: '2026-12-01T01:00:00Z' };
    await expect(messages(CreateAssessmentDto, { ...base, ...times })).resolves.toEqual([
      'The closing time must be after the opening time.',
    ]);
    const later = { ...times, closeAt: '2026-12-01T01:00:01Z' };
    await expect(messages(CreateAssessmentDto, { ...base, ...later })).resolves.toEqual([]);
    await expect(
      messages(CreateAssessmentDto, { ...base, openAt: '2026-12-01T08:00:00' }),
    ).resolves.not.toEqual([]);
  });

  it('AC-006-US1-07 a midterm or final exam must be of kind assessed', async () => {
    for (const purpose of ['midterm', 'final']) {
      await expect(messages(CreateAssessmentDto, { ...base, purpose })).resolves.toEqual([
        'A midterm or final exam must be of kind assessed.',
      ]);
      await expect(
        messages(CreateAssessmentDto, { ...base, purpose, kind: 'assessed' }),
      ).resolves.toEqual([]);
    }
  });

  it('AC-006-US1-08 an assessed activity allows one attempt', async () => {
    const assessed = { ...base, kind: 'assessed', maxAttempts: 2 };
    const [message] = await messages(CreateAssessmentDto, assessed);
    expect(message).toMatch(/allow one attempt\. A further attempt needs an approved exception\./);
    expect(attemptRuleErrors('assessed', 1, 'latest')).toEqual([]);
  });

  it('AC-006-US1-12 a practice assessment takes the highest score and keeps 1 to 100 attempts', async () => {
    await expect(
      messages(CreateAssessmentDto, { ...base, scorePolicy: 'latest' }),
    ).resolves.toEqual(['The highest score of a practice assessment counts.']);
    await expect(messages(CreateAssessmentDto, { ...base, maxAttempts: 100 })).resolves.toEqual([]);
    await expect(messages(CreateAssessmentDto, { ...base, maxAttempts: 101 })).resolves.toEqual([
      'The number of attempts must be between 1 and 100.',
    ]);
  });

  it('AC-006-US1-08 AC-006-US1-12 settingsErrors checks a merged row with stored dates', () => {
    const row = {
      kind: 'assessed' as const,
      purpose: 'weekly_quiz' as const,
      openAt: new Date('2026-12-01T08:00:00Z'),
      closeAt: new Date('2026-12-01T08:00:00Z'),
      maxAttempts: 3,
      scorePolicy: 'highest' as const,
    };
    expect(settingsErrors(row)).toHaveLength(2);
    expect(settingsErrors({ ...row, closeAt: null, maxAttempts: 1 })).toEqual([]);
  });

  it('AC-006-US1-11 an update may send any setting alone, and null clears times, duration and instructions', async () => {
    await expect(messages(UpdateAssessmentDto, { kind: 'assessed' })).resolves.toEqual([]);
    await expect(
      messages(UpdateAssessmentDto, {
        openAt: null,
        closeAt: null,
        durationMinutes: null,
        instructions: null,
      }),
    ).resolves.toEqual([]);
    await expect(messages(UpdateAssessmentDto, { title: null })).resolves.not.toEqual([]);
    await expect(messages(UpdateAssessmentDto, { durationMinutes: 601 })).resolves.toEqual([
      'The duration must be between 1 and 600 minutes.',
    ]);
  });

  it('AC-006-US1-07 marks are greater than 0, at most 9999.99 and have at most two decimals', async () => {
    const id = '0193c3a0-0000-7000-8000-000000000000';
    for (const maxMark of [0.01, 2, 9999.99]) {
      await expect(
        messages(AddAssessmentItemDto, { questionVersionId: id, maxMark }),
      ).resolves.toEqual([]);
    }
    for (const maxMark of [0, -1, 1.234, 10000]) {
      await expect(
        messages(AddAssessmentItemDto, { questionVersionId: id, maxMark }),
      ).resolves.not.toEqual([]);
    }
  });

  it('AC-006-US1-14 a new order names at least one item and none twice', async () => {
    const a = '0193c3a0-0000-7000-8000-000000000001';
    const b = '0193c3a0-0000-7000-8000-000000000002';
    await expect(messages(ReorderAssessmentItemsDto, { itemIds: [b, a] })).resolves.toEqual([]);
    await expect(messages(ReorderAssessmentItemsDto, { itemIds: [] })).resolves.not.toEqual([]);
    await expect(messages(ReorderAssessmentItemsDto, { itemIds: [a, a] })).resolves.not.toEqual([]);
  });
});
