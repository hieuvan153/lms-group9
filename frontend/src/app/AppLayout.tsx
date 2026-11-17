import React from 'react';
import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { RoleType, useSession } from '../shared/api/session';
import { useRoleView } from './role-view';

export const AppLayout: React.FC = () => {
  const { data: user } = useSession();
  const roles = user?.roles ?? ['LECTURER', 'STUDENT', 'ADMIN'];
  const [roleView, setRoleView] = useRoleView(roles);
  const location = useLocation();
  const params = useParams();

  const isRosterRoute = location.pathname.includes('/roster') || Boolean(params.classId);

  // Dynamic breadcrumb
  let breadcrumb = 'Home / My classes';
  if (roleView === 'ADMIN') {
    if (isRosterRoute) {
      breadcrumb = 'Classes / SE101-A / Roster';
    } else {
      breadcrumb = 'Administration / Classes';
    }
  } else {
    if (isRosterRoute) {
      breadcrumb = 'My classes / SE101-A / Roster';
    } else {
      breadcrumb = 'Home / My classes';
    }
  }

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

          {/* Navigation Items */}
          <nav className="px-3 pt-2 space-y-6">
            {/* WORKSPACE section: Only shown for Lecturer and Student, NOT for Admin */}
            {roleView !== 'ADMIN' && (
              <div>
                <div className="text-[11px] font-semibold text-white/50 uppercase tracking-wider px-3 mb-1.5">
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
              </div>
            )}

            {/* ADMINISTRATION section */}
            <div>
              <div className="text-[11px] font-semibold text-white/50 uppercase tracking-wider px-3 mb-1.5">
                Administration
              </div>
              <div className="space-y-0.5">
                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors text-left"
                >
                  <svg className="w-4 h-4 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>Accounts</span>
                </button>

                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors text-left"
                >
                  <svg className="w-4 h-4 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  <span>Courses</span>
                </button>

                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors text-left"
                >
                  <svg className="w-4 h-4 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>Terms</span>
                </button>

                {/* For Admin: Classes is the primary list of all classes */}
                <NavLink
                  to="/classes"
                  end
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      roleView === 'ADMIN' && isActive && !isRosterRoute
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

                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors text-left"
                >
                  <svg className="w-4 h-4 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span>Lecturers</span>
                </button>

                <NavLink
                  to="/classes/class-se101-a/roster"
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isActive || isRosterRoute
                        ? 'bg-[#912240] text-white shadow-xs'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`
                  }
                >
                  <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Roster</span>
                </NavLink>
              </div>
            </div>
          </nav>
        </div>

        {/* Bottom Silhouette Watermark illustration */}
        <div className="pointer-events-none opacity-20 px-3 pb-3 text-white">
          <svg viewBox="0 0 200 60" fill="currentColor" className="w-full h-12">
            <path d="M0,60 L0,45 L15,45 L15,35 L25,35 L25,45 L40,45 L40,25 L50,15 L60,25 L60,45 L80,45 L80,30 L95,30 L95,45 L115,45 L115,20 L125,10 L135,20 L135,45 L160,45 L160,32 L175,32 L175,45 L200,45 L200,60 Z" />
            <circle cx="50" cy="22" r="3" />
            <circle cx="125" cy="18" r="3" />
            <rect x="5" y="48" width="5" height="7" fill="rgba(255,255,255,0.4)" />
            <rect x="30" y="48" width="5" height="7" fill="rgba(255,255,255,0.4)" />
            <rect x="70" y="48" width="5" height="7" fill="rgba(255,255,255,0.4)" />
            <rect x="100" y="48" width="5" height="7" fill="rgba(255,255,255,0.4)" />
            <rect x="145" y="48" width="5" height="7" fill="rgba(255,255,255,0.4)" />
            <rect x="180" y="48" width="5" height="7" fill="rgba(255,255,255,0.4)" />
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
                  onChange={(e) => setRoleView(e.target.value as RoleType)}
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

            {/* Sign out */}
            <button
              type="button"
              className="text-xs font-medium text-[#79152E] hover:underline cursor-pointer pl-1"
              onClick={() => {
                alert('Signed out (demo)');
              }}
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
