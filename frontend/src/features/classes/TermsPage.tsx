import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Term, useTerms } from './api';
import { DeleteTermDialog, TermDialog } from './TermDialog';
import { useSession } from '../../shared/api/session';
import { ApiError } from '../../shared/api/http';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const PAGE_LIMIT = 100;

const ROW_BUTTON =
  'px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer';
const ROW_BUTTON_DANGER =
  'px-2.5 py-1 text-xs font-semibold text-[#BA5974] bg-white border border-[#F4D9DF] rounded-lg hover:bg-[#FFDCE4]/50 transition-colors cursor-pointer';

type EditTarget = Term | 'new' | null;

/**
 * Terms (/admin/terms), US-1.1 / UC-18: list, create, edit and delete academic terms.
 * Dates are shown as the server sends them (YYYY-MM-DD).
 */
export const TermsPage: React.FC = () => {
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [deleteTarget, setDeleteTarget] = useState<Term | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const { data, isLoading, error: listError } = useTerms({ limit: PAGE_LIMIT });
  const terms = data?.items ?? [];
  const total = data?.meta?.total ?? terms.length;

  if (roleView && roleView !== 'ADMIN') {
    return <NotAllowedPage />;
  }
  if (listError instanceof ApiError && listError.status === 403) {
    return <NotAllowedPage />;
  }

  const listErrorMessage = listError ? getErrorMessage(listError, 'Could not load terms.') : null;

  return (
    <div data-testid="terms-page" className="w-full">
      <ErrorBanner message={listErrorMessage} />

      {successBanner && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded-xl bg-[#DBF5E7] border border-[#009D57]/25 text-[#009D57] text-xs font-semibold flex items-center justify-between"
        >
          <span>● {successBanner}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setSuccessBanner(null)}
            className="text-[#009D57] hover:opacity-75 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="max-w-xl">
          <div className="text-xs font-semibold text-[#79152E] mb-1">
            Administration · Classes and enrollment
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
            Terms
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Keep the academic terms. A term that has classes cannot be deleted.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditTarget('new')}
          className="inline-flex items-center gap-2 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New term</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading terms...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-3 font-semibold">Name</th>
                  <th className="py-3 px-3 font-semibold">Start</th>
                  <th className="py-3 px-3 font-semibold">End</th>
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {terms.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-gray-900 whitespace-nowrap">
                      {t.code}
                    </td>
                    <td className="py-3 px-3 text-gray-800">{t.name}</td>
                    <td className="py-3 px-3 font-mono text-gray-700 whitespace-nowrap">
                      {t.startDate}
                    </td>
                    <td className="py-3 px-3 font-mono text-gray-700 whitespace-nowrap">
                      {t.endDate}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditTarget(t)}
                          className={ROW_BUTTON}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className={ROW_BUTTON_DANGER}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {terms.length === 0 && !listError && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400 text-xs">
                      No terms yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-[#F1ECEE] text-[11px] text-gray-400 font-medium">
          Showing {terms.length} of {total} terms
        </div>
      </div>

      {editTarget && (
        <TermDialog
          key={editTarget === 'new' ? 'new' : editTarget.id}
          term={editTarget === 'new' ? null : editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={setSuccessBanner}
        />
      )}

      {deleteTarget && (
        <DeleteTermDialog
          key={deleteTarget.id}
          term={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={setSuccessBanner}
        />
      )}
    </div>
  );
};
