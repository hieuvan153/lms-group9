import React from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { RoleType, signOut, useSession } from '../shared/api/session';
import { useRoleView } from './role-view';

export const AppLayout: React.FC = () => {
  const { data: user } = useSession();
  const navigate = useNavigate();
  const roles = user?.roles ?? ['LECTURER', 'STUDENT', 'ADMIN'];
  const [roleView, setRoleView] = useRoleView(roles);
  const location = useLocation();
  const params = useParams();

  const isMaterialsRoute = location.pathname.includes('/materials');
  const isRosterRoute = location.pathname.includes('/roster') || Boolean(params.classId);
  const isAssessmentsRoute = location.pathname.startsWith('/my-assessments');
  const isAccountsRoute =
    location.pathname.startsWith('/accounts') || location.pathname.startsWith('/admin/users');

  const path = location.pathname;
  /** Breadcrumbs of the Admin pages of features 003 and 004 (/admin/...). */
  const adminBreadcrumb = path.startsWith('/admin/courses/')
    ? 'Administration / Courses / Syllabus'
    : path.startsWith('/admin/courses')
      ? 'Administration / Courses'
      : path.startsWith('/admin/terms')
        ? 'Administration / Terms'
        : path.startsWith('/admin/classes/')
          ? 'Administration / Classes / Lecturers'
          : path.startsWith('/admin/classes')
            ? 'Administration / Classes'
            : null;

  // Dynamic breadcrumb matching role and active page; the class page shows its own code.
  let breadcrumb = 'Home / My classes';
  if (roleView === 'ADMIN') {
    if (isAccountsRoute) {
      breadcrumb = 'Administration / Accounts';
    } else if (adminBreadcrumb) {
      breadcrumb = adminBreadcrumb;
    } else if (isRosterRoute) {
      breadcrumb = 'Classes / Class / Roster';
    } else {
      breadcrumb = 'Administration / Classes';
    }
  } else {
    if (isAssessmentsRoute) {
      breadcrumb = 'Home / Assessments';
    } else if (isMaterialsRoute) {
      breadcrumb = 'My classes / Class / Materials';
    } else if (isRosterRoute) {
      breadcrumb = 'My classes / Class / Roster';
    } else {
      breadcrumb = 'Home / My classes';
    }
  }

  const isAdmin = roleView === 'ADMIN';
  const isStudent = roleView === 'STUDENT';

  const handleRoleChange = (nextRole: RoleType) => {
    setRoleView(nextRole);
    if (nextRole !== 'ADMIN' && isAccountsRoute) {
      navigate('/classes');
    } else if (nextRole !== 'STUDENT' && isAssessmentsRoute) {
      navigate('/classes');
    } else if (nextRole === 'STUDENT' && location.pathname.includes('/roster') && params.classId) {
      navigate(`/classes/${params.classId}/materials`);
    } else if (nextRole === 'ADMIN' && isMaterialsRoute && params.classId) {
      navigate(`/classes/${params.classId}/roster`);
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
                <div className="space-y-1">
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

                  {isStudent && (
                    <NavLink
                      to="/my-assessments"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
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
                </div>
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
        <header className="h-14 px-6 sm:px-8 flex items-center justify-between border-b border-[#EBE8E3] bg-[#F8F7F5]/85 backdrop-blur-xs sticky top-0 z-20">
          {/* Breadcrumb */}
          <div className="text-xs text-gray-500 font-medium tracking-tight">
            {breadcrumb}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-4">
            {/* View as Dropdown */}
            {roleView && (
              <div className="relative inline-block">
                <select
                  aria-label="View as"
                  value={roleView}
                  onChange={(e) => handleRoleChange(e.target.value as RoleType)}
                  className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-1.5 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#79152E]/15"
                >
                  <option value="ADMIN">View as Admin</option>
                  <option value="LECTURER">View as Lecturer</option>
                  <option value="STUDENT">View as Student</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
                  ▾
                </div>
              </div>
            )}

            {/* User Profile */}
            <div className="flex items-center gap-2.5 pl-2">
              <div className="w-8 h-8 rounded-full bg-[#FAEDEF] border border-[#F4D9DF] flex items-center justify-center text-[#79152E] font-semibold text-xs overflow-hidden">
                <span role="img" aria-label="avatar">👩‍🏫</span>
              </div>
              <span className="text-xs font-semibold text-gray-800 hidden sm:inline">
                {user?.fullName ?? 'Nguyen Tra My'}
              </span>
            </div>

            {user?.hasLocalPassword && (
              <NavLink
                to="/change-password"
                className="text-xs font-medium text-gray-600 hover:text-[#79152E] hover:underline hidden md:inline"
              >
                Change password
              </NavLink>
            )}

            {/* Sign out */}
            <button
              type="button"
              className="text-xs font-medium text-[#79152E] hover:underline cursor-pointer pl-1"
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
