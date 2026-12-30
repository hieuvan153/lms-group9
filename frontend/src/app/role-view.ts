import { useEffect, useState } from 'react';
import { RoleType } from '../shared/api/session';

const STORAGE_KEY = 'lms.roleView';
const PRIORITY: RoleType[] = ['ADMIN', 'LECTURER', 'STUDENT'];

/** The views "View as" offers: the roles held, in a fixed order. */
export function roleViewOptions(roles: RoleType[]): RoleType[] {
  return PRIORITY.filter((role) => roles.includes(role));
}

export function getDefaultRoleView(roles: RoleType[]): RoleType | null {
  for (const r of PRIORITY) {
    if (roles.includes(r)) {
      return r;
    }
  }
  return null;
}

export function getStoredRoleView(roles: RoleType[]): RoleType | null {
  if (roles.length === 0) {
    return null;
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as RoleType | null;
    if (saved && roles.includes(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultRoleView(roles);
}

export function setStoredRoleView(role: RoleType): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, role);
    window.dispatchEvent(new CustomEvent('lms-role-view-change', { detail: role }));
  } catch {
    // ignore storage errors
  }
}

export function useRoleView(roles: RoleType[]): [RoleType | null, (role: RoleType) => void] {
  const [roleView, setRoleViewState] = useState<RoleType | null>(() =>
    getStoredRoleView(roles),
  );

  useEffect(() => {
    const next = getStoredRoleView(roles);
    setRoleViewState(next);
  }, [roles.join(',')]);

  useEffect(() => {
    const handler = () => {
      setRoleViewState(getStoredRoleView(roles));
    };
    window.addEventListener('lms-role-view-change', handler);
    return () => window.removeEventListener('lms-role-view-change', handler);
  }, [roles.join(',')]);

  const setRoleView = (next: RoleType) => {
    if (roles.includes(next)) {
      setStoredRoleView(next);
      setRoleViewState(next);
    }
  };

  return [roleView, setRoleView];
}

