import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { assessment, classDetail } from '../../test/assessment-fixtures';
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
});
