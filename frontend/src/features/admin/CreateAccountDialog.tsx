import React, { useEffect, useState } from 'react';
import { useCreateAccount } from './api';
import { useDepartments } from '../classes/api';
import { RoleType } from '../../shared/api/session';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage, SYSTEM_ROLE_LABELS } from '../../shared/ui/format';

interface CreateAccountDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (fullName: string) => void;
}

/**
 * UI 6 note 5: Create account dialog
 * E-mail, full name, role checkboxes; student code with Student;
 * staff code and department with Lecturer; temporary password (masked, 10–128 chars) with Admin.
 */
export const CreateAccountDialog: React.FC<CreateAccountDialogProps> = ({
  open,
  onClose,
  onCreated,
}) => {
  const { data: departments = [] } = useDepartments();
  const createMutation = useCreateAccount();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roles, setRoles] = useState<RoleType[]>(['STUDENT']);
  const [studentCode, setStudentCode] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset only when the dialog opens. The department default is resolved from
  // `departments[0]` at render/submit time, so the empty `[]` fallback (a new
  // array on every render) must not be a dependency here.
  useEffect(() => {
    if (open) {
      setEmail('');
      setFullName('');
      setRoles(['STUDENT']);
      setStudentCode('');
      setStaffCode('');
      setDepartmentId('');
      setTemporaryPassword('');
      setError(null);
    }
  }, [open]);

  const toggleRole = (r: RoleType) => {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (roles.length === 0) {
      setError('Select at least one role.');
      return;
    }
    if (roles.includes('STUDENT') && !studentCode.trim()) {
      setError('Student code is required for the Student role.');
      return;
    }
    if (roles.includes('LECTURER') && !staffCode.trim()) {
      setError('Staff code is required for the Lecturer role.');
      return;
    }
    if (roles.includes('ADMIN') && temporaryPassword.length < 10) {
      setError('Temporary password (at least 10 characters) is required for Admin.');
      return;
    }
    if (temporaryPassword && (temporaryPassword.length < 10 || temporaryPassword.length > 128)) {
      setError('Temporary password must be between 10 and 128 characters.');
      return;
    }

    try {
      await createMutation.mutateAsync({
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        roles,
        ...(roles.includes('STUDENT') ? { studentCode: studentCode.trim() } : {}),
        ...(roles.includes('LECTURER')
          ? {
              staffCode: staffCode.trim(),
              departmentId: departmentId || departments[0]?.id,
            }
          : {}),
        ...(temporaryPassword ? { temporaryPassword } : {}),
      });
      onCreated(fullName.trim());
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create account.'));
    }
  };

  return (
    <Dialog open={open} title="Create account" onClose={onClose} width={480}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <FormField label="E-mail">
          <input
            aria-label="E-mail"
            type="email"
            autoComplete="off"
            maxLength={254}
            required
            placeholder="student3@lms.test"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <FormField label="Full name">
          <input
            aria-label="Full name"
            type="text"
            maxLength={150}
            required
            placeholder="Student Three"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <FormField label="Roles (one or more)">
          <div className="flex items-center gap-5 py-1 text-xs">
            {(['STUDENT', 'LECTURER', 'ADMIN'] as RoleType[]).map((r) => (
              <label
                key={r}
                className="inline-flex items-center gap-2 cursor-pointer font-medium text-gray-800"
              >
                <input
                  type="checkbox"
                  checked={roles.includes(r)}
                  onChange={() => toggleRole(r)}
                  className="w-4 h-4 rounded text-[#79152E]"
                />
                <span>{SYSTEM_ROLE_LABELS[r]}</span>
              </label>
            ))}
          </div>
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            label={roles.includes('STUDENT') ? 'Student code (required)' : 'Student code'}
          >
            <input
              aria-label="Student code"
              type="text"
              maxLength={20}
              disabled={!roles.includes('STUDENT')}
              required={roles.includes('STUDENT')}
              placeholder={roles.includes('STUDENT') ? 'e.g. 20260005' : 'Student role only'}
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField
            label={roles.includes('LECTURER') ? 'Staff code (required)' : 'Staff code'}
          >
            <input
              aria-label="Staff code"
              type="text"
              maxLength={20}
              disabled={!roles.includes('LECTURER')}
              required={roles.includes('LECTURER')}
              placeholder={roles.includes('LECTURER') ? 'e.g. GV004' : 'Lecturer role only'}
              value={staffCode}
              onChange={(e) => setStaffCode(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>
        </div>

        {roles.includes('LECTURER') && (
          <FormField label="Department (required for Lecturer)">
            <select
              aria-label="Department"
              value={departmentId || departments[0]?.id || ''}
              onChange={(e) => setDepartmentId(e.target.value)}
              style={{ width: '100%' }}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </FormField>
        )}

        <FormField
          label={
            roles.includes('ADMIN')
              ? 'Temporary password (required for Admin)'
              : 'Temporary password (optional, for test accounts)'
          }
          hint="10 to 128 characters. User must set a new password at first sign-in."
        >
          <input
            aria-label="Temporary password"
            type="password"
            autoComplete="new-password"
            required={roles.includes('ADMIN')}
            minLength={10}
            maxLength={128}
            placeholder="••••••••••••"
            value={temporaryPassword}
            onChange={(e) => setTemporaryPassword(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel="Create"
          submitDisabled={createMutation.isPending}
        />
      </form>
    </Dialog>
  );
};
