import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { ItemSaveStatus } from './autosave';

export interface QuestionMapItem {
  itemId: string;
  orderNumber: number;
  answered: boolean;
  saveStatus: ItemSaveStatus;
}

export interface QuestionMapProps {
  items: readonly QuestionMapItem[];
  currentIndex: number;
  disabled?: boolean;
  onJumpTo: (index: number) => void;
}

function chipClasses(item: QuestionMapItem, isCurrent: boolean): string {
  const base =
    'inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-[10px] border text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50';
  const activeRing = isCurrent ? 'ring-2 ring-[#79152E] ring-offset-1' : '';

  if (item.saveStatus === 'not_saved') {
    return `${base} ${activeRing} border-[#D9A441] bg-[#FCEBD3] text-[#8A4B0B] hover:bg-[#F8DFBD]`;
  }
  if (item.answered) {
    return `${base} ${activeRing} border-[#B8DFC5] bg-[#E3F3E8] text-[#1F6B3B] hover:bg-[#D3ECDC]`;
  }
  return `${base} ${activeRing} border-[#D4CFCB] bg-white text-[#4B5563] hover:bg-[#F8F7F5]`;
}

function chipLabel(item: QuestionMapItem): string {
  if (item.saveStatus === 'not_saved') return `Question ${item.orderNumber}, not saved`;
  if (item.answered) return `Question ${item.orderNumber}, answered`;
  return `Question ${item.orderNumber}, not answered`;
}

/**
 * Single responsive question navigator (DESIGN.md):
 * - Mobile (< 1024px): compact horizontal scrollable strip above the questions
 * - Desktop (>= 1024px): sticky right-hand sidebar card with 5-column grid and legend
 */
export const QuestionMap: React.FC<QuestionMapProps> = ({
  items,
  currentIndex,
  disabled = false,
  onJumpTo,
}) => {
  const total = items.length;
  const answeredCount = items.filter((item) => item.answered).length;
  const firstUnansweredIndex = items.findIndex((item) => !item.answered);
  const progressPct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

  return (
    <aside className="order-first lg:order-last">
      <nav
        aria-label="Question map"
        className="rounded-2xl border border-[#EBE8E3] bg-white p-4 lg:sticky lg:top-24 lg:p-5"
      >
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="m-0 text-sm font-bold text-[#1F2937]">Question map</h2>
          <span className="text-xs font-semibold text-[#4B5563] tabular-nums">
            {answeredCount} of {total} answered
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Answered progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
          className="mb-3.5 h-2 w-full overflow-hidden rounded-full bg-[#F1F3F6] lg:mb-4"
        >
          <div
            className="h-full rounded-full bg-[#1F6B3B] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
          {items.map((item, idx) => (
            <button
              key={item.itemId}
              type="button"
              disabled={disabled}
              aria-label={chipLabel(item)}
              aria-current={idx === currentIndex ? 'true' : undefined}
              onClick={() => onJumpTo(idx)}
              className={chipClasses(item, idx === currentIndex)}
            >
              {item.orderNumber}
            </button>
          ))}
        </div>

        <div className="mt-3.5 hidden flex-wrap gap-x-4 gap-y-2 border-t border-[#F0EDE9] pt-3.5 text-xs text-[#4B5563] lg:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#B8DFC5] bg-[#E3F3E8]" aria-hidden="true" />
            Answered
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#D4CFCB] bg-white" aria-hidden="true" />
            Not answered
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#D9A441] bg-[#FCEBD3]" aria-hidden="true" />
            Not saved
          </span>
        </div>

        {firstUnansweredIndex !== -1 && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onJumpTo(firstUnansweredIndex)}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#D4A4B1] bg-white px-3.5 text-sm font-semibold text-[#79152E] hover:bg-[#FDF6F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50 lg:mt-4"
          >
            <span>Go to first unanswered</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </nav>
    </aside>
  );
};
