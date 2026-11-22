import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { Publication, ReleasedMaterial } from './api';
import { MaterialLinkPage } from './MaterialLinkPage';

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

const released: ReleasedMaterial = {
  id: 'pub-1',
  classId: 'c1',
  title: 'Week 1 slides',
  category: 'lecture',
  unitType: 'week',
  unitNo: 1,
  sortOrder: 1,
  kind: 'file',
  fileName: 'week1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 2048,
  externalUrl: null,
  canOpenInBrowser: true,
  allowDownload: true,
};

function renderWith(answer: () => Promise<unknown>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/publications/pub-1') return answer() as never;
    return Promise.resolve({ data: [] }) as never;
  });
  renderWithProviders(
    <Routes>
      <Route path="/classes/:classId/materials/:publicationId" element={<MaterialLinkPage />} />
    </Routes>,
    { route: '/classes/c1/materials/pub-1' },
  );
}

describe('MaterialLinkPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the one entry with Open and Download, and a way back to the class materials', async () => {
    renderWith(() => Promise.resolve({ data: released }));
    expect(await screen.findByText('Week 1 slides')).toBeInTheDocument();
    expect(screen.getByText('Week 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open/ })).toHaveAttribute(
      'href',
      '/api/publications/pub-1/file',
    );
    expect(screen.getByRole('link', { name: /Download/ })).toHaveAttribute(
      'href',
      '/api/publications/pub-1/file?download=1',
    );
    expect(screen.getByRole('link', { name: /All materials of the class/ })).toHaveAttribute(
      'href',
      '/classes/c1/materials',
    );
  });

  it('marks a view-only file and offers no Download', async () => {
    renderWith(() => Promise.resolve({ data: { ...released, allowDownload: false } }));
    expect(await screen.findByText('View only')).toBeInTheDocument();
    expect(screen.queryByText('Download')).not.toBeInTheDocument();
  });

  it('opens an external link in a new tab', async () => {
    renderWith(() =>
      Promise.resolve({
        data: { ...released, kind: 'link', fileName: null, externalUrl: 'https://example.org/r' },
      }),
    );
    const link = await screen.findByRole('link', { name: /Open link/ });
    expect(link).toHaveAttribute('href', 'https://example.org/r');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows a lecturer the entry from the publication', async () => {
    const publication = {
      id: 'pub-1',
      classId: 'c1',
      material: { id: 'mat-1', title: 'Week 1 slides', category: 'lecture' },
      version: {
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
      unitType: 'week',
      unitNo: 1,
      sortOrder: 1,
      status: 'published',
      visibility: 'shown',
      releaseAt: null,
      availableUntil: null,
      allowDownload: false,
      publishedBy: null,
      publishedAt: null,
    } as Publication;
    renderWith(() => Promise.resolve({ data: publication }));
    expect(await screen.findByText('Week 1 slides')).toBeInTheDocument();
    expect(screen.getByText('View only')).toBeInTheDocument();
  });

  it('shows not allowed when the server refuses the entry', async () => {
    renderWith(() =>
      Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
    );
    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });
});
