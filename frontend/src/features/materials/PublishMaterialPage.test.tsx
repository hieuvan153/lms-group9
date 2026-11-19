import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import { PublishMaterialPage } from './PublishMaterialPage';
import type { Material, Publication } from './api';
import type { ClassDetail } from '../classes/api';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

const classDetail: ClassDetail = {
  id: 'c1',
  classCode: 'SE101-A',
  status: 'active',
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  term: { id: 'term-1', code: '2026.1', name: 'Term 1' },
  myRole: 'responsible',
  readOnly: false,
  canManageRoster: true,
  responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
  rosterDelegated: false,
};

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

const publication: Publication = {
  id: 'pub-1',
  classId: 'c1',
  material: { id: 'mat-1', title: 'Week 1 Slides', category: 'lecture' },
  version: material.latestVersion,
  unitType: 'week',
  unitNo: 1,
  sortOrder: 1,
  status: 'published',
  visibility: 'shown',
  releaseAt: null,
  availableUntil: null,
  allowDownload: true,
  publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
  publishedAt: '2026-11-02T00:00:00.000Z',
};

function answerGets(publications: unknown, materials: unknown): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path.includes('/publications')) {
      return Promise.resolve({ data: publications } as never);
    }
    if (path.includes('/materials')) {
      return Promise.resolve({ data: materials } as never);
    }
    return Promise.resolve({ data: [] } as never);
  });
}

function renderPage(): void {
  renderWithProviders(<PublishMaterialPage classDetail={classDetail} />);
}

describe('PublishMaterialPage (lecturer view)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(http.get).mockImplementation(() => new Promise(() => undefined));
  });

  it('renders a loading state while fetching', () => {
    renderPage();
    expect(screen.getByText(/Loading materials/i)).toBeInTheDocument();
  });

  it('renders the course materials table with a published item and visibility badge', async () => {
    answerGets([publication], [material]);
    renderPage();

    await waitFor(() => expect(screen.getByText('Week 1 Slides')).toBeInTheDocument());
    expect(screen.getByText('Shown')).toBeInTheDocument();
    expect(screen.getByText('v1 · PDF')).toBeInTheDocument();
  });

  it('shows a Publish button for a material that has no publication', async () => {
    answerGets([], [material]);
    renderPage();

    await waitFor(() => expect(screen.getByText('Week 1 Slides')).toBeInTheDocument());
    expect(screen.getByText('Publish')).toBeInTheDocument();
  });

  it('shows a Hide button for a shown publication and calls the hide endpoint', async () => {
    answerGets([publication], [material]);
    vi.mocked(http.post).mockResolvedValue({ data: { ...publication, visibility: 'hidden' } } as never);
    renderPage();

    await waitFor(() => expect(screen.getByText('Hide')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Hide'));

    await waitFor(() =>
      expect(vi.mocked(http.post)).toHaveBeenCalledWith('/publications/pub-1/hide'),
    );
  });

  it('shows a Show button for a hidden publication', async () => {
    answerGets([{ ...publication, visibility: 'hidden', status: 'hidden' }], [material]);
    renderPage();

    await waitFor(() => expect(screen.getByText('Show')).toBeInTheDocument());
  });
});
