import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import {
  approval,
  assessment,
  classDetail,
  lecturerThree,
  midterm,
} from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { AssessmentDetail } from './api';
import { AssessmentEditorPage } from './AssessmentEditorPage';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      upload: vi.fn(),
    },
  };
});

function answerGet(detail: AssessmentDetail): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === `/assessments/${detail.id}`) {
      return Promise.resolve({ data: detail }) as never;
    }
    if (path === `/classes/${detail.classId}`) {
      return Promise.resolve({ data: classDetail() }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

function renderEditor(detail: AssessmentDetail): void {
  answerGet(detail);
  renderWithProviders(
    <Routes>
      <Route path="/assessments/:assessmentId/edit" element={<AssessmentEditorPage />} />
    </Routes>,
    { route: `/assessments/${detail.id}/edit` },
  );
}

/** Answers `GET /api/assessments/:id` for every assessment in `details` (the page and the linked ones). */
function renderEditorOf(details: AssessmentDetail[], route: string, state?: unknown): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    const found = details.find((detail) => path === `/assessments/${detail.id}`);
    if (found) {
      return Promise.resolve({ data: found }) as never;
    }
    if (path === `/classes/${details[0].classId}`) {
      return Promise.resolve({ data: classDetail() }) as never;
    }
    return new Promise(() => undefined) as never;
  });
  renderWithProviders(
    <Routes>
      <Route path="/assessments/:assessmentId/edit" element={<AssessmentEditorPage />} />
    </Routes>,
    { route, state },
  );
}

async function pageLoaded(title = 'Week 4 quiz'): Promise<void> {
  await screen.findByRole('heading', { level: 1, name: title });
}

describe('AssessmentEditorPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US2-02 renders "Publish" for the responsible lecturer only', async () => {
    renderEditor(assessment({ myClassRole: 'supporting' }));
    await pageLoaded();

    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add questions' })).toBeInTheDocument();
  });

  it('AC-006-US2-03 disables "Publish" while the readiness list is incomplete and names the missing parts', async () => {
    renderEditor(assessment({ openAt: null, closeAt: null, durationMinutes: null }));
    await pageLoaded();

    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    const readiness = screen.getByRole('region', { name: 'Before publishing' });
    expect(within(readiness).getByText('Opening and closing time')).toBeInTheDocument();
    expect(within(readiness).getAllByText('Missing')).toHaveLength(2);
  });

  it('AC-006-US2-01 publishes a ready quiz after the confirmation', async () => {
    const ready = assessment();
    renderEditor(ready);
    vi.mocked(http.post).mockResolvedValue({
      data: {
        ...ready,
        status: 'published',
        publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
      },
    });
    await pageLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publish assessment' });
    expect(
      within(dialog).getByText(
        'Students of the class will see this assessment. Its questions, marks and settings can no longer be changed.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/assessments/a1/publish'));
  });

  it.each(['publish', 'approval'] as const)(
    'AC-006-US1-06 %s waits for a mark save and the refreshed totals',
    async (transition) => {
      const initial = transition === 'publish' ? assessment() : midterm();
      const saved = {
        ...initial,
        maxTotal: 9,
        items: initial.items.map((item, index) => ({
          ...item,
          maxMark: index === 0 ? 7 : item.maxMark,
        })),
      };
      renderEditor(initial);
      let finishSave!: (value: unknown) => void;
      const saving = new Promise((resolve) => {
        finishSave = resolve;
      });
      vi.mocked(http.patch).mockReturnValue(saving as never);
      await pageLoaded(initial.title);
      const marks = screen.getByRole('spinbutton', { name: 'Marks of Topic 1' });
      fireEvent.change(marks, { target: { value: '7' } });
      fireEvent.blur(marks);
      await waitFor(() => expect(http.patch).toHaveBeenCalled());
      const label = transition === 'publish' ? 'Publish' : 'Submit for approval';
      expect(screen.getByRole('button', { name: label })).toBeDisabled();
      expect(http.post).not.toHaveBeenCalled();
      let finishRefresh!: (value: unknown) => void;
      const refreshing = new Promise((resolve) => {
        finishRefresh = resolve;
      });
      let refreshStarted = false;
      vi.mocked(http.get).mockImplementation((path: string) => {
        if (path === `/assessments/${initial.id}`) {
          refreshStarted = true;
          return refreshing as never;
        }
        return new Promise(() => undefined) as never;
      });
      finishSave({ data: saved.items[0] });
      await waitFor(() => expect(refreshStarted).toBe(true));
      expect(screen.getByRole('button', { name: label })).toBeDisabled();
      finishRefresh({ data: saved });
      await waitFor(() =>
        expect(screen.getByRole('spinbutton', { name: 'Marks of Topic 1' })).toHaveValue(7),
      );
      await waitFor(() => expect(screen.getByRole('button', { name: label })).toBeEnabled());
    },
  );

  it('AC-006-US1-06 a failed mark save blocks publication until the value is corrected or saved', async () => {
    renderEditor(assessment());
    vi.mocked(http.patch).mockRejectedValue(new ApiError(409, 'conflict', 'Mark save failed.'));
    await pageLoaded();
    const marks = screen.getByRole('spinbutton', { name: 'Marks of Topic 1' });
    fireEvent.change(marks, { target: { value: '7' } });
    fireEvent.blur(marks);
    await screen.findByText('Mark save failed.');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    fireEvent.change(marks, { target: { value: '2' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled());
    expect(screen.queryByText('Mark save failed.')).not.toBeInTheDocument();
  });

  it('AC-006-US2-06 shows a refused publication inside the confirmation', async () => {
    renderEditor(assessment());
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(
        409,
        'assessments_class_closed',
        'The class is closed. Nothing new can be published in it.',
      ),
    );
    await pageLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publish assessment' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));

    expect(
      await within(dialog).findByText('The class is closed. Nothing new can be published in it.'),
    ).toBeInTheDocument();
  });

  it('AC-006-US2-04 shows a published assessment frozen: notice, no field, no "Add questions", no "Move up"', async () => {
    renderEditor(
      assessment({
        status: 'published',
        publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        publishedAt: '2026-11-27T03:00:00.000Z',
      }),
    );
    await pageLoaded();

    expect(
      screen.getByText(/This assessment is published\. Its questions and settings are frozen\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/Published by Lecturer One/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add questions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Move up/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
  });

  it('AC-006-US1-13 sends the new order after "Move up" on the last question', async () => {
    renderEditor(assessment());
    vi.mocked(http.put).mockResolvedValue({ data: [] });
    await pageLoaded();

    expect(screen.getByRole('button', { name: 'Move up: question 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move down: question 2' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Move up: question 2' }));

    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/assessments/a1/items/order', {
        itemIds: ['item-2', 'item-1'],
      }),
    );
    expect(
      screen.getByText(
        'This is the order for lecturers, reviews and exports. Students see the questions in a shuffled order.',
      ),
    ).toBeInTheDocument();
  });

  it('AC-006-US3-01 offers "Submit for approval" on a draft midterm, also to a supporting lecturer', async () => {
    renderEditor(midterm({ myClassRole: 'supporting' }));
    vi.mocked(http.post).mockResolvedValue({ data: approval() });
    await pageLoaded('Midterm exam');

    expect(
      screen.queryByRole('button', { name: 'Withdraw from approval' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Return to draft' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/assessments/a2/approval-requests'),
    );
  });

  it('AC-006-US3-07 offers no approval action on a weekly quiz', async () => {
    renderEditor(assessment());
    await pageLoaded();

    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit for approval' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Withdraw from approval' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Return to draft' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Approval history' })).not.toBeInTheDocument();
  });

  it('AC-006-US3-05 shows a pending exam read-only, waiting for the lead lecturer', async () => {
    renderEditor(
      midterm({ status: 'pending_approval', myClassRole: 'supporting', approvals: [approval()] }),
    );
    await pageLoaded('Midterm exam');

    expect(screen.getByText(/Waiting for the lead lecturer\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw from approval' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit for approval' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add questions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('AC-006-US3-10 withdraws a pending exam after the confirmation', async () => {
    const pending = midterm({ status: 'pending_approval', approvals: [approval()] });
    renderEditor(pending);
    vi.mocked(http.post).mockResolvedValue({
      data: { ...pending, status: 'draft', approvals: [approval({ withdrawn: true })] },
    });
    await pageLoaded('Midterm exam');

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw from approval' }));
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw from approval' });
    expect(
      within(dialog).getByText(
        "The exam returns to draft and leaves the lead lecturer's list. Submit it again when it is ready.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Withdraw' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/assessments/a2/withdraw-from-approval'),
    );
  });

  it('AC-006-US3-13 offers "Withdraw from approval" only to a lecturer of the class', async () => {
    renderEditor(
      midterm({ status: 'pending_approval', myClassRole: null, approvals: [approval()] }),
    );
    await pageLoaded('Midterm exam');

    expect(
      screen.queryByRole('button', { name: 'Withdraw from approval' }),
    ).not.toBeInTheDocument();
  });

  it('AC-006-US3-06 offers "Return to draft" on an approved exam and names who approved it', async () => {
    renderEditor(
      midterm({
        status: 'approved',
        myClassRole: 'supporting',
        approvals: [
          approval({
            status: 'approved',
            decidedBy: lecturerThree,
            decidedAt: '2026-11-27T03:00:00.000Z',
          }),
        ],
      }),
    );
    vi.mocked(http.post).mockResolvedValue({ data: midterm() });
    await pageLoaded('Midterm exam');

    expect(
      screen.getByText(/Approved by Lecturer Three · 2026-11-27 10:00:00\. Return it to draft/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit for approval' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Return to draft' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/assessments/a2/return-to-draft'));
  });

  it.each([
    ['draft', assessment()],
    ['approved', midterm({ status: 'approved' })],
    ['published', assessment({ status: 'published' })],
  ])(
    'AC-006-US6-02 AC-006-US6-01 renders "Cancel assessment" for the responsible lecturer in the state %s',
    async (_state, detail) => {
      renderEditor(detail);
      await screen.findByRole('heading', { level: 1, name: detail.title });

      fireEvent.click(screen.getByRole('button', { name: 'Cancel assessment' }));

      expect(await screen.findByRole('dialog', { name: 'Cancel assessment' })).toBeInTheDocument();
    },
  );

  it.each([
    ['pending', midterm({ status: 'pending_approval', approvals: [approval()] })],
    ['cancelled', assessment({ status: 'cancelled' })],
  ])(
    'AC-006-US6-04 AC-006-US6-03 renders no "Cancel assessment" in the state %s',
    async (_state, detail) => {
      renderEditor(detail);
      await screen.findByRole('heading', { level: 1, name: detail.title });

      expect(screen.queryByRole('button', { name: 'Cancel assessment' })).not.toBeInTheDocument();
    },
  );

  it('AC-006-US6-05 never renders "Cancel assessment" for a supporting lecturer', async () => {
    renderEditor(assessment({ status: 'published', myClassRole: 'supporting' }));
    await pageLoaded();

    expect(screen.queryByRole('button', { name: 'Cancel assessment' })).not.toBeInTheDocument();
  });

  it('AC-006-US6-03 shows a cancelled assessment with no action left', async () => {
    renderEditor(assessment({ status: 'cancelled' }));
    await pageLoaded();

    expect(
      screen.getByText('This assessment is cancelled. Nothing can be changed.'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it.each([
    ['a published assessment without a replacement', assessment({ status: 'published' }), true],
    ['a draft', assessment(), false],
    ['an approved exam', midterm({ status: 'approved' }), false],
    ['a cancelled assessment', assessment({ status: 'cancelled' }), false],
    [
      'a published assessment for a supporting lecturer',
      assessment({ status: 'published', myClassRole: 'supporting' }),
      false,
    ],
    [
      'a published assessment that already has a replacement',
      assessment({ status: 'published', replacedByAssessmentId: 'a9' }),
      false,
    ],
  ])(
    'AC-006-US5-01 AC-006-US5-03 AC-006-US5-04 AC-006-US5-05 replace: "Replace" is rendered only on %s',
    async (_case, detail, shown) => {
      renderEditorOf([detail], `/assessments/${detail.id}/edit`);
      await pageLoaded(detail.title);

      if (shown) {
        expect(screen.getByRole('button', { name: 'Replace' })).toBeInTheDocument();
      } else {
        expect(screen.queryByRole('button', { name: 'Replace' })).not.toBeInTheDocument();
      }
    },
  );

  it('AC-006-US5-01 replace: pressing "Replace" shows the consequence and sends nothing until it is confirmed', async () => {
    const original = assessment({ status: 'published' });
    renderEditorOf([original], '/assessments/a1/edit');
    vi.mocked(http.post).mockResolvedValue({
      data: {
        assessment: assessment({
          id: 'a5',
          title: 'Week 4 quiz again',
          replacesAssessmentId: 'a1',
        }),
        skippedItems: [],
      },
    });
    await pageLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        'A new draft is created with the same settings and questions. The current assessment stays open until the replacement is published; it is then cancelled, together with the attempts that are in progress on it.',
      ),
    ).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Replace' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/assessments/a1/replacement'));
  });

  it('AC-006-US5-01 AC-006-US5-06 replace: after the answer the replacement opens with "Replaces: …" and the notice of the skipped questions', async () => {
    const original = assessment({ status: 'published' });
    const replacement = assessment({
      id: 'a5',
      title: 'Week 4 quiz again',
      replacesAssessmentId: 'a1',
    });
    renderEditorOf([original, replacement], '/assessments/a1/edit');
    vi.mocked(http.post).mockResolvedValue({
      data: {
        assessment: replacement,
        skippedItems: [{ position: 2, topic: 'Retired normal forms', versionNo: 1 }],
      },
    });
    await pageLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Replace' }));

    await screen.findByRole('heading', { level: 1, name: 'Week 4 quiz again' });
    expect(await screen.findByText(/Replaces:/)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Week 4 quiz' })).toHaveAttribute(
      'href',
      '/assessments/a1/edit',
    );
    expect(await screen.findByText(/Retired normal forms/)).toBeInTheDocument();
  });

  it('AC-006-US5-01 AC-006-US5-03 replace: the lines "Replaces: …" and "Replaced by: …" appear only when the ids are set', async () => {
    const plain = assessment({ status: 'published' });
    renderEditorOf([plain], '/assessments/a1/edit');
    await pageLoaded();

    expect(screen.queryByText(/Replaces:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Replaced by:/)).not.toBeInTheDocument();
  });

  it('AC-006-US5-03 replace: "Replaced by: …" shows the title of the replacement and opens it', async () => {
    const original = assessment({ status: 'published', replacedByAssessmentId: 'a5' });
    const replacement = assessment({
      id: 'a5',
      title: 'Week 4 quiz again',
      replacesAssessmentId: 'a1',
    });
    renderEditorOf([original, replacement], '/assessments/a1/edit');
    await pageLoaded();

    expect(await screen.findByText(/Replaced by:/)).toBeInTheDocument();
    expect(screen.queryByText(/Replaces:/)).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Week 4 quiz again' })).toHaveAttribute(
      'href',
      '/assessments/a5/edit',
    );
  });

  it('AC-006-US5-01 replace: "Replaces: …" shows the title of the original and opens it', async () => {
    const original = assessment({ title: 'Week 3 quiz', id: 'a0', status: 'published' });
    const replacement = assessment({ replacesAssessmentId: 'a0' });
    renderEditorOf([replacement, original], '/assessments/a1/edit');
    await pageLoaded();

    expect(await screen.findByText(/Replaces:/)).toBeInTheDocument();
    expect(screen.queryByText(/Replaced by:/)).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Week 3 quiz' })).toHaveAttribute(
      'href',
      '/assessments/a0/edit',
    );
  });

  it('AC-006-US5-06 replace: the notice lists the questions of skippedItems in the navigation state', async () => {
    const replacement = assessment({ replacesAssessmentId: 'a0' });
    renderEditorOf([replacement], '/assessments/a1/edit', {
      skippedItems: [
        { position: 2, topic: 'Retired normal forms', versionNo: 1 },
        { position: 5, topic: 'Retired joins', versionNo: 3 },
      ],
    });
    await pageLoaded();

    expect(await screen.findByText(/Retired normal forms/)).toBeInTheDocument();
    expect(screen.getByText(/Retired joins/)).toBeInTheDocument();
  });

  it('AC-006-US5-06 replace: the notice is absent when skippedItems is empty', async () => {
    const replacement = assessment({ replacesAssessmentId: 'a0' });
    renderEditorOf([replacement], '/assessments/a1/edit', { skippedItems: [] });
    await pageLoaded();

    expect(screen.queryByText(/Retired/)).not.toBeInTheDocument();
    expect(screen.queryByText(/skipped|left out|not copied/i)).not.toBeInTheDocument();
  });
});
