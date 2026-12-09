import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { formatDateTime } from '../../shared/ui/format';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import { resultSummary } from '../../test/result-fixtures';
import { reviewRequest } from '../../test/review-fixtures';
import type { ClassDetail } from '../classes/api';
import * as api from './api';
import { DecideReviewDialog } from './DecideReviewDialog';
import { ReviewRequestsTab } from './ReviewRequestsTab';

// The interfaces these tests fix (plan D9, tasks T022 and T023):
//   <DecideReviewDialog request onClose />       `request` is a ReviewRequest of the class list.
//   <ReviewRequestsTab />                        reads the ClassDetail from the outlet context.
// The dialog reads the attempt with `useAttemptResult(request.attemptId)` (feature 009) and sends
//   `useDecideReview().mutateAsync({ requestId, decision, note, itemMarks?, baseVersionNo? })`
// with `decision` `accepted` or `rejected`. The tab reads
//   `useClassReviewRequests(classId, status, page)` with `status` `open` | `accepted` | `rejected`
// or `undefined` for "All". Field names follow the design: the mark fields are labelled
// "Question n mark", the radios "Accept" / "Reject", the note "Decision note (required)".
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    useAttemptResult: vi.fn(),
    useDecideReview: vi.fn(),
    useClassReviewRequests: vi.fn(),
  };
});

const mockedUseAttemptResult = vi.mocked(api.useAttemptResult);
const mockedUseDecideReview = vi.mocked(api.useDecideReview);
const mockedUseClassReviewRequests = vi.mocked(api.useClassReviewRequests);

const mutateAsync = vi.fn();
const onClose = vi.fn();

/** Student One's attempt: marks 4, 3 and 0 of 4, 3 and 3; version 2 is the newest. */
function attemptResult(): api.AttemptResultDetail {
  return {
    attemptId: 'att-1',
    attemptNo: 1,
    attemptStatus: 'submitted',
    startedAt: '2026-12-08T01:00:00.000Z',
    finalizedAt: '2026-12-08T01:30:00.000Z',
    student: { id: 's1', studentCode: '20260001', fullName: 'Student One' },
    assessment: { id: 'as3', title: 'Week 2 test', classId: 'c1' },
    maxTotal: 10,
    counts: true,
    replaced: false,
    versions: [
      resultSummary({ id: 'r2', versionNo: 2, totalMarks: 7, basis: 'regrade' }),
      resultSummary({ id: 'r1', versionNo: 1, totalMarks: 7, basis: 'auto' }),
    ],
    items: [
      {
        assessmentItemId: 'item-1',
        position: 1,
        maxMark: 4,
        questionType: 'fill_blank',
        prompt: 'Name the first event of a sprint.',
        response: { selectedPosition: null, textAnswer: 'Sprint planning' },
        awardedMark: 4,
        acceptedAnswers: ['Sprint planning'],
        feedback: null,
        markingVersionNo: 1,
      },
      {
        assessmentItemId: 'item-2',
        position: 2,
        maxMark: 3,
        questionType: 'fill_blank',
        prompt: 'Name the team that builds the increment.',
        response: { selectedPosition: null, textAnswer: 'Developers' },
        awardedMark: 3,
        acceptedAnswers: ['Developers'],
        feedback: null,
        markingVersionNo: 1,
      },
      {
        assessmentItemId: 'item-3',
        position: 3,
        maxMark: 3,
        questionType: 'fill_blank',
        prompt: 'Short name of the normal form without transitive dependencies.',
        response: { selectedPosition: null, textAnswer: '3NF' },
        awardedMark: 0,
        acceptedAnswers: ['Third Normal Form'],
        feedback: null,
        markingVersionNo: 1,
      },
    ],
  };
}

function mockAttemptResult(): void {
  mockedUseAttemptResult.mockReturnValue({
    data: attemptResult(),
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useAttemptResult>);
}

function renderDialog(request: api.ReviewRequest = reviewRequest()): void {
  renderWithProviders(<DecideReviewDialog request={request} onClose={onClose} />);
}

function markField(position: number): HTMLInputElement {
  return screen.getByLabelText(`Question ${position} mark`) as HTMLInputElement;
}

function setMark(position: number, value: string): void {
  fireEvent.change(markField(position), { target: { value } });
}

function setNote(value: string): void {
  fireEvent.change(screen.getByLabelText(/Decision note/), { target: { value } });
}

function choose(name: 'Accept' | 'Reject'): void {
  fireEvent.click(screen.getByRole('radio', { name }));
}

function saveButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Save decision' });
}

function sentBody(): {
  requestId: string;
  decision: string;
  note: string;
  itemMarks?: { assessmentItemId: string; awardedMark: number }[];
  baseVersionNo?: number;
} {
  return mutateAsync.mock.calls[0][0];
}

describe('DecideReviewDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue({});
    mockedUseDecideReview.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useDecideReview>);
    mockAttemptResult();
  });

  it('AC-010-US2-02 shows every question with the answer, the key and the current mark; the mark fields are prefilled', () => {
    renderDialog(reviewRequest({ item: { assessmentItemId: 'item-3', position: 3 } }));

    expect(screen.getByRole('dialog', { name: 'Decide review request' })).toBeInTheDocument();
    expect(mockedUseAttemptResult).toHaveBeenCalledWith('att-1');
    expect(screen.getAllByText(/Sprint planning/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Developers/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3NF/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Third Normal Form/).length).toBeGreaterThan(0);
    expect(screen.getByText(/current: 4 \/ 4/)).toBeInTheDocument();
    expect(screen.getByText(/current: 0 \/ 3/)).toBeInTheDocument();
    expect(Number(markField(1).value)).toBe(4);
    expect(Number(markField(2).value)).toBe(3);
    expect(Number(markField(3).value)).toBe(0);
  });

  it('AC-010-US2-04 "Accept" needs a mark that differs and a note before "Save decision" is enabled', () => {
    renderDialog();

    setNote('The rubric allows a partial mark.');
    choose('Accept');
    expect(saveButton()).toBeDisabled();

    setMark(3, '2');
    choose('Accept');
    expect(saveButton()).toBeEnabled();

    setMark(3, '0');
    expect(saveButton()).toBeDisabled();

    setMark(3, '2');
    choose('Accept');
    setNote('   ');
    expect(saveButton()).toBeDisabled();
    setNote('Accepted.');
    expect(saveButton()).toBeEnabled();
  });

  it('AC-010-US2-05 a mark above the maximum or below 0 shows the message under the field and keeps "Save decision" disabled', () => {
    renderDialog();

    setNote('Partial mark for the second question.');
    setMark(2, '2');
    setMark(3, '4');
    choose('Accept');
    expect(screen.getByText('The mark must be between 0 and 3.')).toBeInTheDocument();
    expect(screen.queryByText('The mark must be between 0 and 4.')).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    setMark(3, '-1');
    expect(screen.getByText('The mark must be between 0 and 3.')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    setMark(3, '2.5');
    expect(screen.queryByText('The mark must be between 0 and 3.')).not.toBeInTheDocument();
    choose('Accept');
    expect(saveButton()).toBeEnabled();

    setMark(1, '5');
    expect(screen.getByText('The mark must be between 0 and 4.')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it('AC-010-US2-05 a mark with more than two decimal places shows a plain message under the field and keeps "Save decision" disabled', () => {
    renderDialog();

    setNote('Partial mark.');
    setMark(3, '2.555');
    choose('Accept');
    expect(screen.getByText('The mark can have at most two decimal places.')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    setMark(3, '2.55');
    expect(
      screen.queryByText('The mark can have at most two decimal places.'),
    ).not.toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
  });

  it('AC-010-US2-03 "Reject" needs only the note and sends no itemMarks and no baseVersionNo', async () => {
    renderDialog(reviewRequest({ id: 'rr-9' }));

    choose('Reject');
    expect(saveButton()).toBeDisabled();
    setNote('The key matches the textbook.');
    expect(saveButton()).toBeEnabled();
    setMark(3, '2');
    choose('Reject');
    fireEvent.click(saveButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    const body = sentBody();
    expect(body.requestId).toBe('rr-9');
    expect(body.decision).toBe('rejected');
    expect(body.note).toBe('The key matches the textbook.');
    expect(body.itemMarks).toBeUndefined();
    expect(body.baseVersionNo).toBeUndefined();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('AC-010-US2-02 "Accept" sends only the changed marks and baseVersionNo = the newest version shown', async () => {
    renderDialog(reviewRequest({ id: 'rr-9' }));

    setMark(3, '2');
    setNote('The abbreviation is accepted.');
    choose('Accept');
    fireEvent.click(saveButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    const body = sentBody();
    expect(body.requestId).toBe('rr-9');
    expect(body.decision).toBe('accepted');
    expect(body.note).toBe('The abbreviation is accepted.');
    expect(body.itemMarks).toEqual([{ assessmentItemId: 'item-3', awardedMark: 2 }]);
    expect(body.baseVersionNo).toBe(2);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('AC-010-US2-02 a 409 answer such as result_changed is shown inside the dialog, which stays open', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(409, 'result_changed', 'The result was changed. Reload the page.'),
    );
    renderDialog();

    setMark(3, '2');
    setNote('The abbreviation is accepted.');
    choose('Accept');
    fireEvent.click(saveButton());

    expect(await screen.findByText('The result was changed. Reload the page.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Decide review request' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('AC-010-US2-03 "Cancel" stands left of "Save decision" and closes the dialog without sending', () => {
    renderDialog();

    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(
      cancel.compareDocumentPosition(saveButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(cancel);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});

describe('ReviewRequestsTab', () => {
  const open = reviewRequest({
    id: 'rr1',
    attemptId: 'att-1',
    item: { assessmentItemId: 'item-3', position: 3 },
    reason: 'Please check whether the abbreviation earns the mark.',
    submittedAt: '2026-12-12T03:05:00.000Z',
  });
  const accepted = reviewRequest({
    id: 'rr2',
    attemptId: 'att-2',
    student: { id: 's2', studentCode: '20260002', fullName: 'Student Two' },
    item: null,
    reason: 'The total looks too low.',
    status: 'accepted',
    submittedAt: '2026-12-11T02:15:00.000Z',
    closedAt: '2026-12-11T04:20:00.000Z',
    decidedBy: { id: 'u-l1', fullName: 'Lecturer One' },
    decisionNote: 'Rubric allows a partial mark.',
    resultingVersionNo: 2,
  });

  function renderTab(options: { cls?: ClassDetail; rows?: api.ReviewRequest[] } = {}): void {
    const { cls = classDetail(), rows = [open, accepted] } = options;
    mockedUseClassReviewRequests.mockReturnValue({
      data: { items: rows, meta: { total: rows.length, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof api.useClassReviewRequests>);

    function ClassContext() {
      return <Outlet context={cls} />;
    }
    renderWithProviders(
      <Routes>
        <Route element={<ClassContext />}>
          <Route path="/classes/:classId/review-requests" element={<ReviewRequestsTab />} />
        </Route>
      </Routes>,
      { route: `/classes/${cls.id}/review-requests` },
    );
  }

  function rowOf(text: RegExp): HTMLElement {
    const row = screen.getByText(text).closest('tr');
    if (!row) {
      throw new Error(`No table row for ${String(text)}`);
    }
    return row;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue({});
    mockedUseDecideReview.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useDecideReview>);
    mockAttemptResult();
  });

  it('AC-010-US2-01 lists student, assessment, target, reason, time and state; the filter starts at "Open"', () => {
    renderTab();

    expect(mockedUseClassReviewRequests).toHaveBeenCalledWith('c1', 'open', 1);
    const first = rowOf(/Please check whether the abbreviation earns the mark\./);
    expect(within(first).getByText(/Student One/)).toBeInTheDocument();
    expect(within(first).getByText(/20260001/)).toBeInTheDocument();
    expect(within(first).getByText(/Week 2 test/)).toBeInTheDocument();
    expect(within(first).getByText(/Question 3/)).toBeInTheDocument();
    expect(
      within(first).getByText(new RegExp(formatDateTime('2026-12-12T03:05:00.000Z'))),
    ).toBeInTheDocument();
    expect(within(first).getByText('Open')).toBeInTheDocument();
    const second = rowOf(/The total looks too low\./);
    expect(within(second).getByText(/The whole result/)).toBeInTheDocument();
    expect(within(second).getByText('Accepted')).toBeInTheDocument();
  });

  it('AC-010-US2-01 the filter by state asks the list again for "Accepted", "Rejected" and "All"', async () => {
    renderTab();

    const filter = screen.getByLabelText(/Status|State/i);
    await userEvent.selectOptions(filter, 'Accepted');
    expect(mockedUseClassReviewRequests).toHaveBeenLastCalledWith('c1', 'accepted', 1);
    await userEvent.selectOptions(filter, 'Rejected');
    expect(mockedUseClassReviewRequests).toHaveBeenLastCalledWith('c1', 'rejected', 1);
    await userEvent.selectOptions(filter, 'All');
    expect(mockedUseClassReviewRequests).toHaveBeenLastCalledWith('c1', undefined, 1);
  });

  it('AC-010-US2-01 "Open attempt" leads to the result of the attempt', () => {
    renderTab();

    const link = within(rowOf(/Please check whether/)).getByRole('link', { name: /^Open attempt/ });
    expect(link).toHaveAttribute('href', '/classes/c1/attempts/att-1/result');
  });

  it('AC-010-US2-01 an empty list says "No review requests."', () => {
    renderTab({ rows: [] });

    expect(screen.getByText('No review requests.')).toBeInTheDocument();
  });

  it('AC-010-US2-06 the responsible lecturer has "Decide" on an open request, which opens the dialog', () => {
    renderTab({ cls: classDetail({ myRole: 'responsible' }) });

    expect(
      within(rowOf(/The total looks too low\./)).queryByRole('button', { name: 'Decide' }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(rowOf(/Please check whether/)).getByRole('button', { name: 'Decide' }));

    expect(screen.getByRole('dialog', { name: 'Decide review request' })).toBeInTheDocument();
    expect(mockedUseAttemptResult).toHaveBeenCalledWith('att-1');
  });

  it('AC-010-US2-06 the supporting lecturer reads the list and has no "Decide" button', () => {
    renderTab({ cls: classDetail({ myRole: 'supporting' }) });

    expect(screen.getAllByRole('link', { name: /^Open attempt/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Decide' })).not.toBeInTheDocument();
  });
});
