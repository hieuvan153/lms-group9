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
  return isoString.slice(0, 10);
}

export function formatDateTime(isoString: string | null | undefined): string {
  if (!isoString) {
    return '—';
  }
  return isoString.slice(0, 19).replace('T', ' ');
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

