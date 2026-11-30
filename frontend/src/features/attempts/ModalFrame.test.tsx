import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ModalFrame } from './ModalFrame';

const ModalHarness: React.FC<{ locked?: boolean; onCloseSpy?: () => void }> = ({
  locked = false,
  onCloseSpy,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open modal
      </button>
      <ModalFrame
        open={open}
        onClose={() => {
          onCloseSpy?.();
          setOpen(false);
        }}
        title="Confirm action"
        locked={locked}
        footer={
          <div>
            <button type="button" data-autofocus="true" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="button">Confirm</button>
          </div>
        }
      >
        <p>Dialog body content</p>
      </ModalFrame>
    </div>
  );
};

describe('ModalFrame', () => {
  it('AC-007-US3-01 traps Tab and Shift+Tab focus within the dialog and returns focus on Escape', () => {
    const onCloseSpy = vi.fn();
    render(<ModalHarness onCloseSpy={onCloseSpy} />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    trigger.focus();
    fireEvent.click(trigger);

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    const confirmBtn = screen.getByRole('button', { name: 'Confirm' });

    // Initial focus lands on [data-autofocus]
    expect(document.activeElement).toBe(cancelBtn);

    // Shift+Tab from first focusable wraps to last
    fireEvent.keyDown(document, { key: 'Shift' });
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Tab from last focusable wraps back to first
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(cancelBtn);

    // Escape closes unlocked dialog and returns focus to trigger
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCloseSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('AC-007-US3-01 ignores Escape while locked', () => {
    const onCloseSpy = vi.fn();
    render(<ModalHarness locked onCloseSpy={onCloseSpy} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open modal' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCloseSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
