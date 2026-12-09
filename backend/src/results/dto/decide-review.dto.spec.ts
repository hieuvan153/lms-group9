import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DecideReviewDto } from './decide-review.dto.js';
import { ListReviewRequestsDto } from './list-review-requests.dto.js';
import { RequestReviewDto } from './request-review.dto.js';

type Dto = new () => object;
async function messages(type: Dto, plain: object): Promise<string[]> {
  const errors = await validate(plainToInstance(type, plain), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...(error.children ?? []).flatMap((child) =>
      (child.children ?? []).flatMap((leaf) => Object.values(leaf.constraints ?? {})),
    ),
  ]);
}

const ITEM = '0193c5d0-0000-7000-8000-000000000001';
const mark = (awardedMark: unknown, assessmentItemId: unknown = ITEM) => ({
  assessmentItemId,
  awardedMark,
});
const accepted = { decision: 'accepted', note: 'Ok', itemMarks: [mark(2)], baseVersionNo: 1 };
const rejected = { decision: 'rejected', note: 'No' };

describe('DecideReviewDto (feature 010, T019)', () => {
  it('AC-010-US2-02 an acceptance with a mark and the version, and a rejection with a note only, are valid', async () => {
    await expect(messages(DecideReviewDto, accepted)).resolves.toEqual([]);
    await expect(messages(DecideReviewDto, rejected)).resolves.toEqual([]);
    await expect(
      messages(DecideReviewDto, {
        ...accepted,
        itemMarks: [mark(0), mark(1.25, ITEM.slice(0, -1) + '2')],
      }),
    ).resolves.toEqual([]);
  });

  it('AC-010-US2-04 an acceptance needs a non-empty list of marks and a version of at least 1', async () => {
    const withoutMarks = { ...accepted, itemMarks: undefined };
    const withoutVersion = { ...accepted, baseVersionNo: undefined };
    for (const body of [
      withoutMarks,
      { ...accepted, itemMarks: [] },
      withoutVersion,
      { ...accepted, baseVersionNo: 0 },
      { ...accepted, baseVersionNo: 1.5 },
    ]) {
      expect((await messages(DecideReviewDto, body)).length).toBeGreaterThan(0);
    }
  });

  it('AC-010-US2-04 a rejection carries neither marks nor a version', async () => {
    for (const body of [
      { ...rejected, itemMarks: [mark(2)] },
      { ...rejected, baseVersionNo: 1 },
    ]) {
      expect((await messages(DecideReviewDto, body)).length).toBeGreaterThan(0);
    }
  });

  it('AC-010-US2-04 the note is required, trimmed and at most 2,000 characters', async () => {
    const withoutNote = { ...rejected, note: undefined };
    for (const body of [
      withoutNote,
      { ...rejected, note: '   ' },
      { ...rejected, note: 'a'.repeat(2001) },
    ]) {
      expect((await messages(DecideReviewDto, body)).length).toBeGreaterThan(0);
    }
    await expect(
      messages(DecideReviewDto, { ...rejected, note: 'a'.repeat(2000) }),
    ).resolves.toEqual([]);
    expect(plainToInstance(DecideReviewDto, { ...rejected, note: '  Ok  ' }).note).toBe('Ok');
  });

  it('AC-010-US2-04 AC-010-US2-05 a mark is a number from 0 with at most two decimals and each question appears once', async () => {
    for (const awardedMark of [-1, 1.001, 1e-7, '2', null, Number.NaN, 10_000]) {
      const body = { ...accepted, itemMarks: [mark(awardedMark)] };
      expect({ awardedMark, bad: (await messages(DecideReviewDto, body)).length > 0 }).toEqual({
        awardedMark,
        bad: true,
      });
    }
    for (const body of [
      { ...accepted, itemMarks: [mark(1), mark(2)] },
      { ...accepted, itemMarks: [mark(1, 'not-a-uuid')] },
      { ...accepted, decision: 'maybe' },
    ]) {
      expect((await messages(DecideReviewDto, body)).length).toBeGreaterThan(0);
    }
  });
});

describe('RequestReviewDto and ListReviewRequestsDto (feature 010, T010, T019)', () => {
  it('AC-010-US1-05 the reason is trimmed, 1 to 2,000 characters; the item is an optional UUID', async () => {
    await expect(messages(RequestReviewDto, { reason: 'Please check.' })).resolves.toEqual([]);
    await expect(
      messages(RequestReviewDto, { reason: 'a'.repeat(2000), assessmentItemId: ITEM }),
    ).resolves.toEqual([]);
    for (const body of [
      {},
      { reason: '   ' },
      { reason: 'a'.repeat(2001) },
      { reason: 7 },
      { reason: 'Fine', assessmentItemId: 'nope' },
    ]) {
      expect((await messages(RequestReviewDto, body)).length).toBeGreaterThan(0);
    }
    expect(plainToInstance(RequestReviewDto, { reason: '  Ok ' }).reason).toBe('Ok');
  });

  it('AC-010-US2-01 the list filter takes open, accepted and rejected only', async () => {
    for (const status of ['open', 'accepted', 'rejected', undefined]) {
      await expect(messages(ListReviewRequestsDto, { status })).resolves.toEqual([]);
    }
    expect((await messages(ListReviewRequestsDto, { status: 'withdrawn' })).length).toBeGreaterThan(
      0,
    );
  });
});
