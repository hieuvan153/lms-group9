import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail } from '../classes/api';
import * as api from './api';
import { RegradePage } from './RegradePage';

// The interface these tests fix (plan D9, tasks T035):
//   <RegradePage /> at /classes/:classId/results/:assessmentId/regrade; the ClassDetail comes by
//   the outlet context of the class page. It reads `useRegrades(assessmentId)`,
//   `useRegradeOptions(itemId)` (called with `undefined` until a question is chosen) and sends
//   `useRegrade(assessmentId).mutateAsync({ assessmentItemId, toQuestionVersionId, reason })`.
// The controls follow docs/design/prototype/sprint3-prototype.html: the select "Assessment
// question", one radio per candidate version, the field "Reason (required)", the button
// "Regrade question" and the dialog "Confirm regrade" with the button "Confirm regrade".
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    useRegrades: vi.fn(),
    useRegradeOptions: vi.fn(),
    useRegrade: vi.fn(),
  };
});

const mockedUseRegrades = vi.mocked(api.useRegrades);
const mockedUseRegradeOptions = vi.mocked(api.useRegradeOptions);
const mockedUseRegrade = vi.mocked(api.useRegrade);
const mutateAsync = vi.fn();

const CONFIRMATION =
  'Every graded attempt gets a new result version. Published results change at once and the students concerned are notified.';

function versionKey(change: Partial<api.VersionKey>): api.VersionKey {
  return {
    questionVersionId: 'qv',
    versionNo: 1,
    questionType: 'fill_blank',
    prompt: 'Prompt of the version.',
    options: [],
    acceptedAnswers: [],
    caseSensitive: false,
    normalizeWhitespace: true,
    reviewedAt: '2026-11-21T03:00:00.000Z',
    ...change,
  };
}

const ITEMS: api.RegradeItem[] = [
  {
    assessmentItemId: 'item-1',
    position: 1,
    maxMark: 2,
    questionType: 'multiple_choice',
    prompt: 'Which of these are Scrum artifacts?',
    deliveredVersionNo: 1,
    versionInUseNo: 1,
  },
  {
    assessmentItemId: 'item-2',
    position: 2,
    maxMark: 3,
    questionType: 'fill_blank',
    prompt: 'Short name of the normal form without transitive dependencies.',
    deliveredVersionNo: 1,
    versionInUseNo: 1,
  },
  {
    assessmentItemId: 'item-3',
    position: 3,
    maxMark: 1,
    questionType: 'single_choice',
    prompt: 'Who owns the product backlog?',
    deliveredVersionNo: 1,
    versionInUseNo: 2,
  },
];

const OPTIONS_BY_ITEM: Record<
  string,
  { item: api.RegradeItem; inUse: api.VersionKey; candidates: api.VersionKey[] }
> = {
  'item-1': {
    item: ITEMS[0],
    inUse: versionKey({
      questionVersionId: 'qv-1a',
      versionNo: 1,
      questionType: 'multiple_choice',
      options: [
        { position: 1, content: 'Product Backlog', isCorrect: true },
        { position: 2, content: 'Sprint Backlog', isCorrect: true },
        { position: 3, content: 'Gantt Chart', isCorrect: false },
        { position: 4, content: 'Daily Report', isCorrect: false },
      ],
    }),
    candidates: [
      versionKey({
        questionVersionId: 'qv-1b',
        versionNo: 2,
        questionType: 'multiple_choice',
        options: [
          { position: 1, content: 'Product Backlog', isCorrect: true },
          { position: 2, content: 'Sprint Backlog', isCorrect: true },
          { position: 3, content: 'Gantt Chart', isCorrect: false },
          { position: 4, content: 'Daily Report', isCorrect: true },
        ],
      }),
    ],
  },
  'item-2': {
    item: ITEMS[1],
    inUse: versionKey({
      questionVersionId: 'qv-2a',
      versionNo: 1,
      acceptedAnswers: ['Third Normal Form'],
    }),
    candidates: [
      versionKey({
        questionVersionId: 'qv-2b',
        versionNo: 2,
        acceptedAnswers: ['Third Normal Form', 'Abbreviation'],
      }),
      versionKey({
        questionVersionId: 'qv-2c',
        versionNo: 3,
        acceptedAnswers: ['Third Normal Form', 'Abbreviation', 'Normal Form Three'],
      }),
    ],
  },
  'item-3': {
    item: ITEMS[2],
    inUse: versionKey({
      questionVersionId: 'qv-3a',
      versionNo: 2,
      questionType: 'single_choice',
      options: [
        { position: 1, content: 'Product Owner', isCorrect: true },
        { position: 2, content: 'Scrum Master', isCorrect: false },
      ],
    }),
    candidates: [],
  },
};

const DECISIONS: api.RegradeDecision[] = [
  {
    id: 'rd1',
    item: { assessmentItemId: 'item-2', position: 2 },
    fromVersionNo: 1,
    toVersionNo: 2,
    reason: 'Accept the shortened term as well.',
    decidedBy: { id: 'u-l1', fullName: 'Lecturer One' },
    decidedAt: '2026-12-13T11:10:04.000Z',
    resultsCreated: 28,
  },
];

function renderPage(cls: ClassDetail = classDetail({ myRole: 'responsible' })): void {
  mockedUseRegrades.mockReturnValue({
    data: { items: ITEMS, decisions: DECISIONS },
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useRegrades>);
  mockedUseRegradeOptions.mockImplementation(
    (itemId: string | undefined) =>
      ({
        data: itemId ? OPTIONS_BY_ITEM[itemId] : undefined,
        isLoading: false,
        error: null,
      }) as unknown as ReturnType<typeof api.useRegradeOptions>,
  );

  function ClassContext() {
    return <Outlet context={cls} />;
  }
  renderWithProviders(
    <Routes>
      <Route element={<ClassContext />}>
        <Route path="/classes/:classId/results/:assessmentId/regrade" element={<RegradePage />} />
      </Route>
    </Routes>,
    { route: `/classes/${cls.id}/results/as3/regrade` },
  );
}

async function chooseQuestion(position: number): Promise<void> {
  const select = screen.getByLabelText('Assessment question');
  await userEvent.selectOptions(
    select,
    within(select).getByRole('option', { name: new RegExp(`^Question ${position}\\b`) }),
  );
}

function regradeButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Regrade question' });
}

function typeReason(text: string): void {
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: text } });
}

describe('RegradePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue({
      decision: { ...DECISIONS[0], id: 'rd2', resultsCreated: 28 },
      resultsCreated: 28,
      totalsChanged: 14,
    });
    mockedUseRegrade.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useRegrade>);
  });

  it('AC-010-US3-01 lists the questions of the assessment with the version in use', () => {
    renderPage();

    expect(mockedUseRegrades).toHaveBeenCalledWith('as3');
    const select = screen.getByLabelText('Assessment question');
    expect(
      within(select).getByRole('option', { name: /^Question 1\b.*Version 1 in use/ }),
    ).toBeInTheDocument();
    expect(
      within(select).getByRole('option', { name: /^Question 2\b.*Version 1 in use/ }),
    ).toBeInTheDocument();
    expect(
      within(select).getByRole('option', { name: /^Question 3\b.*Version 2 in use/ }),
    ).toBeInTheDocument();
  });

  it('AC-010-US3-01 the decisions recorded so far are listed', () => {
    renderPage();

    expect(screen.getByText('Accept the shortened term as well.')).toBeInTheDocument();
    expect(screen.getAllByText(/Lecturer One/).length).toBeGreaterThan(0);
  });

  it('AC-010-US3-06 a fill-in-the-blank question shows the key in use beside the key of each candidate', async () => {
    renderPage();

    await chooseQuestion(2);

    expect(mockedUseRegradeOptions).toHaveBeenLastCalledWith('item-2');
    // in use + candidate 2 + candidate 3
    expect(screen.getAllByText(/Third Normal Form/)).toHaveLength(3);
    // candidate 2 + candidate 3
    expect(screen.getAllByText(/Abbreviation/)).toHaveLength(2);
    expect(screen.getAllByText(/Normal Form Three/)).toHaveLength(1);
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /Version 2/ })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /Version 3/ })).not.toBeChecked();
  });

  it('AC-010-US3-12 every option that has isCorrect is marked, in the key in use and in the candidate', async () => {
    renderPage();

    await chooseQuestion(1);

    // each option is shown in the key in use and in the candidate
    expect(screen.getAllByText('Product Backlog')).toHaveLength(2);
    expect(screen.getAllByText('Daily Report')).toHaveLength(2);
    // marked "Correct": 2 in the key in use, 3 in the candidate
    expect(screen.getAllByText('Correct')).toHaveLength(5);
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });

  it('AC-010-US3-07 a question without candidates shows no version to choose and nothing to confirm', async () => {
    renderPage();

    await chooseQuestion(3);

    expect(mockedUseRegradeOptions).toHaveBeenLastCalledWith('item-3');
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    typeReason('There is no other version.');
    expect(regradeButton()).toBeDisabled();
  });

  it('AC-010-US3-07 "Regrade question" stays disabled until a version is chosen and the reason is not empty', async () => {
    renderPage();

    await chooseQuestion(2);
    expect(regradeButton()).toBeDisabled();

    typeReason('Accept the abbreviation.');
    expect(regradeButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: /Version 2/ }));
    expect(regradeButton()).toBeEnabled();

    typeReason('   ');
    expect(regradeButton()).toBeDisabled();
  });

  it('AC-010-US3-02 the confirmation text is shown before sending; confirming sends the choice and shows the outcome', async () => {
    renderPage();

    await chooseQuestion(2);
    fireEvent.click(screen.getByRole('radio', { name: /Version 3/ }));
    typeReason('Accept the abbreviation.');
    fireEvent.click(regradeButton());

    const dialog = screen.getByRole('dialog', { name: 'Confirm regrade' });
    expect(within(dialog).getByText(CONFIRMATION)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Regrade Question 2 from Version 1 to Version 3\?/),
    ).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm regrade' }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith({
      assessmentItemId: 'item-2',
      toQuestionVersionId: 'qv-2c',
      reason: 'Accept the abbreviation.',
    });
    expect(
      await screen.findByText(/28 result versions created, 14 totals changed\./),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Confirm regrade' })).not.toBeInTheDocument();
  });

  it('AC-010-US3-02 "Cancel" in the confirmation sends nothing', async () => {
    renderPage();

    await chooseQuestion(2);
    fireEvent.click(screen.getByRole('radio', { name: /Version 2/ }));
    typeReason('Accept the abbreviation.');
    fireEvent.click(regradeButton());
    const dialog = screen.getByRole('dialog', { name: 'Confirm regrade' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog', { name: 'Confirm regrade' })).not.toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('AC-010-US3-07 a 409 message is shown on the page and no outcome', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(
        409,
        'regrade_version_mismatch',
        'The corrected version must have the same question type and number of options.',
      ),
    );
    renderPage();

    await chooseQuestion(2);
    fireEvent.click(screen.getByRole('radio', { name: /Version 2/ }));
    typeReason('Accept the abbreviation.');
    fireEvent.click(regradeButton());
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Confirm regrade' })).getByRole('button', {
        name: 'Confirm regrade',
      }),
    );

    expect(
      await screen.findByText(
        'The corrected version must have the same question type and number of options.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/result versions created/)).not.toBeInTheDocument();
  });

  it('AC-010-US3-09 the supporting lecturer reads the page and is offered no regrading', () => {
    renderPage(classDetail({ myRole: 'supporting' }));

    expect(screen.getByText('Accept the shortened term as well.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Regrade question' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Reason/)).not.toBeInTheDocument();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});
