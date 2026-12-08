import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import { usePostAnnouncement } from './api';
import { PostAnnouncementDialog } from './PostAnnouncementDialog';

vi.mock('./api', () => ({
  usePostAnnouncement: vi.fn(),
}));

describe('PostAnnouncementDialog', () => {
  const mutateAsync = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usePostAnnouncement).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as never);
  });

  it('AC-011-US3-05 disables Post when title or body is empty or only spaces and shows 200 and 5,000 counters', () => {
    renderWithProviders(
      <PostAnnouncementDialog open classId="class-1" onClose={vi.fn()} />,
    );

    const postButton = screen.getByRole('button', { name: 'Post' });
    const titleInput = screen.getByLabelText('Title');
    const bodyInput = screen.getByLabelText('Message');

    expect(postButton).toBeDisabled();
    expect(screen.getByText('0 / 200')).toBeInTheDocument();
    expect(screen.getByText('0 / 5,000')).toBeInTheDocument();

    fireEvent.change(titleInput, { target: { value: '   ' } });
    fireEvent.change(bodyInput, { target: { value: 'Body text' } });
    expect(postButton).toBeDisabled();

    fireEvent.change(titleInput, { target: { value: 'Quiz reminder' } });
    fireEvent.change(bodyInput, { target: { value: '   ' } });
    expect(postButton).toBeDisabled();

    fireEvent.change(bodyInput, { target: { value: 'Quiz closes on Sunday.' } });
    expect(postButton).toBeEnabled();
    expect(screen.getByText('13 / 200')).toBeInTheDocument();
    expect(screen.getByText('22 / 5,000')).toBeInTheDocument();
  });

  it('AC-011-US3-07 shows 409 class_closed error inside the dialog and preserves typed text', async () => {
    mutateAsync.mockRejectedValueOnce(
      new ApiError(409, 'class_closed', 'The class is closed. It is read-only.'),
    );
    const onClose = vi.fn();

    renderWithProviders(
      <PostAnnouncementDialog open classId="class-1" onClose={onClose} />,
    );

    const titleInput = screen.getByLabelText('Title');
    const bodyInput = screen.getByLabelText('Message');
    fireEvent.change(titleInput, { target: { value: 'Final update' } });
    fireEvent.change(bodyInput, { target: { value: 'Grades are posted.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));

    expect(
      await screen.findByText('The class is closed. It is read-only.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(onClose).not.toHaveBeenCalled());
    expect(titleInput).toHaveValue('Final update');
    expect(bodyInput).toHaveValue('Grades are posted.');
  });

  it('AC-011-US3-05 refuses a 201-character title and 5,001-character message without truncating and disables Post', () => {
    renderWithProviders(
      <PostAnnouncementDialog open classId="class-1" onClose={vi.fn()} />,
    );

    const titleInput = screen.getByLabelText('Title');
    const bodyInput = screen.getByLabelText('Message');
    const postButton = screen.getByRole('button', { name: 'Post' });

    const longTitle = 'A'.repeat(201);
    fireEvent.change(titleInput, { target: { value: longTitle } });
    fireEvent.change(bodyInput, { target: { value: 'Valid body text' } });

    expect(titleInput).toHaveValue(longTitle);
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('201 / 200')).toBeInTheDocument();
    expect(screen.getByText('Title must be 200 characters or fewer.')).toBeInTheDocument();
    expect(postButton).toBeDisabled();

    const longBody = 'B'.repeat(5001);
    fireEvent.change(titleInput, { target: { value: 'Valid title' } });
    fireEvent.change(bodyInput, { target: { value: longBody } });

    expect(bodyInput).toHaveValue(longBody);
    expect(bodyInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('5,001 / 5,000')).toBeInTheDocument();
    expect(screen.getByText('Message must be 5,000 characters or fewer.')).toBeInTheDocument();
    expect(postButton).toBeDisabled();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('AC-011-US3-05 title and message inputs have no maxLength, so pasted text is kept and the reason is shown', () => {
    renderWithProviders(
      <PostAnnouncementDialog open classId="class-1" onClose={vi.fn()} />,
    );

    expect(screen.getByLabelText('Title')).not.toHaveAttribute('maxlength');
    expect(screen.getByLabelText('Message')).not.toHaveAttribute('maxlength');
  });
});
