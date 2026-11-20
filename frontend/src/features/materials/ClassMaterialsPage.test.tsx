import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import { ClassMaterialsPage } from './ClassMaterialsPage';
import type { ReleasedMaterial } from './api';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

const releasedPdf: ReleasedMaterial = {
  id: 'pub-1',
  classId: 'c1',
  title: 'Week 1 Lecture Notes',
  category: 'lecture',
  unitType: 'week',
  unitNo: 1,
  sortOrder: 1,
  kind: 'file',
  fileName: 'week1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024 * 1024,
  externalUrl: null,
  canOpenInBrowser: true,
  allowDownload: true,
};

const releasedLink: ReleasedMaterial = {
  id: 'pub-2',
  classId: 'c1',
  title: 'Course video',
  category: 'lecture',
  unitType: 'week',
  unitNo: 1,
  sortOrder: 2,
  kind: 'link',
  fileName: null,
  mimeType: null,
  sizeBytes: null,
  externalUrl: 'https://example.com/video',
  canOpenInBrowser: false,
  allowDownload: false,
};

function answerGet(data: unknown): void {
  vi.mocked(http.get).mockResolvedValue({ data } as never);
}

function renderPage(): void {
  renderWithProviders(<ClassMaterialsPage classId="c1" />);
}

describe('ClassMaterialsPage (student view)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(http.get).mockImplementation(() => new Promise(() => undefined));
  });

  it('renders a loading state while fetching', () => {
    renderPage();
    expect(screen.getByText(/Loading materials/i)).toBeInTheDocument();
  });

  it('renders an empty state when no materials are released', async () => {
    answerGet([]);
    renderPage();
    await waitFor(() =>
      expect(screen.getByText(/No materials have been released yet/i)).toBeInTheDocument(),
    );
  });

  it('groups released materials by teaching week and shows file badges', async () => {
    answerGet([releasedPdf, releasedLink]);
    renderPage();

    await waitFor(() => expect(screen.getByText('Week 1')).toBeInTheDocument());
    expect(screen.getByText('Week 1 Lecture Notes')).toBeInTheDocument();
    expect(screen.getByText('Course video')).toBeInTheDocument();
    expect(screen.getByText('PDF')).toBeInTheDocument();
    expect(screen.getByText('LINK')).toBeInTheDocument();
  });

  it('shows a View only badge and no Download link when download is disabled for a file', async () => {
    answerGet([{ ...releasedPdf, allowDownload: false }]);
    renderPage();
    await waitFor(() => expect(screen.getByText('View only')).toBeInTheDocument());
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.queryByText('Download')).not.toBeInTheDocument();
  });

  it('renders an Open link that targets the publication file URL', async () => {
    answerGet([releasedPdf]);
    renderPage();
    await waitFor(() => expect(screen.getByText('Open')).toBeInTheDocument());
    const openLink = screen.getByText('Open').closest('a');
    expect(openLink).toHaveAttribute('href', '/api/publications/pub-1/file');
  });

  it('renders a Download link with the download query param', async () => {
    answerGet([releasedPdf]);
    renderPage();
    await waitFor(() => expect(screen.getByText('Download')).toBeInTheDocument());
    const downloadLink = screen.getByText('Download').closest('a');
    expect(downloadLink).toHaveAttribute('href', '/api/publications/pub-1/file?download=1');
  });
});
