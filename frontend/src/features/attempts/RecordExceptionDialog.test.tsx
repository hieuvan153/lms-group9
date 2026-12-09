import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { renderWithProviders } from '../../test/render';
import * as api from './api';
import { RecordExceptionDialog } from './RecordExceptionDialog';

// The interface these tests fix (plan D9, tasks T048 and T049):
//   <RecordExceptionDialog assessmentId classStatus cancelAttemptId onClose />
//   `classStatus` = `status` of the ClassDetail of the class page ('draft' | 'active' | 'closed');
//   `cancelAttemptId` = the `?cancel=<attemptId>` of the address (read by the page), or null.
// The dialog reads the attempts of the assessment with `useAssessmentAttempts(assessmentId)`
// (rows of GET /api/assessments/:assessmentId/results: `attemptId`, `attemptNo`, `attemptStatus`,
// `student`) and sends `useRecordException(assessmentId).mutateAsync(body)`. The controls follow
// docs/design/prototype/sprint3-prototype.html: "Exception type", "Student code", "Extra minutes",
// "Score rule", "Effective from" / "Effective until", "Replaces attempt", "Reason (required)",
// buttons "Cancel" and "Record exception".
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useAssessmentAttempts: vi.fn(), useRecordException: vi.fn() };
});

const mockedUseAssessmentAttempts = vi.mocked(api.useAssessmentAttempts);
const mockedUseRecordException = vi.mocked(api.useRecordException);
const mutateAsync = vi.fn();
const onClose = vi.fn();

const STUDENT_ONE = { id: 's1', studentCode: '20260001', fullName: 'Student One' };
const STUDENT_TWO = { id: 's2', studentCode: '20260002', fullName: 'Student Two' };

function attemptRow(
  attemptId: string,
  attemptNo: number,
  attemptStatus: string,
  student: typeof STUDENT_ONE,
) {
  return {
    attemptId,
    attemptNo,
    attemptStatus,
    student,
    finalizedAt: attemptStatus === 'in_progress' ? null : '2026-12-08T01:30:00.000Z',
  };
}

// Student One: submitted 1, auto-submitted 2, cancelled 3. Student Two: submitted 1, in progress 2.
const ROWS = [
  attemptRow('att-1', 1, 'submitted', STUDENT_ONE),
  attemptRow('att-2', 2, 'auto_submitted', STUDENT_ONE),
  attemptRow('att-3', 3, 'cancelled', STUDENT_ONE),
  attemptRow('att-4', 1, 'submitted', STUDENT_TWO),
  attemptRow('att-5', 2, 'in_progress', STUDENT_TWO),
];

/** A whole number that stands alone, so that "1" does not match "12" or "2026". */
function numberIn(n: number): RegExp {
  return new RegExp(`(?<!\\d)${n}(?!\\d)`);
}

/** The attempts offered by "Replaces attempt": the options that name an attempt number. */
function offeredAttempts(): { option: HTMLOptionElement; no: number }[] {
  const options = within(screen.getByLabelText(/Replaces attempt/)).getAllByRole(
    'option',
  ) as HTMLOptionElement[];
  return options.flatMap((option) => {
    // A date and time such as 2026-12-08 08:30:00 is not an attempt number.
    const text = (option.textContent ?? '').replace(/\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?/g, '');
    const found = /(?<!\d)(\d{1,2})(?!\d)/.exec(text);
    return found ? [{ option, no: Number(found[1]) }] : [];
  });
}

function renderDialog(
  options: { classStatus?: 'draft' | 'active' | 'closed'; cancelAttemptId?: string | null } = {},
): void {
  renderWithProviders(
    <RecordExceptionDialog
      assessmentId="as3"
      classStatus={options.classStatus ?? 'active'}
      cancelAttemptId={options.cancelAttemptId ?? null}
      onClose={onClose}
    />,
  );
}

function dialog(): HTMLElement {
  return screen.getByRole('dialog', { name: 'Record exception' });
}

function recordButton(): HTMLElement {
  return within(dialog()).getByRole('button', { name: /^Record/ });
}

async function chooseType(
  label: 'Time extension' | 'Extra attempt' | 'Cancellation',
): Promise<void> {
  await userEvent.selectOptions(screen.getByLabelText('Exception type'), label);
}

function fill(label: string | RegExp, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** The keys of the body that carry a value. */
function sentKeys(): string[] {
  const body = mutateAsync.mock.calls[0][0] as Record<string, unknown>;
  return Object.entries(body)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key)
    .sort();
}

function sentBody(): Record<string, unknown> {
  return mutateAsync.mock.calls[0][0] as Record<string, unknown>;
}

async function fillValidExtension(): Promise<void> {
  fill('Student code', '20260002');
  fill(/Extra minutes/, '15');
  fill(/Reason/, 'Network failure during the test.');
}

async function fillValidExtraAttempt(): Promise<void> {
  await chooseType('Extra attempt');
  fill('Student code', '20260001');
  await userEvent.selectOptions(screen.getByLabelText('Score rule'), 'Latest');
  fill(/Reason/, 'Medical certificate.');
}

describe('RecordExceptionDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue({});
    mockedUseRecordException.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useRecordException>);
    mockedUseAssessmentAttempts.mockReturnValue({
      data: ROWS,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof api.useAssessmentAttempts>);
  });

  it('AC-010-US4-01 an active class offers the three types; a time extension asks for the student code and the minutes', () => {
    renderDialog();

    const options = within(screen.getByLabelText('Exception type'))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual(['Time extension', 'Extra attempt', 'Cancellation']);
    expect(mockedUseAssessmentAttempts).toHaveBeenCalledWith('as3');

    expect(screen.getByLabelText('Student code')).toBeInTheDocument();
    expect(screen.getByLabelText(/Extra minutes/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Reason/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Score rule')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Effective from/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Replaces attempt/)).not.toBeInTheDocument();
  });

  it('AC-010-US4-04 an extra attempt asks for the student code, the score rule, the optional window and "Replaces attempt"', async () => {
    renderDialog();

    await chooseType('Extra attempt');

    expect(screen.getByLabelText('Student code')).toBeInTheDocument();
    expect(screen.getByLabelText('Score rule')).toBeInTheDocument();
    expect(screen.getByLabelText(/Effective from/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Effective until/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Replaces attempt/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Extra minutes/)).not.toBeInTheDocument();
    expect(
      within(screen.getByLabelText('Score rule'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(expect.arrayContaining(['Highest', 'Latest']));
  });

  it('AC-010-US4-09 a cancellation has no student code; it shows the student and the number of the attempt of the address', () => {
    renderDialog({ cancelAttemptId: 'att-2' });

    expect(screen.getByLabelText('Exception type')).toHaveDisplayValue('Cancellation');
    expect(screen.queryByLabelText('Student code')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Extra minutes/)).not.toBeInTheDocument();
    expect(within(dialog()).getAllByText(/Student One/).length).toBeGreaterThan(0);
    expect(within(dialog()).getAllByText(numberIn(2)).length).toBeGreaterThan(0);
    expect(within(dialog()).queryByText(numberIn(1))).not.toBeInTheDocument();
    expect(within(dialog()).queryByText(numberIn(3))).not.toBeInTheDocument();
  });

  it('AC-010-US4-09 the confirmation text of a cancellation is shown', () => {
    renderDialog({ cancelAttemptId: 'att-2' });

    expect(
      screen.getByText('The attempt still counts as used. A retake needs an extra attempt.'),
    ).toBeInTheDocument();
  });

  it('AC-010-US4-09 a cancellation sends the type, the attemptId of the address and the reason', async () => {
    renderDialog({ cancelAttemptId: 'att-2' });

    expect(recordButton()).toBeDisabled();
    fill(/Reason/, 'Cheating was proven.');
    expect(recordButton()).toBeEnabled();
    fireEvent.click(recordButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentKeys()).toEqual(['attemptId', 'reason', 'type']);
    expect(sentBody()).toMatchObject({
      type: 'cancellation',
      attemptId: 'att-2',
      reason: 'Cheating was proven.',
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('AC-010-US4-18 a closed class offers only "Cancellation"', () => {
    renderDialog({ classStatus: 'closed', cancelAttemptId: 'att-1' });

    const options = within(screen.getByLabelText('Exception type'))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual(['Cancellation']);
    expect(screen.queryByLabelText('Student code')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Extra minutes/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Score rule')).not.toBeInTheDocument();
  });

  it('AC-010-US4-01 a time extension sends only the type, the student code, the minutes and the reason', async () => {
    renderDialog();

    await fillValidExtension();
    fireEvent.click(recordButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentKeys()).toEqual(['extraMinutes', 'reason', 'studentCode', 'type']);
    expect(sentBody()).toMatchObject({
      type: 'time_extension',
      studentCode: '20260002',
      extraMinutes: 15,
      reason: 'Network failure during the test.',
    });
    expect(sentBody().extraMinutes).toBe(15);
  });

  it('AC-010-US4-12 "Record" stays disabled without a reason, without a student code and with minutes outside 1 to 600', async () => {
    renderDialog();

    await fillValidExtension();
    expect(recordButton()).toBeEnabled();

    fill(/Reason/, '   ');
    expect(recordButton()).toBeDisabled();
    fill(/Reason/, 'Network failure during the test.');
    expect(recordButton()).toBeEnabled();

    fill('Student code', '');
    expect(recordButton()).toBeDisabled();
    fill('Student code', '20260002');

    for (const minutes of ['0', '601', '-5', '']) {
      fill(/Extra minutes/, minutes);
      expect(recordButton()).toBeDisabled();
    }
    for (const minutes of ['1', '600']) {
      fill(/Extra minutes/, minutes);
      expect(recordButton()).toBeEnabled();
    }
  });

  it('AC-010-US4-12 an extra attempt needs a score rule', async () => {
    renderDialog();

    await chooseType('Extra attempt');
    fill('Student code', '20260001');
    fill(/Reason/, 'Medical certificate.');
    expect(recordButton()).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText('Score rule'), 'Highest');
    expect(recordButton()).toBeEnabled();
  });

  it('AC-010-US4-05 a window needs both ends, and the end after the start', async () => {
    renderDialog();

    await fillValidExtraAttempt();
    expect(recordButton()).toBeEnabled();

    fill(/Effective from/, '2026-12-15T09:00');
    expect(recordButton()).toBeDisabled();

    fill(/Effective until/, '2026-12-15T11:00');
    expect(recordButton()).toBeEnabled();

    fill(/Effective until/, '2026-12-15T08:00');
    expect(recordButton()).toBeDisabled();

    fill(/Effective from/, '');
    expect(recordButton()).toBeDisabled();
    fill(/Effective until/, '');
    expect(recordButton()).toBeEnabled();
  });

  it('AC-010-US4-05 an extra attempt without window sends no window and no attemptId', async () => {
    renderDialog();

    await fillValidExtraAttempt();
    fireEvent.click(recordButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentKeys()).toEqual(['reason', 'scorePolicy', 'studentCode', 'type']);
    expect(sentBody()).toMatchObject({
      type: 'extra_attempt',
      studentCode: '20260001',
      scorePolicy: 'latest',
      reason: 'Medical certificate.',
    });
  });

  it('AC-010-US4-05 the window is sent as instants with their offset', async () => {
    renderDialog();

    await fillValidExtraAttempt();
    fill(/Effective from/, '2026-12-15T09:00');
    fill(/Effective until/, '2026-12-15T11:00');
    fireEvent.click(recordButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentKeys()).toEqual([
      'effectiveFrom',
      'effectiveUntil',
      'reason',
      'scorePolicy',
      'studentCode',
      'type',
    ]);
    const body = sentBody() as { effectiveFrom: string; effectiveUntil: string };
    // The tests run in Vietnam time (UTC+7): 09:00 local is 02:00 UTC.
    expect(Date.parse(body.effectiveFrom)).toBe(Date.parse('2026-12-15T02:00:00.000Z'));
    expect(Date.parse(body.effectiveUntil)).toBe(Date.parse('2026-12-15T04:00:00.000Z'));
    expect(body.effectiveFrom).toMatch(/(Z|[+-]\d{2}:\d{2})$/);
    expect(body.effectiveUntil).toMatch(/(Z|[+-]\d{2}:\d{2})$/);
  });

  it('AC-010-US4-07 "Replaces attempt" offers only the submitted attempts of the typed student by their number', async () => {
    renderDialog();

    await chooseType('Extra attempt');
    fill('Student code', '20260001');
    expect(offeredAttempts().map((offered) => offered.no)).toEqual([1, 2]);

    fill('Student code', '20260002');
    expect(offeredAttempts().map((offered) => offered.no)).toEqual([1]);
  });

  it('AC-010-US4-07 the body carries the attemptId of the chosen replaced attempt', async () => {
    renderDialog();

    await fillValidExtraAttempt();
    const second = offeredAttempts().find((offered) => offered.no === 2);
    if (!second) {
      throw new Error('No option for attempt 2');
    }
    await userEvent.selectOptions(screen.getByLabelText(/Replaces attempt/), second.option);
    fireEvent.click(recordButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentKeys()).toEqual(['attemptId', 'reason', 'scorePolicy', 'studentCode', 'type']);
    expect(sentBody().attemptId).toBe('att-2');
  });

  it('AC-010-US4-06 a 409 message such as makeup_window_required is shown inside the dialog, which stays open', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(
        409,
        'makeup_window_required',
        'An extra attempt for a closed assessment needs a make-up window.',
      ),
    );
    renderDialog();

    await fillValidExtraAttempt();
    fireEvent.click(recordButton());

    expect(
      await screen.findByText('An extra attempt for a closed assessment needs a make-up window.'),
    ).toBeInTheDocument();
    expect(dialog()).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('AC-010-US4-18 a 409 class_closed message is shown inside the dialog', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(409, 'class_closed', 'The class is closed. It is read-only.'),
    );
    renderDialog();

    await fillValidExtension();
    fireEvent.click(recordButton());

    expect(await screen.findByText('The class is closed. It is read-only.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('AC-010-US4-12 "Cancel" stands left of "Record" and closes the dialog without sending', () => {
    renderDialog();

    const cancel = within(dialog()).getByRole('button', { name: 'Cancel' });
    expect(
      cancel.compareDocumentPosition(recordButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(cancel);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
