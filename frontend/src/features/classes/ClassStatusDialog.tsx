import React from 'react';
import { AdminClassSummary } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions } from '../../shared/ui/FormField';

export type ClassStatusAction = 'activate' | 'close';

export interface ClassStatusTarget {
  classSummary: AdminClassSummary;
  action: ClassStatusAction;
}

interface ClassStatusDialogProps {
  target: ClassStatusTarget | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const COPY: Record<ClassStatusAction, { title: string; submit: string; text: string }> = {
  activate: {
    title: 'Activate this class?',
    submit: 'Activate',
    text: 'Lecturers and enrolled students will see the class in "My classes".',
  },
  close: {
    title: 'Close this class?',
    submit: 'Close class',
    text: 'The class becomes read-only for everyone. A closed class cannot be opened again.',
  },
};

/** Confirmation before "Activate" (draft class) or "Close" (active class). */
export function ClassStatusDialog({
  target,
  isPending,
  onCancel,
  onConfirm,
}: ClassStatusDialogProps) {
  if (!target) {
    return null;
  }

  const copy = COPY[target.action];
  const { classSummary } = target;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPending) {
      onConfirm();
    }
  };

  return (
    <Dialog open title={copy.title} onClose={onCancel} width={420} isPending={isPending}>
      <form onSubmit={handleSubmit}>
        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed mb-2">
          <strong>{classSummary.classCode}</strong> ({classSummary.course.code}{' '}
          {classSummary.course.title}, term {classSummary.term.code}). {copy.text}
        </p>
        <DialogActions onCancel={onCancel} submitLabel={copy.submit} submitDisabled={isPending} />
      </form>
    </Dialog>
  );
}
