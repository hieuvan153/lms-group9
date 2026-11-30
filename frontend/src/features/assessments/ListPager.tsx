import React from 'react';
import { ApiMeta } from '../../shared/api/http';

interface ListPagerProps {
  /** The `meta` of the page shown: total, page and limit of the API. */
  meta: ApiMeta | undefined;
  /** Rows on the page shown. */
  shown: number;
  /** Plural noun of the rows, e.g. "questions". */
  noun: string;
  onPageChange: (page: number) => void;
}

const PAGE_BUTTON =
  'px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * The footer of a list: "Showing … of …" as on the Sprint 1 lists, with "Previous" and "Next"
 * (the pager of the UI prototype) once the API has more rows than one page.
 */
export function ListPager({ meta, shown, noun, onPageChange }: ListPagerProps) {
  const total = meta?.total ?? shown;
  const page = meta?.page ?? 1;
  const limit = meta?.limit || Math.max(shown, 1);
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = (page - 1) * limit + 1;
  const last = (page - 1) * limit + shown;

  return (
    <div className="px-5 py-3 border-t border-[#F1ECEE] flex items-center justify-between gap-3 flex-wrap text-[11px] text-gray-400 font-medium">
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
