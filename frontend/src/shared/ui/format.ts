import { EnrollmentStatus } from '../../features/classes/api';
import { RoleType } from '../api/session';

/**
 * Centralized display labels and formatting helpers.
 * Change any label or date format here to update every screen at once.
 */

export const SYSTEM_ROLE_LABELS: Record<RoleType, string> = {
  ADMIN: 'Admin',
  LECTURER: 'Lecturer',
  STUDENT: 'Student',
};

export const CLASS_ROLE_LABELS: Record<'responsible' | 'supporting' | 'student', string> = {
  responsible: 'Responsible lecturer',
  supporting: 'Supporting lecturer',
  student: 'Student',
};

export const ENROLLMENT_STATUS_OPTIONS: Array<{ value: EnrollmentStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'completed', label: 'Completed' },
];

export function formatDate(isoString: string | null | undefined): string {
  if (!isoString) {
    return '—';
  }
  // Date-only values (YYYY-MM-DD) must be returned as-is to avoid a UTC
  // midnight parse that shifts the date one day earlier west of UTC.
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoString)) {
    return isoString;
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDateTime(isoString: string | null | undefined): string {
  if (!isoString) {
    return '—';
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString.slice(0, 19).replace('T', ' ');
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function getErrorMessage(error: unknown, fallback = 'Operation failed.'): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
}

const NOON = 12;
const EVENING = 18;

/** The greeting for the time of day on the user's own clock. */
export function greetingFor(time: Date): string {
  const hour = time.getHours();
  if (hour < NOON) return 'Good morning';
  return hour < EVENING ? 'Good afternoon' : 'Good evening';
}
