import React, { useId, useState } from 'react';
import { useCourses, useCreateQuestionBank } from './api';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const NAME_MAX = 150;
const DESCRIPTION_MAX = 2000;

interface BankValues {
  courseId: string;
  name: string;
  description: string;
}

type BankField = keyof BankValues;
type BankErrors = Partial<Record<BankField, string>>;

function validateBank(values: BankValues): BankErrors {
  const errors: BankErrors = {};
  const name = values.name.trim();
  if (!values.courseId) {
    errors.courseId = 'Choose a course.';
  }
  if (!name) {
    errors.name = 'Enter the name of the bank.';
  } else if (name.length > NAME_MAX) {
    errors.name = `Use at most ${NAME_MAX} characters.`;
  }
  if (values.description.trim().length > DESCRIPTION_MAX) {
    errors.description = 'Use at most 2,000 characters.';
  }
  return errors;
}

interface CreateBankDialogProps {
  onClose: () => void;
  onCreated: (message: string) => void;
}

/** "New bank" (T018): course, name, description; a 409 answer keeps the dialog open. */
export function CreateBankDialog({ onClose, onCreated }: CreateBankDialogProps) {
  const ids = useId();
  const { data: courses = [] } = useCourses({ archived: 'false' });
  const createMutation = useCreateQuestionBank();
  const [values, setValues] = useState<BankValues>({ courseId: '', name: '', description: '' });
  const [errors, setErrors] = useState<BankErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // An archived course takes no new bank (409 course_archived). The server leaves archived
  // courses out; the check here keeps them out of the choice as "New class" of feature 003 does.
  const openCourses = courses.filter((c) => c.archivedAt === null);

  const setValue = (field: BankField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const fieldProps = (field: BankField) => ({
    id: `${ids}-${field}`,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${ids}-${field}-error` : undefined,
    className: INVALID_FIELD_CLASS,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const found = validateBank(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    const name = values.name.trim();
    const description = values.description.trim();
    try {
      await createMutation.mutateAsync({
        courseId: values.courseId,
        name,
        description: description || undefined,
      });
      onCreated(`Bank "${name}" created.`);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not create the bank.'));
    }
  };

  return (
    <Dialog
      open
      title="New bank"
      onClose={onClose}
      isPending={createMutation.isPending}
      width={480}
    >
      <form onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={serverError} />

        <FormField
          label="Course"
          htmlFor={`${ids}-courseId`}
          hint="The course of a bank never changes."
        >
          <select
            {...fieldProps('courseId')}
            value={values.courseId}
            onChange={(e) => setValue('courseId', e.target.value)}
          >
            <option value="">Choose a course</option>
            {openCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
          <FieldError id={`${ids}-courseId-error`} message={errors.courseId} />
        </FormField>

        <FormField label="Name" htmlFor={`${ids}-name`} hint="Unique within the course.">
          <input
            {...fieldProps('name')}
            type="text"
            autoComplete="off"
            maxLength={NAME_MAX}
            placeholder="SE101 exam questions"
            value={values.name}
            onChange={(e) => setValue('name', e.target.value)}
          />
          <FieldError id={`${ids}-name-error`} message={errors.name} />
        </FormField>

        <FormField label="Description (optional)" htmlFor={`${ids}-description`}>
          <textarea
            {...fieldProps('description')}
            rows={3}
            maxLength={DESCRIPTION_MAX}
            value={values.description}
            onChange={(e) => setValue('description', e.target.value)}
          />
          <FieldError id={`${ids}-description-error`} message={errors.description} />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel="Create"
          submitDisabled={createMutation.isPending}
        />
      </form>
    </Dialog>
  );
}
