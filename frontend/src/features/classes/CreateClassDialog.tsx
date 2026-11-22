import React, { useMemo, useState } from 'react';
import { useCourses, useCreateClass, useTerms } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const CLASS_CODE_PATTERN = /^[A-Za-z0-9_-]{1,20}$/;

interface CreateClassDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (classCode: string) => void;
}

/** "New class": a course that is not archived, a term and a class code; the class starts as a draft. */
export function CreateClassDialog({ open, onClose, onCreated }: CreateClassDialogProps) {
  if (!open) {
    return null;
  }
  return <CreateClassForm onClose={onClose} onCreated={onCreated} />;
}

function CreateClassForm({ onClose, onCreated }: Omit<CreateClassDialogProps, 'open'>) {
  const coursesQuery = useCourses({ archived: 'false', limit: 100 });
  const termsQuery = useTerms({ limit: 100 });
  const createMutation = useCreateClass();

  const [courseId, setCourseId] = useState('');
  const [termId, setTermId] = useState('');
  const [classCode, setClassCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  // The server already leaves out archived courses; the check here keeps them out of the
  // choice even if an archived course is in the answer.
  const courses = useMemo(
    () => (coursesQuery.data?.items ?? []).filter((c) => c.archivedAt === null),
    [coursesQuery.data],
  );
  const terms = termsQuery.data?.items ?? [];
  const loadError = coursesQuery.error ?? termsQuery.error;
  const loadErrorMessage = loadError
    ? getErrorMessage(loadError, 'Could not load courses and terms.')
    : null;

  const trimmedCode = classCode.trim();
  const canSubmit =
    Boolean(courseId) && Boolean(termId) && trimmedCode.length > 0 && !createMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      return;
    }
    if (!CLASS_CODE_PATTERN.test(trimmedCode)) {
      setError('The class code has 1 to 20 letters, digits, "-" or "_".');
      return;
    }
    setError(null);
    try {
      await createMutation.mutateAsync({ courseId, termId, classCode: trimmedCode });
      onCreated(trimmedCode);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create the class.'));
    }
  };

  return (
    <Dialog open title="New class" onClose={onClose} isPending={createMutation.isPending}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error ?? loadErrorMessage} />

        <FormField label="Course" hint="Archived courses are not listed.">
          <select
            aria-label="Course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            style={{ width: '100%' }}
          >
            <option value="">Choose a course</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Term">
          <select
            aria-label="Term"
            value={termId}
            onChange={(e) => setTermId(e.target.value)}
            style={{ width: '100%' }}
          >
            <option value="">Choose a term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Class code" hint="Unique in the term. Letters, digits, - and _.">
          <input
            aria-label="Class code"
            type="text"
            maxLength={20}
            placeholder="e.g. SE101-C"
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <DialogActions onCancel={onClose} submitLabel="Create" submitDisabled={!canSubmit} />
      </form>
    </Dialog>
  );
}
