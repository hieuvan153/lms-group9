import React, { useState } from 'react';
import { LecturerOption, TeachingAssignment, useAssignLecturer } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { CLASS_ROLE_LABELS, getErrorMessage } from '../../shared/ui/format';
import { LecturerPicker } from './LecturerPicker';

type TeachingRole = TeachingAssignment['teachingRole'];

interface AssignLecturerDialogProps {
  classId: string;
  open: boolean;
  onClose: () => void;
  onAssigned: (message: string) => void;
}

/** "Assign lecturer": sends nothing until a lecturer and a role are chosen; a 409 keeps it open. */
export function AssignLecturerDialog({
  classId,
  open,
  onClose,
  onAssigned,
}: AssignLecturerDialogProps) {
  if (!open) {
    return null;
  }
  return <AssignLecturerForm classId={classId} onClose={onClose} onAssigned={onAssigned} />;
}

function AssignLecturerForm({
  classId,
  onClose,
  onAssigned,
}: Omit<AssignLecturerDialogProps, 'open'>) {
  const assignMutation = useAssignLecturer(classId);
  const [lecturer, setLecturer] = useState<LecturerOption | null>(null);
  const [role, setRole] = useState<'' | TeachingRole>('');
  const [error, setError] = useState<string | null>(null);

  const canSubmit = lecturer !== null && role !== '' && !assignMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !lecturer || !role) {
      return;
    }
    setError(null);
    try {
      await assignMutation.mutateAsync({ lecturerId: lecturer.id, teachingRole: role });
      onAssigned(`${lecturer.fullName} assigned as ${CLASS_ROLE_LABELS[role]}.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not assign the lecturer.'));
    }
  };

  return (
    <Dialog open title="Assign lecturer" onClose={onClose} isPending={assignMutation.isPending}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <LecturerPicker selected={lecturer} onSelect={setLecturer} />

        <FormField label="Role">
          <select
            aria-label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value as '' | TeachingRole)}
            style={{ width: '100%' }}
          >
            <option value="">Choose a role</option>
            <option value="responsible">{CLASS_ROLE_LABELS.responsible}</option>
            <option value="supporting">{CLASS_ROLE_LABELS.supporting}</option>
          </select>
        </FormField>

        <DialogActions onCancel={onClose} submitLabel="Assign" submitDisabled={!canSubmit} />
      </form>
    </Dialog>
  );
}
