import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SaveStatus } from './SaveStatus';

describe('SaveStatus', () => {
  it('AC-007-US2-01 renders "Saving…" while a save is in progress and never shows "Saved"', () => {
    render(
      <SaveStatus
        info={{
          status: 'saving',
          lastSavedAt: '2026-11-28T10:05:30.000Z',
          retrying: false,
          errorMessage: null,
        }}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Saving…');
    expect(screen.getByRole('status')).not.toHaveTextContent(/Saved/);
  });

  it('AC-007-US2-01 renders "Saved" with the confirmation time only when status is saved', () => {
    render(
      <SaveStatus
        info={{
          status: 'saved',
          lastSavedAt: '2026-11-28T10:05:30.000Z',
          retrying: false,
          errorMessage: null,
        }}
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/^Saved \d{2}:\d{2}:\d{2}$/);
  });

  it('AC-007-US2-03 renders "Not saved" with "Retrying…" on transient failure or the reason on permanent failure', () => {
    const { rerender } = render(
      <SaveStatus
        info={{
          status: 'not_saved',
          lastSavedAt: '2026-11-28T10:05:30.000Z',
          retrying: true,
          errorMessage: null,
        }}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Not saved');
    expect(screen.getByRole('status')).toHaveTextContent('Retrying…');
    expect(screen.getByRole('status')).not.toHaveTextContent(/Saved \d{2}:/);

    rerender(
      <SaveStatus
        info={{
          status: 'not_saved',
          lastSavedAt: null,
          retrying: false,
          errorMessage: 'Answer is too long.',
        }}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Not saved');
    expect(screen.getByRole('status')).toHaveTextContent('Answer is too long.');
  });

  it('AC-007-US2-01 keeps a single persistent status live region across state changes', () => {
    const { rerender } = render(
      <SaveStatus
        info={{ status: 'idle', lastSavedAt: null, retrying: false, errorMessage: null }}
      />,
    );

    const statusNode = screen.getByRole('status');

    rerender(
      <SaveStatus
        info={{ status: 'saving', lastSavedAt: null, retrying: false, errorMessage: null }}
      />,
    );
    expect(screen.getByRole('status')).toBe(statusNode);

    rerender(
      <SaveStatus
        info={{
          status: 'saved',
          lastSavedAt: '2026-11-28T10:05:30.000Z',
          retrying: false,
          errorMessage: null,
        }}
      />,
    );
    expect(screen.getByRole('status')).toBe(statusNode);
  });
});
