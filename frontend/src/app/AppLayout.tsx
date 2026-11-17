import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { RoleType, useSession } from '../shared/api/session';
import { useRoleView } from './role-view';
import { SYSTEM_ROLE_LABELS } from '../shared/ui/format';

export const AppLayout: React.FC = () => {
  const { data: user } = useSession();
  const roles = user?.roles ?? ['LECTURER', 'STUDENT', 'ADMIN'];
  const [roleView, setRoleView] = useRoleView(roles);

  const initial = user?.fullName?.trim().charAt(0).toUpperCase() ?? 'N';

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
          {roleView && (
            <select
              aria-label="View as"
              value={roleView}
              onChange={(e) => setRoleView(e.target.value as RoleType)}
              style={{ padding: '5px 8px', fontSize: '12px', background: '#fff', color: '#1f2937' }}
            >
              <option value="LECTURER">View as Lecturer</option>
              <option value="STUDENT">View as Student</option>
              <option value="ADMIN">View as Admin</option>
            </select>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="avatar">{initial}</div>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{user?.fullName ?? 'Nguyen Tra My'}</span>
          </div>
        </div>
      </header>

      <div className="app-body">
        <nav className="sidebar" aria-label="Main navigation">
          <NavLink
            to="/classes"
            className={({ isActive }) => (isActive ? 'active' : '')}
          >
            My classes
          </NavLink>
        </nav>

        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
