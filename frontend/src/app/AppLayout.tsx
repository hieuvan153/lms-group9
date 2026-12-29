import React from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { RoleType, signOut, useSession } from '../shared/api/session';
import { useClass } from '../features/classes/api';
import { NotificationBell } from '../features/notifications/NotificationBell';
import { headerBreadcrumb } from './header-breadcrumb';
import { SYSTEM_ROLE_LABELS } from '../shared/ui/format';
import { roleViewOptions, useRoleView } from './role-view';

export const AppLayout: React.FC = () => {
  const { data: user } = useSession();
  const navigate = useNavigate();
  const roles = user?.roles ?? ['LECTURER', 'STUDENT', 'ADMIN'];
  const [roleView, setRoleView] = useRoleView(roles);
  const viewOptions = roleViewOptions(user?.roles ?? []);
  const location = useLocation();

  const classMatch = useMatch('/classes/:classId/*');
  const classId = classMatch?.params.classId;
  const { data: classDetail, error: classError } = useClass(classId);

  const isMaterialsRoute = location.pathname.includes('/materials');
  const isRosterRoute = location.pathname.includes('/roster') || Boolean(classId);
  const isAssessmentsRoute = location.pathname.startsWith('/my-assessments');
  const isProgressRoute = location.pathname.startsWith('/my-progress');
  const isMyResultsRoute = location.pathname.startsWith('/my-results');
  const isAccountsRoute =
    location.pathname.startsWith('/accounts') || location.pathname.startsWith('/admin/users');

  const path = location.pathname;
  /** The lecturer pages of feature 005: the bank list, a bank, a question and its editor. */
  const isQuestionBankRoute = path.startsWith('/question-banks') || path.startsWith('/questions/');

  // Dynamic breadcrumb matching role and active page; the class page shows its own code.
  const breadcrumb = headerBreadcrumb(
    path,
    roleView,
    classId && classDetail && !classError ? { id: classId, code: classDetail.classCode } : null,
  );

  const isAdmin = roleView === 'ADMIN';
  const isStudent = roleView === 'STUDENT';

  const handleRoleChange = (nextRole: RoleType) => {
    setRoleView(nextRole);
    if (nextRole !== 'ADMIN' && (isAccountsRoute || ['/admin/audit-log', '/admin/backups'].includes(path))) {
      navigate('/classes');
    } else if (
      nextRole !== 'STUDENT' &&
      (isAssessmentsRoute || isProgressRoute || isMyResultsRoute)
    ) {
      navigate('/classes');
    } else if (
      nextRole === 'STUDENT' &&
      (location.pathname.includes('/roster') || location.pathname.includes('/participation')) &&
      classId
    ) {
      navigate(`/classes/${classId}/materials`);
    } else if (
      nextRole === 'ADMIN' &&
      (isMaterialsRoute ||
        location.pathname.includes('/announcements') ||
        location.pathname.includes('/participation')) &&
      classId
    ) {
      navigate(`/classes/${classId}/roster`);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/sign-in');
  };

  return (
    <div className="min-h-screen flex bg-[#F8F7F5]">
      {/* Left Maroon Sidebar */}
      <aside
        className="w-[230px] sm:w-[240px] flex-shrink-0 bg-[#79152E] text-white flex flex-col justify-between select-none relative overflow-hidden"
        style={{ minHeight: '100vh' }}
        aria-label="Sidebar navigation"
      >
        <div>
          {/* Brand header */}
          <div className="p-5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white text-[#79152E] font-black text-lg flex items-center justify-center shadow-sm">
              L
            </div>
            <div>
              <div className="font-bold text-base leading-tight tracking-wide text-white">LMS</div>
              <div className="text-[11px] text-white/70 leading-tight">Learning &amp; Assessment</div>
            </div>
          </div>

          {/* Navigation Items - Dynamically adapted per Role */}
          <nav className="px-3 pt-2 space-y-6">
            {/* WORKSPACE: Displayed for Lecturer & Student, NOT for Admin */}
            {!isAdmin && (
              <div>
                <div className="text-xs font-semibold text-white/75 uppercase tracking-wider px-3 mb-1.5">
                  Workspace
                </div>
                <NavLink
                  to="/classes"
                  end
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isActive && !isRosterRoute
                        ? 'bg-[#912240] text-white shadow-xs'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`
                  }
                >
                  <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  <span>My classes</span>
                </NavLink>

                {/* Question banks of feature 005 (T006): lecturers only, not in the Student view */}
                {roleView === 'LECTURER' && (
                  <NavLink
                    to="/question-banks"
                    className={({ isActive }) =>
                      `mt-0.5 flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive || isQuestionBankRoute
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Question banks</span>
                  </NavLink>
                )}

                {/* Exam approvals of feature 006 (T009): lecturers only; the API lists the requests of the subject groups the lecturer leads */}
                {roleView === 'LECTURER' && (
                  <NavLink
                    to="/exam-approvals"
                    className={({ isActive }) =>
                      `mt-0.5 flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    <span>Exam approvals</span>
                  </NavLink>
                )}

                {isStudent && (
                  <NavLink
                    to="/my-assessments"
                    className={({ isActive }) =>
                      `mt-1 flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    <span>Assessments</span>
                  </NavLink>
                )}

                {/* Published results of the student (feature 009, T006) */}
                {isStudent && (
                  <NavLink
                    to="/my-results"
                    className={({ isActive }) =>
                      `mt-0.5 flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>My results</span>
                  </NavLink>
                )}

                {isStudent && (
                  <NavLink
                    to="/my-progress"
                    className={({ isActive }) =>
                      `mt-0.5 flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <span>My progress</span>
                  </NavLink>
                )}

                <NavLink
                  to="/notifications"
                  className={({ isActive }) =>
                    `mt-0.5 flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#912240] text-white shadow-xs'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`
                  }
                >
                  <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <span>Notifications</span>
                </NavLink>
              </div>
            )}

            {/* ADMINISTRATION: Displayed ONLY for Admin */}
            {isAdmin && (
              <div>
                <div className="text-[11px] font-semibold text-white/50 uppercase tracking-wider px-3 mb-1.5">
                  Administration
                </div>
                <div className="space-y-0.5">
                  <NavLink
                    to="/accounts"
                    end
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive || isAccountsRoute
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span>Accounts</span>
                  </NavLink>

                  <NavLink
                    to="/admin/courses"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <span>Courses</span>
                  </NavLink>

                  <NavLink
                    to="/admin/terms"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span>Terms</span>
                  </NavLink>

                  {/* Classes management for Admin (feature 003, T027) */}
                  <NavLink
                    to="/admin/classes"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                    </svg>
                    <span>Classes</span>
                  </NavLink>

                  {/* Question banks and their grants (feature 005, T006) */}
                  <NavLink
                    to="/admin/question-banks"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Question banks</span>
                  </NavLink>

                  {/* Exam windows of midterm and final exams (feature 006, T009) */}
                  <NavLink
                    to="/admin/exam-windows"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Exam windows</span>
                  </NavLink>

                  {[
                    ['/admin/audit-log', 'Audit log'],
                    ['/admin/backups', 'Backups'],
                  ].map(([to, label]) => (
                    <NavLink
                      key={to}
                      to={to}
                      className={({ isActive }) =>
                        'block rounded-xl py-2 pl-10 pr-3 text-xs font-medium transition-colors ' +
                        (isActive ? 'bg-[#912240] text-white shadow-xs' : 'text-white/80 hover:bg-white/10 hover:text-white')
                      }
                    >
                      {label}
                    </NavLink>
                  ))}

                  <NavLink
                    to="/notifications"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#912240] text-white shadow-xs'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    <span>Notifications</span>
                  </NavLink>
                </div>
              </div>
            )}
          </nav>
        </div>

        {/* Bottom Campus Building Watermark illustration (matching exact image) */}
        <div className="pointer-events-none w-full select-none mt-auto">
          <svg viewBox="0 0 320 120" width="100%" className="h-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Ground bar */}
            <rect x="0" y="110" width="320" height="10" fill="rgba(255,255,255,0.07)" />

            {/* Left building */}
            <rect x="12" y="35" width="68" height="75" fill="rgba(255,255,255,0.08)" />
            {/* 6 square windows (2x3) */}
            <rect x="22" y="47" width="10" height="10" fill="rgba(255,255,255,0.15)" />
            <rect x="41" y="47" width="10" height="10" fill="rgba(255,255,255,0.15)" />
            <rect x="60" y="47" width="10" height="10" fill="rgba(255,255,255,0.15)" />
            <rect x="22" y="69" width="10" height="10" fill="rgba(255,255,255,0.15)" />
            <rect x="41" y="69" width="10" height="10" fill="rgba(255,255,255,0.15)" />
            <rect x="60" y="69" width="10" height="10" fill="rgba(255,255,255,0.15)" />

            {/* Left tree */}
            <rect x="88" y="70" width="4" height="40" fill="rgba(255,255,255,0.10)" />
            <circle cx="90" cy="74" r="15" fill="rgba(255,255,255,0.11)" />

            {/* Center building (School hall with gable roof) */}
            <polygon points="102,110 102,52 160,16 218,52 218,110" fill="rgba(255,255,255,0.09)" />
            
            {/* Clock / round circle window */}
            <circle cx="160" cy="46" r="9" fill="rgba(255,255,255,0.18)" />

            {/* Arch doorway */}
            <path d="M 143,110 L 143,79 A 17,17 0 0,1 177,79 L 177,110 Z" fill="rgba(0,0,0,0.22)" />

            {/* Pill windows to left of door */}
            <rect x="116" y="80" width="9" height="11" rx="4.5" fill="rgba(255,255,255,0.16)" />
            <rect x="116" y="94" width="9" height="11" rx="4.5" fill="rgba(255,255,255,0.16)" />

            {/* Pill windows to right of door */}
            <rect x="188" y="82" width="9" height="11" rx="4.5" fill="rgba(255,255,255,0.16)" />
            <rect x="188" y="95" width="9" height="11" rx="4.5" fill="rgba(255,255,255,0.16)" />
            <rect x="202" y="83" width="9" height="11" rx="4.5" fill="rgba(255,255,255,0.16)" />
            <rect x="202" y="96" width="9" height="11" rx="4.5" fill="rgba(255,255,255,0.16)" />

            {/* Right building */}
            <rect x="236" y="55" width="64" height="55" fill="rgba(255,255,255,0.08)" />
            {/* 4 square windows (2x2) */}
            <rect x="246" y="65" width="11" height="11" fill="rgba(255,255,255,0.15)" />
            <rect x="266" y="65" width="11" height="11" fill="rgba(255,255,255,0.15)" />
            <rect x="246" y="84" width="11" height="11" fill="rgba(255,255,255,0.15)" />
            <rect x="266" y="84" width="11" height="11" fill="rgba(255,255,255,0.15)" />

            {/* Right tree */}
            <rect x="303" y="75" width="4" height="35" fill="rgba(255,255,255,0.10)" />
            <circle cx="305" cy="78" r="13" fill="rgba(255,255,255,0.10)" />
          </svg>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-canvas-dots">
        {/* Top Header */}
        <header className="h-14 px-4 sm:px-8 flex items-center justify-between gap-3 border-b border-[#EBE8E3] bg-[#F8F7F5]/85 backdrop-blur-xs sticky top-0 z-20">
          {/* Breadcrumb */}
          <nav aria-label="Header breadcrumb" className="min-w-0 truncate text-xs text-gray-500 font-medium tracking-tight">
            {breadcrumb.map((segment, index) => {
              const isLast = index === breadcrumb.length - 1;
              const isLink = Boolean(segment.to) && segment.to !== path;
              // Only the last segment, and only as text (the current page), is `aria-current`.
              return (
                <React.Fragment key={index}>
                  {index > 0 && ' / '}
                  {isLink && segment.to ? (
                    <Link to={segment.to} className="hover:underline">
                      {segment.label}
                    </Link>
                  ) : (
                    <span aria-current={isLast ? 'page' : undefined}>{segment.label}</span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Notification Bell (feature 011, T012) */}
            <NotificationBell />

            {/* View as: only for a user with several roles (AC-002-US4-07) */}
            {roleView && viewOptions.length > 1 && (
              <div className="relative inline-block">
                <select
                  aria-label="View as"
                  value={roleView}
                  onChange={(e) => handleRoleChange(e.target.value as RoleType)}
                  className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-1.5 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#79152E]/15"
                >
                  {viewOptions.map((role) => (
                    <option key={role} value={role}>{`View as ${SYSTEM_ROLE_LABELS[role]}`}</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
                  ▾
                </div>
              </div>
            )}

            {/* User Profile */}
            <div className="flex items-center gap-2.5 pl-1 sm:pl-2">
              <div className="w-8 h-8 shrink-0 rounded-full bg-[#FAEDEF] border border-[#F4D9DF] flex items-center justify-center text-[#79152E] font-semibold text-xs overflow-hidden">
                <span role="img" aria-label="avatar">👩‍🏫</span>
              </div>
              <span className="text-xs font-semibold text-gray-800 hidden sm:inline whitespace-nowrap">
                {user?.fullName ?? 'Nguyen Tra My'}
              </span>
            </div>

            {user?.hasLocalPassword && (
              <NavLink
                to="/change-password"
                state={{ from: location.pathname + location.search }}
                className="text-xs font-medium text-gray-600 hover:text-[#79152E] hover:underline hidden md:inline whitespace-nowrap"
              >
                Change password
              </NavLink>
            )}

            {/* Sign out */}
            <button
              type="button"
              className="text-xs font-medium text-[#79152E] hover:underline cursor-pointer pl-1 whitespace-nowrap"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        </header>

        {/* Dynamic page content */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-6 sm:px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
