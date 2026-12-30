import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClassSummary, useClasses, useMyClasses } from './api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { ErrorBanner } from '../../shared/ui/FormField';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { CLASS_ROLE_LABELS, getErrorMessage, greetingFor } from '../../shared/ui/format';

/**
 * UI 2: MyClassesPage (or Admin Classes Management)
 * Redesigned with exact motif, soft pink hero card, stats row, pill filters, and clean table.
 */
export const MyClassesPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const isAdminView = roleView === 'ADMIN';
  const myClasses = useMyClasses(roleView !== null && !isAdminView);
  const adminClasses = useClasses({ limit: 100 }, isAdminView);
  const allClasses: ClassSummary[] = useMemo(
    () => (isAdminView ? adminClasses.data?.items : myClasses.data) ?? [],
    [isAdminView, adminClasses.data, myClasses.data],
  );
  const listError = isAdminView ? adminClasses.error : myClasses.error;
  // Until the role view is known neither list is requested, so that state counts as loading too.
  const isLoading = roleView === null || (isAdminView ? adminClasses.isLoading : myClasses.isLoading);

  const [termFilter, setTermFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'active' | 'closed'>('all');
  const [search, setSearch] = useState('');

  const openClass = (classId: string) => {
    // The class index route redirects to the first tab the user may open, so a
    // supporting lecturer without roster delegation lands on Materials instead of
    // being shown "Not allowed" on the Roster tab.
    navigate(`/classes/${classId}`);
  };

  const roleFilteredClasses = useMemo(() => {
    return allClasses.filter((cls) => {
      if (roleView === 'LECTURER') {
        // Draft classes are strictly hidden from lecturers
        if (cls.status === 'draft') return false;
        return cls.myRole === 'responsible' || cls.myRole === 'supporting';
      }
      if (roleView === 'STUDENT') {
        // Draft classes are strictly hidden from students
        if (cls.status === 'draft') return false;
        return cls.myRole === 'student';
      }
      // ADMIN sees all classes (draft, active, closed)
      return true;
    });
  }, [allClasses, roleView]);

  const distinctTerms = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>();
    for (const c of roleFilteredClasses) {
      map.set(c.term.id, c.term);
    }
    return Array.from(map.values());
  }, [roleFilteredClasses]);

  const isAdmin = roleView === 'ADMIN';
  const effectiveStatusFilter = !isAdmin && statusFilter === 'draft' ? 'all' : statusFilter;

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roleFilteredClasses.filter((cls: ClassSummary) => {
      if (termFilter && cls.term.id !== termFilter) {
        return false;
      }
      if (effectiveStatusFilter !== 'all' && cls.status.toLowerCase() !== effectiveStatusFilter) {
        return false;
      }
      if (
        q &&
        !cls.classCode.toLowerCase().includes(q) &&
        !cls.course.code.toLowerCase().includes(q) &&
        !cls.course.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [roleFilteredClasses, termFilter, effectiveStatusFilter, search]);

  const totalCount = roleFilteredClasses.length;
  const activeCount = roleFilteredClasses.filter((c) => c.status === 'active').length;
  const closedCount = roleFilteredClasses.filter((c) => c.status === 'closed').length;

  return (
    <div data-testid="my-classes-page" className="w-full">
      <ErrorBanner
        message={listError ? getErrorMessage(listError, 'Could not load classes.') : null}
      />
      {/* Hero Banner Card */}
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 sm:p-7 relative overflow-hidden mb-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
        <div className="max-w-xl z-10">
          <div className="text-xs font-semibold text-[#79152E] mb-1">
            {greetingFor(new Date())}{user ? `, ${user.fullName}` : ''}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
            {isAdmin ? 'Classes' : 'My classes'}
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            {isAdmin
              ? 'University-wide class administration and curriculum oversight.'
              : `${roleView === 'STUDENT' ? 'Classes you are enrolled in' : 'Classes you teach or support'}. Closed classes open read-only.`}
          </p>
        </div>

        {/* Cute Illustration SVG */}
        <div className="flex-shrink-0 flex items-center justify-end">
          <svg className="w-64 h-32 select-none" viewBox="0 0 260 130" fill="none">
            {/* Desk line */}
            <rect x="20" y="100" width="220" height="6" rx="3" fill="#D7A97A" />
            <rect x="35" y="106" width="6" height="20" rx="2" fill="#C49363" />
            <rect x="219" y="106" width="6" height="20" rx="2" fill="#C49363" />

            {/* Floating class tag badge */}
            <g transform="translate(15, 15)">
              <rect width="80" height="38" rx="8" fill="#FFFFFF" stroke="#EBE8E3" strokeWidth="1" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.04))" />
              <text x="10" y="16" fontSize="11" fontWeight="700" fill="#79152E">SE101</text>
              <circle cx="68" cy="12" r="5" fill="#DBF5E7" />
              <path d="M66 12 L67.5 13.5 L70.5 10.5" stroke="#009D57" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="10" y="24" width="45" height="3" rx="1.5" fill="#FAEDEF" />
              <rect x="10" y="29" width="30" height="3" rx="1.5" fill="#FAEDEF" />
            </g>

            {/* Stack of books */}
            <rect x="110" y="90" width="30" height="4" rx="1.5" fill="#79152E" />
            <rect x="112" y="85" width="28" height="4" rx="1.5" fill="#EAB308" />
            <rect x="109" y="80" width="32" height="4" rx="1.5" fill="#009D57" />

            {/* Coffee mug with steam */}
            <rect x="195" y="88" width="12" height="12" rx="2.5" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1" />
            <path d="M207 91 C210 91 210 97 207 97" stroke="#E5E7EB" strokeWidth="1" fill="none" />
            <path d="M198 83 Q200 80 198 77" stroke="#BA5974" strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.6" />
            <path d="M203 83 Q205 80 203 77" stroke="#BA5974" strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.6" />

            {/* Houseplant */}
            <ellipse cx="225" cy="100" rx="8" ry="3" fill="#B45309" opacity="0.2" />
            <path d="M221 94 L229 94 L227 100 L223 100 Z" fill="#D97706" />
            <path d="M225 94 C222 88 221 82 225 80 C227 84 227 90 225 94 Z" fill="#059669" />
            <path d="M225 94 C230 89 233 85 231 82 C229 86 227 91 225 94 Z" fill="#10B981" />

            {/* Student girl */}
            {/* Body / Sweater */}
            <path d="M150 100 C150 82 176 82 176 100 Z" fill="#912240" />
            {/* Neck */}
            <rect x="160" y="74" width="6" height="8" rx="2" fill="#FED7AA" />
            {/* Head */}
            <ellipse cx="163" cy="66" rx="9" ry="10" fill="#FED7AA" />
            {/* Hair */}
            <path d="M153 66 C153 54 173 54 173 66 C173 68 171 73 171 77 C168 76 167 67 163 67 C159 67 158 76 155 77 C155 73 153 68 153 66 Z" fill="#4B281E" />
            {/* Smile & eyes */}
            <circle cx="160" cy="66" r="1" fill="#4B281E" />
            <circle cx="166" cy="66" r="1" fill="#4B281E" />
            <path d="M161 70 Q163 72 165 70" stroke="#4B281E" strokeWidth="0.8" strokeLinecap="round" fill="none" />

            {/* Laptop */}
            <rect x="146" y="87" width="28" height="13" rx="1.5" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="0.8" />
            <path d="M142 100 L178 100" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="160" cy="93.5" r="2" fill="#79152E" />
          </svg>
        </div>
      </div>

      {/* 3 Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {/* Total */}
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-[#FAEDEF] flex items-center justify-center text-[#79152E] flex-shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <div>
            <div className="text-xl font-extrabold text-gray-900 leading-none">{totalCount}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Classes in total</div>
          </div>
        </div>

        {/* Active */}
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-[#DBF5E7] flex items-center justify-center text-[#009D57] flex-shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <div className="text-xl font-extrabold text-gray-900 leading-none">{activeCount}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Active this term</div>
          </div>
        </div>

        {/* Closed */}
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-[#F1F3F6] flex items-center justify-center text-gray-600 flex-shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <div>
            <div className="text-xl font-extrabold text-gray-900 leading-none">{closedCount}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Closed, read-only</div>
          </div>
        </div>
      </div>

      {/* Toolbar: Search, Term dropdown, Pill filter group, Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          {/* Search bar */}
          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="search"
              placeholder="Search by class or course code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] shadow-xs"
            />
          </div>

          {/* Term selector */}
          <div className="relative">
            <select
              aria-label="Term"
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value)}
              className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]"
            >
              <option value="">Term All terms</option>
              {distinctTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  Term {t.code}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
              ▾
            </div>
          </div>

          {/* Status pill group */}
          <div className="inline-flex bg-white border border-gray-200 rounded-xl p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                effectiveStatusFilter === 'all'
                  ? 'bg-[#79152E] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              All
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setStatusFilter('draft')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  effectiveStatusFilter === 'draft'
                    ? 'bg-[#79152E] text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Draft
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                effectiveStatusFilter === 'active'
                  ? 'bg-[#79152E] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('closed')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                effectiveStatusFilter === 'closed'
                  ? 'bg-[#79152E] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Closed
            </button>
          </div>
        </div>

        {/* Counter */}
        <div className="text-xs font-semibold text-gray-500 whitespace-nowrap self-end sm:self-center">
          {filteredClasses.length} {filteredClasses.length === 1 ? 'class' : 'classes'}
        </div>
      </div>

      {/* Classes Table */}
      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading classes...</div>
        ) : listError ? null : roleFilteredClasses.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">You have no classes yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3.5 px-5 font-semibold">Class</th>
                  <th className="py-3.5 px-5 font-semibold">Course</th>
                  <th className="py-3.5 px-5 font-semibold">Term</th>
                  <th className="py-3.5 px-5 font-semibold min-w-[130px] w-36 whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-5 font-semibold">
                    {roleView === 'ADMIN' ? 'Responsible lecturer' : 'My role'}
                  </th>
                  <th className="py-3.5 px-5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {filteredClasses.map((cls) => {
                  const isClosed = cls.status === 'closed';
                  const isSE = cls.classCode.startsWith('SE');

                  return (
                    <tr key={cls.id} className="hover:bg-[#FCFBF9] transition-colors">
                      {/* Class code with icon */}
                      <td className="py-3.5 px-5 font-semibold text-gray-900 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          {isSE ? (
                            <div className="w-7 h-7 rounded-lg bg-[#79152E] text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                              &lt;/&gt;
                            </div>
                          ) : (
                            <div className="w-7 h-7 rounded-lg bg-[#1D4E89] text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2 1.5 3 3.5 3h9c2 0 3.5-1 3.5-3V7c0-2-1.5-3-3.5-3h-9C5.5 4 4 5 4 7z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 11h16M4 15h16" />
                              </svg>
                            </div>
                          )}
                          <span>{cls.classCode}</span>
                        </div>
                      </td>

                      {/* Course */}
                      <td className="py-3.5 px-5 text-gray-800 font-medium">
                        {cls.course.code} {cls.course.title}
                      </td>

                      {/* Term */}
                      <td className="py-3.5 px-5 text-gray-600 whitespace-nowrap">
                        {cls.term.code}
                      </td>

                      {/* Status badge */}
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <StatusBadge status={cls.status} />
                      </td>

                      {/* Role or Responsible Lecturer */}
                      <td className="py-3.5 px-5 text-gray-700 whitespace-nowrap">
                        {roleView === 'ADMIN'
                          ? cls.responsibleLecturer?.fullName ?? '—'
                          : cls.myRole
                            ? CLASS_ROLE_LABELS[cls.myRole] ?? cls.myRole
                            : '—'}
                      </td>

                      {/* Action button */}
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {isClosed ? (
                          <button
                            type="button"
                            onClick={() => openClass(cls.id)}
                            className="inline-flex items-center justify-center px-4 py-1.5 text-xs font-semibold text-[#79152E] border border-[#79152E] rounded-lg hover:bg-[#FAEDEF] transition-colors whitespace-nowrap"
                          >
                            View only
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openClass(cls.id)}
                            className="inline-flex items-center justify-center px-5 py-1.5 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors whitespace-nowrap"
                          >
                            Open
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {filteredClasses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-400 text-xs">
                      No classes match the filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
