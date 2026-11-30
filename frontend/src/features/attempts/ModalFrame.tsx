import React, { useEffect, useId, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface ModalFrameProps {
  open: boolean;
  onClose: () => void;
  title: string;
  role?: 'dialog' | 'alertdialog';
  maxWidthClass?: string;
  /** Disables Escape, backdrop click, and focus escape while a critical action (e.g. Submitting) runs. */
  locked?: boolean;
  header?: React.ReactNode;
  children: React.ReactNode;
  footer: React.ReactNode;
}

/**
 * Accessible viewport-bounded modal dialog aligned with DESIGN.md:
 * - max-height calc(100dvh - 32px) with independent scrollable body and sticky footer
 * - Focus trap (Tab / Shift+Tab wrap), initial focus on [data-autofocus] or first control
 * - Focus return on close, Escape and backdrop dismissal when unlocked
 */
export const ModalFrame: React.FC<ModalFrameProps> = ({
  open,
  onClose,
  title,
  role = 'dialog',
  maxWidthClass = 'max-w-[540px]',
  locked = false,
  header,
  children,
  footer,
}) => {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  useEffect(() => {
    if (!open) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const container = boxRef.current;
    if (container) {
      const preferred =
        container.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ??
        container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (preferred ?? container).focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!lockedRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (event.key === 'Tab' && container) {
        const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !container.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const active = document.activeElement;
      const shouldRestoreFocus =
        !active || active === document.body || (container ? container.contains(active) : false);
      if (shouldRestoreFocus && previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1000] grid place-items-center p-4">
      <div
        className="absolute inset-0 bg-[#1B1216]/55"
        aria-hidden="true"
        onClick={() => {
          if (!locked) onClose();
        }}
      />
      <div
        ref={boxRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative flex max-h-[calc(100dvh-32px)] w-full ${maxWidthClass} flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(27,18,22,0.32)] outline-none`}
      >
        <div className="shrink-0">
          {header ?? (
            <div className="px-6 pb-3 pt-6 sm:px-7 sm:pt-7">
              <h2 id={titleId} className="m-0 text-xl font-bold leading-snug text-[#1F2937]">
                {title}
              </h2>
            </div>
          )}
          {header && <span id={titleId} className="sr-only">{title}</span>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 sm:px-7">{children}</div>
        <div className="shrink-0 border-t border-[#F0EDE9] px-6 py-4 sm:px-7 sm:py-5">{footer}</div>
      </div>
    </div>
  );
};
