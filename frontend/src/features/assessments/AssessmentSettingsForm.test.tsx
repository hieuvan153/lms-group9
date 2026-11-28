import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssessmentSettingsForm } from './AssessmentSettingsForm';

const onSubmit = vi.fn();

function renderForm(): void {
  render(<AssessmentSettingsForm submitLabel="Create" onSubmit={onSubmit} />);
}

function attempts(): HTMLInputElement {
  return screen.getByLabelText('Attempts') as HTMLInputElement;
}

function scoreRule(): HTMLSelectElement {
  return screen.getByLabelText('Score rule') as HTMLSelectElement;
}

function fillTitle(title: string): void {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } });
}

function fillTimes(opens: string, closes: string): void {
  fireEvent.change(screen.getByLabelText('Opens'), { target: { value: opens } });
  fireEvent.change(screen.getByLabelText('Closes'), { target: { value: closes } });
}

describe('AssessmentSettingsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US1-08 choosing Assessed sets the attempts to 1 and disables the field', () => {
    renderForm();
    fireEvent.change(attempts(), { target: { value: '3' } });
    expect(attempts()).not.toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: 'Assessed' }));

    expect(attempts()).toHaveValue(1);
    expect(attempts()).toBeDisabled();
    expect(
      screen.getByText(
        'An assessed activity allows one attempt. A further attempt needs an approved exception.',
      ),
    ).toBeInTheDocument();
  });

  it('AC-006-US1-12 choosing Practice enables the attempts and fixes the score rule at Highest', () => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Assessed' }));
    fireEvent.change(scoreRule(), { target: { value: 'latest' } });
    expect(scoreRule()).not.toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: 'Practice' }));

    expect(attempts()).not.toBeDisabled();
    expect(scoreRule()).toHaveValue('highest');
    expect(scoreRule()).toBeDisabled();
    expect(
      screen.getByText('The highest score of a practice assessment counts.'),
    ).toBeInTheDocument();
  });

  it('AC-006-US1-07 a closing time before the opening time shows the message and saves nothing', async () => {
    renderForm();
    fillTitle('Week 4 quiz');
    fillTimes('2026-12-03T22:00', '2026-12-01T08:00');

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(
      await screen.findByText('The closing time must be after the opening time.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Closes')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-006-US1-07 refuses a midterm of kind Practice and a duration outside 1 to 600 minutes', async () => {
    renderForm();
    fillTitle('Midterm exam');
    fireEvent.change(screen.getByLabelText('Purpose'), { target: { value: 'midterm' } });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), { target: { value: '601' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(
      await screen.findByText('A midterm or final exam is of kind Assessed.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Enter a whole number of minutes from 1 to 600.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-006-US1-08 sends one attempt for an assessed exam, with the times and their offset', async () => {
    renderForm();
    fillTitle('  Midterm exam  ');
    fireEvent.click(screen.getByRole('radio', { name: 'Assessed' }));
    fireEvent.change(screen.getByLabelText('Purpose'), { target: { value: 'midterm' } });
    fillTimes('2026-12-10T09:00', '2026-12-10T11:00');
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), { target: { value: '90' } });
    fireEvent.change(scoreRule(), { target: { value: 'latest' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Midterm exam',
      instructions: null,
      kind: 'assessed',
      purpose: 'midterm',
      openAt: '2026-12-10T09:00:00+07:00',
      closeAt: '2026-12-10T11:00:00+07:00',
      durationMinutes: 90,
      maxAttempts: 1,
      scorePolicy: 'latest',
    });
  });

  it('AC-006-US1-12 sends the attempts of a practice assessment with the score rule highest', async () => {
    renderForm();
    fillTitle('Week 4 quiz');
    fireEvent.change(attempts(), { target: { value: '3' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Week 4 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: null,
        closeAt: null,
        durationMinutes: null,
        maxAttempts: 3,
        scorePolicy: 'highest',
      }),
    );
  });
});
