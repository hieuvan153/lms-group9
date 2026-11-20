import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import { PublishDialog } from './PublishDialog';
import type { Material, Publication } from './api';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

const material: Material = {
  id: 'mat-1',
  courseId: 'course-1',
  title: 'Week 1 Slides',
  category: 'lecture',
  description: null,
  createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
  createdAt: '2026-11-01T00:00:00.000Z',
  latestVersion: {
    id: 'ver-1',
    versionNo: 1,
    kind: 'file',
    fileName: 'week1.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2048,
    externalUrl: null,
    changeNote: null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  versionCount: 1,
};

const existingPub: Publication = {
  id: 'pub-1',
  classId: 'c1',
  material: { id: 'mat-1', title: 'Week 1 Slides', category: 'lecture' },
  version: material.latestVersion,
  unitType: 'week',
  unitNo: 1,
  sortOrder: 1,
  status: 'published',
  visibility: 'shown',
  releaseAt: '2026-12-21T08:00:00.000Z',
  availableUntil: '2026-12-22T08:00:00.000Z',
  allowDownload: true,
  publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
  publishedAt: '2026-11-02T00:00:00.000Z',
};

function renderDialog(mode: 'publish' | 'switch' | 'settings' = 'settings'): void {
  renderWithProviders(
    <PublishDialog
      classId="c1"
      classCode="SE101-A"
      target={{ material, existingPub, mode }}
      onClose={() => undefined}
    />,
  );
}

describe('PublishDialog', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(http.get).mockResolvedValue({ data: { ...material, versions: [material.latestVersion] } } as never);
    vi.mocked(http.patch).mockResolvedValue({ data: existingPub } as never);
  });

  it.each([
    ['week1.pdf', true],
    ['diagram.png', true],
    ['notes.docx', false],
  ])('offers the download switch for %s: %s', async (fileName, canSwitch) => {
    const version = { ...material.latestVersion, fileName };
    const fileMaterial = { ...material, latestVersion: version };
    vi.mocked(http.get).mockResolvedValue({ data: { ...fileMaterial, versions: [version] } } as never);
    renderWithProviders(
      <PublishDialog
        classId="c1"
        classCode="SE101-A"
        target={{ material: fileMaterial, mode: 'publish' }}
        onClose={() => undefined}
      />,
    );
    const label = (await screen.findByText('Allow download')).closest('label')!;
    const toggle = within(label).getByRole('checkbox');
    if (canSwitch) {
      expect(toggle).toBeEnabled();
    } else {
      expect(toggle).toBeDisabled();
      expect(toggle).toBeChecked();
      expect(screen.getByText(/View-only applies to PDF/)).toBeInTheDocument();
    }
  });

  it('displays an existing UTC release time in the local timezone', async () => {
    renderDialog('settings');

    const releaseInput = await screen.findByLabelText('Release time');
    // 2026-12-21T08:00:00.000Z in local time (UTC+7 -> 15:00)
    const expectedLocal = new Date('2026-12-21T08:00:00.000Z');
    const pad = (n: number) => String(n).padStart(2, '0');
    const expectedValue = `${expectedLocal.getFullYear()}-${pad(expectedLocal.getMonth() + 1)}-${pad(
      expectedLocal.getDate(),
    )}T${pad(expectedLocal.getHours())}:${pad(expectedLocal.getMinutes())}`;
    expect(releaseInput).toHaveValue(expectedValue);
  });

  it('round-trips the release time back to the same UTC ISO string on save', async () => {
    renderDialog('settings');

    const releaseInput = await screen.findByLabelText('Release time');
    // Re-type the same local value to exercise the save path
    fireEvent.change(releaseInput, { target: { value: releaseInput.getAttribute('value') } });

    fireEvent.click(screen.getByText('Save settings'));

    await waitFor(() => {
      expect(vi.mocked(http.patch)).toHaveBeenCalledWith(
        '/publications/pub-1',
        expect.objectContaining({ releaseAt: '2026-12-21T08:00:00.000Z' }),
      );
    });
  });

  it('rejects an end time that is not after the release time', async () => {
    renderDialog('settings');

    const releaseInput = await screen.findByLabelText('Release time');
    const endInput = screen.getByLabelText('End time');

    const sameLocal = releaseInput.getAttribute('value') as string;
    fireEvent.change(endInput, { target: { value: sameLocal } });

    fireEvent.click(screen.getByText('Save settings'));

    expect(await screen.findByText(/end time must be after the release time/i)).toBeInTheDocument();
    expect(vi.mocked(http.patch)).not.toHaveBeenCalled();
  });
});
