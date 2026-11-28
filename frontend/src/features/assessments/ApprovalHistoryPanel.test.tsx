import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { approval, lecturerThree } from '../../test/assessment-fixtures';
import { ApprovalHistoryPanel } from './ApprovalHistoryPanel';

function entries(): HTMLElement[] {
  return within(screen.getByRole('region', { name: 'Approval history' })).getAllByRole('listitem');
}

describe('ApprovalHistoryPanel', () => {
  it('AC-006-US3-01 shows a pending request with who submitted it and when', () => {
    render(<ApprovalHistoryPanel approvals={[approval()]} />);

    const [entry] = entries();
    expect(within(entry).getByText('Pending')).toBeInTheDocument();
    expect(
      within(entry).getByText(/Submitted by Lecturer Two · 2026-11-26 10:00/),
    ).toBeInTheDocument();
  });

  it('AC-006-US3-10 labels the request of a withdrawn exam "Withdrawn", not "Pending"', () => {
    render(<ApprovalHistoryPanel approvals={[approval({ withdrawn: true })]} />);

    const [entry] = entries();
    expect(within(entry).getByText('Withdrawn')).toBeInTheDocument();
    expect(within(entry).queryByText('Pending')).not.toBeInTheDocument();
  });

  it('AC-006-US3-02 AC-006-US3-03 shows the decisions newest first, a rejection with its reason', () => {
    render(
      <ApprovalHistoryPanel
        approvals={[
          approval({
            id: 'ap2',
            status: 'approved',
            decidedBy: lecturerThree,
            decidedAt: '2026-11-28T03:00:00.000Z',
          }),
          approval({
            status: 'rejected',
            decidedBy: lecturerThree,
            decidedAt: '2026-11-27T03:00:00.000Z',
            decisionNote: 'Add a question on Scrum events.',
          }),
        ]}
      />,
    );

    const [newest, oldest] = entries();
    expect(within(newest).getByText('Approved')).toBeInTheDocument();
    expect(within(newest).getByText(/Approved by Lecturer Three · 2026-11-28/)).toBeInTheDocument();
    expect(within(oldest).getByText('Rejected')).toBeInTheDocument();
    expect(within(oldest).getByText(/Rejected by Lecturer Three · 2026-11-27/)).toBeInTheDocument();
    expect(within(oldest).getByText('Add a question on Scrum events.')).toBeInTheDocument();
  });

  it('AC-006-US3-01 says when an exam was never submitted', () => {
    render(<ApprovalHistoryPanel approvals={[]} />);

    expect(screen.getByText('Not submitted for approval yet.')).toBeInTheDocument();
  });
});
