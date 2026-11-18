import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ImportSummaryPanel } from './ImportSummaryPanel';

describe('ImportSummaryPanel', () => {
  it('shows no file name when none is given', () => {
    render(<ImportSummaryPanel summary={null} errorMessage="The file is not a valid roster." onClose={() => undefined} />);

    const panel = screen.getByRole('region', { name: /import from excel - result/i });
    expect(panel).toHaveTextContent('The file is not a valid roster.');
    expect(panel).not.toHaveTextContent('.xlsx');
  });
});
