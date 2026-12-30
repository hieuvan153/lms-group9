import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ImportSummary } from './api';
import { ImportSummaryPanel } from './ImportSummaryPanel';

function summaryOf(counts: Partial<ImportSummary>): ImportSummary {
  return { totalRows: 2, enrolled: 0, created: 0, skipped: 0, rejected: 0, details: [], ...counts };
}

describe('ImportSummaryPanel', () => {
  it('shows no file name when none is given', () => {
    render(<ImportSummaryPanel summary={null} errorMessage="The file is not a valid roster." onClose={() => undefined} />);

    const panel = screen.getByRole('region', { name: /import from excel - result/i });
    expect(panel).toHaveTextContent('The file is not a valid roster.');
    expect(panel).not.toHaveTextContent('.xlsx');
  });

  it('shows no check mark when the whole file is refused', () => {
    render(<ImportSummaryPanel summary={null} errorMessage="The file is not a valid roster." onClose={() => undefined} />);

    expect(screen.queryByText('✓')).not.toBeInTheDocument();
  });

  it('shows no check mark when every row is rejected', () => {
    render(<ImportSummaryPanel summary={summaryOf({ rejected: 2 })} errorMessage={null} onClose={() => undefined} />);

    expect(screen.queryByText('✓')).not.toBeInTheDocument();
  });

  it('shows the check mark when at least one student is enrolled', () => {
    render(<ImportSummaryPanel summary={summaryOf({ enrolled: 1, rejected: 1 })} errorMessage={null} onClose={() => undefined} />);

    expect(screen.getByText('✓')).toBeInTheDocument();
  });
});
