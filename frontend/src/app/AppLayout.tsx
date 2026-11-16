import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { RoleType, signOut, useSession } from '../shared/api/session';
import { useRoleView } from './role-view';
import { SYSTEM_ROLE_LABELS } from '../shared/ui/format';

interface MenuItem {
  label: string;
  to: string;
}

const MENU_BY_ROLE: Record<RoleType, MenuItem[]> = {
  ADMIN: [
    { label: 'Accounts', to: '/admin/users' },
    { label: 'Courses', to: '/admin/courses' },
    { label: 'Terms', to: '/admin/terms' },
    { label: 'Classes', to: '/admin/classes' },
  ],
  LECTURER: [{ label: 'My classes', to: '/classes' }],
  STUDENT: [{ label: 'My classes', to: '/classes' }],
};

export const AppLayout: React.FC = () => {
  const { data: user } = useSession();
  const navigate = useNavigate();
  const roles = user?.roles ?? [];
  const [roleView, setRoleView] = useRoleView(roles);

  const handleSignOut = async () => {
    await signOut();
    navigate('/sign-in', { replace: true });
  };

  const handleRoleSwitch = (nextRole: RoleType) => {
    setRoleView(nextRole);
    navigate(nextRole === 'ADMIN' ? '/admin/users' : '/classes');
  };

  const menuItems = roleView ? MENU_BY_ROLE[roleView] : [];
  const initial = user?.fullName?.trim().charAt(0).toUpperCase() ?? '?';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="app-header">
        <div className="app-brand">
          <div className="app-logo">L</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '15px', lineHeight: 1.1 }}>LMS</div>
            <div style={{ fontSize: '11px', opacity: 0.85 }}>Learning &amp; Assessment</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          {roles.length >= 2 && roleView && (
            <select
              aria-label="View as"
              value={roleView}
              onChange={(e) => handleRoleSwitch(e.target.value as RoleType)}
              style={{ padding: '5px 8px', fontSize: '12px' }}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  View as {SYSTEM_ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          )}

          {roles.length === 1 && roleView && (
            <span style={{ fontSize: '12px', opacity: 0.9 }}>{SYSTEM_ROLE_LABELS[roleView]}</span>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="avatar">{initial}</div>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{user?.fullName}</span>
          </div>

          {user?.hasLocalPassword && (
            <Link to="/change-password" className="header-link">
              Change password
            </Link>
          )}

          <button type="button" className="header-link" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </header>

      {roles.length === 0 ? (
        <main style={{ padding: '32px 24px' }}>
          <p>Your account has no role. Contact your administrator.</p>
        </main>
      ) : (
        <div className="app-body">
          <nav className="sidebar" aria-label="Main navigation">
            {menuItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <main className="app-main">
            <Outlet />
          </main>
        </div>
      )}
    </div>
  );
};
