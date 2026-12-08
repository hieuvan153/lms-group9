import React from 'react';
import type { ApiMeta } from '../../shared/api/http';

interface ResultsPagerProps {
  meta: ApiMeta | undefined;
  shown: number;
  noun: string;
  onPageChange: (page: number) => void;
}

const PAGE_BUTTON =
  'px-3 min-h-9 text-xs font-semibold text-[#79152E] bg-white border border-[#D4A4B1] rounded-lg hover:bg-[#FAEDEF] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * The footer of a paged list of this feature: "Showing 1–100 of 250 attempts" with "Previous" and
 * "Next". Its own copy, in the grey of Sprint 3 (`#4B5563`, G30); a feature folder does not import
 * the pager of another one (Architecture 3.4).
 */
export function ResultsPager({ meta, shown, noun, onPageChange }: ResultsPagerProps) {
  const total = meta?.total ?? shown;
  const page = meta?.page ?? 1;
  const limit = meta?.limit || Math.max(shown, 1);
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = (page - 1) * limit + 1;
  const last = (page - 1) * limit + shown;

  return (
    <div className="px-5 py-3 border-t border-[#EBE8E3] flex items-center justify-between gap-3 flex-wrap text-xs text-[#4B5563] font-medium">
      <span>
        {pages > 1 && shown > 0
          ? `Showing ${first}–${last} of ${total} ${noun}`
          : `Showing ${shown} of ${total} ${noun}`}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={PAGE_BUTTON}
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className={PAGE_BUTTON}
            disabled={page >= pages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
