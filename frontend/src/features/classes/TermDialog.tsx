import React, { useId, useState } from 'react';
import { Term, useCreateTerm, useDeleteTerm, useUpdateTerm } from './api';
import { FieldError, INVALID_FIELD_CLASS } from './CourseDialog';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const CODE_PATTERN = /^[A-Za-z0-9-]{1,10}$/;
const NAME_MAX = 100;

/** The global input style does not cover date fields; this matches it. */
const DATE_INPUT_CLASS = `${INVALID_FIELD_CLASS} px-3 py-2 text-[13px] text-gray-800 bg-white border border-gray-200 rounded-[10px] focus:border-[#79152E] focus:outline-none`;

interface TermValues {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
}

type TermField = keyof TermValues;
type TermErrors = Partial<Record<TermField, string>>;

function validateTerm(values: TermValues): TermErrors {
  const errors: TermErrors = {};
  const code = values.code.trim();
  const name = values.name.trim();

  if (!code) {
    errors.code = 'Enter the term code.';
  } else if (!CODE_PATTERN.test(code)) {
    errors.code = 'Use 1 to 10 letters, digits or -.';
  }
  if (!name) {
    errors.name = 'Enter the term name.';
  } else if (name.length > NAME_MAX) {
    errors.name = `Use at most ${NAME_MAX} characters.`;
  }
  if (!values.startDate) {
    errors.startDate = 'Enter the start date.';
  }
  if (!values.endDate) {
    errors.endDate = 'Enter the end date.';
  }
  // Dates are YYYY-MM-DD, so comparing the strings compares the dates.
  if (values.startDate && values.endDate && values.endDate <= values.startDate) {
    errors.endDate = 'The end date must be after the start date.';
  }
  return errors;
}

interface TermDialogProps {
  /** The term to edit, or null for a new term. Mount with a `key` per term. */
  term: Term | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** "New term" and "Edit term": code, name, start date and end date (US-1.1). */
export const TermDialog: React.FC<TermDialogProps> = ({ term, onClose, onSaved }) => {
  const ids = useId();
  const createMutation = useCreateTerm();
  const updateMutation = useUpdateTerm();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [values, setValues] = useState<TermValues>({
    code: term?.code ?? '',
    name: term?.name ?? '',
    startDate: term?.startDate ?? '',
    endDate: term?.endDate ?? '',
  });
  const [errors, setErrors] = useState<TermErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const setValue = (field: TermField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const fieldProps = (field: TermField) => ({
    id: `${ids}-${field}`,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${ids}-${field}-error` : undefined,
    required: true,
    value: values[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(field, e.target.value),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const found = validateTerm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

    const body = {
      code: values.code.trim(),
      name: values.name.trim(),
      startDate: values.startDate,
      endDate: values.endDate,
    };
    try {
      if (term) {
        await updateMutation.mutateAsync({ id: term.id, ...body });
        onSaved(`Term ${body.code} saved.`);
      } else {
        await createMutation.mutateAsync(body);
        onSaved(`Term ${body.code} created.`);
      }
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not save the term.'));
    }
  };

  return (
    <Dialog
      open
      title={term ? 'Edit term' : 'New term'}
      onClose={onClose}
      isPending={isPending}
      width={460}
    >
      <form onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={serverError} />

        <div className="grid grid-cols-[140px_1fr] gap-3">
          <FormField label="Code" htmlFor={`${ids}-code`} hint="Letters, digits or -.">
            <input
              {...fieldProps('code')}
              className={INVALID_FIELD_CLASS}
              type="text"
              autoComplete="off"
              maxLength={10}
              placeholder="2026-2"
            />
            <FieldError id={`${ids}-code-error`} message={errors.code} />
          </FormField>

          <FormField label="Name" htmlFor={`${ids}-name`}>
            <input
              {...fieldProps('name')}
              className={INVALID_FIELD_CLASS}
              type="text"
              maxLength={NAME_MAX}
              placeholder="Semester 2"
            />
            <FieldError id={`${ids}-name-error`} message={errors.name} />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Start date" htmlFor={`${ids}-startDate`}>
            <input {...fieldProps('startDate')} className={DATE_INPUT_CLASS} type="date" />
            <FieldError id={`${ids}-startDate-error`} message={errors.startDate} />
          </FormField>

          <FormField label="End date" htmlFor={`${ids}-endDate`}>
            <input {...fieldProps('endDate')} className={DATE_INPUT_CLASS} type="date" />
            <FieldError id={`${ids}-endDate-error`} message={errors.endDate} />
          </FormField>
        </div>

        <DialogActions
          onCancel={onClose}
          submitLabel={term ? 'Save' : 'Create'}
          submitDisabled={isPending}
        />
      </form>
    </Dialog>
  );
};

interface DeleteTermDialogProps {
  term: Term;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

/** Confirmation of "Delete"; nothing is sent before the Admin confirms. */
export const DeleteTermDialog: React.FC<DeleteTermDialogProps> = ({ term, onClose, onDeleted }) => {
  const deleteMutation = useDeleteTerm();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await deleteMutation.mutateAsync(term.id);
      onDeleted(`Term ${term.code} deleted.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete the term.'));
    }
  };

  return (
    <Dialog
      open
      title="Delete this term?"
      onClose={onClose}
      isPending={deleteMutation.isPending}
      width={420}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />
        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed mb-2">
          <strong>
            {term.code} {term.name}
          </strong>
          . A term that has classes cannot be deleted.
        </p>
        <DialogActions
          onCancel={onClose}
          submitLabel="Delete"
          submitDisabled={deleteMutation.isPending}
        />
      </form>
    </Dialog>
  );
};
