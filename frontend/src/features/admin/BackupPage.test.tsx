import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { http, type ApiResult } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { Backup } from './api';
import { BackupPage } from './BackupPage';

vi.mock('../../shared/api/http', () => ({ http: { get: vi.fn(), post: vi.fn() } }));

const listed: Backup = {
  name: '20261214-093000',
  createdAt: '2026-12-14T09:30:00Z',
  createdBy: { id: 'admin', fullName: 'Admin One', email: 'admin@lms.test' },
  databaseBytes: 1_572_864,
  filesBytes: 4_096,
};

describe('BackupPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(http.get).mockResolvedValue({ data: [listed] });
  });

  it('keeps the button disabled while the backup runs and formats file sizes', async () => {
    let complete!: (value: ApiResult<Backup>) => void;
    vi.mocked(http.post).mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve as typeof complete;
        }),
    );
    renderWithProviders(<BackupPage />);
    expect(await screen.findByText('1.5 MB')).toBeInTheDocument();
    expect(screen.getByText('<0.1 MB')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start backup' }));
    expect(await screen.findByRole('button', { name: 'Backup running…' })).toBeDisabled();
    complete({ data: listed });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start backup' })).toBeEnabled());
  });

  it.each([
    [409, 'backup_in_progress', 'A backup is already running.'],
    [500, 'backup_failed', 'The backup failed. Earlier backups are unchanged.'],
  ] as const)(
    'shows the %s response while keeping the existing list',
    async (status, code, message) => {
      vi.mocked(http.post).mockRejectedValue(new ApiError(status, code, message));
      renderWithProviders(<BackupPage />);
      await screen.findByText(listed.name);
      fireEvent.click(screen.getByRole('button', { name: 'Start backup' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getByText(listed.name)).toBeInTheDocument();
    },
  );

  it('copies the command for the selected backup', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const saved = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    try {
      renderWithProviders(<BackupPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Copy command' }));
      expect(writeText).toHaveBeenCalledWith('./scripts/restore.sh ' + listed.name);
      await screen.findByText('Restore command copied.');
    } finally {
      if (saved) Object.defineProperty(navigator, 'clipboard', saved);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  });
});
