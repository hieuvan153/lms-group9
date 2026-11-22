import React, { useId, useState } from 'react';
import {
  Course,
  useArchiveCourse,
  useCreateCourse,
  useDeleteCourse,
  useDepartments,
  useUpdateCourse,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,20}$/;
const WHOLE_NUMBER = /^\d+$/;
const TITLE_MAX = 200;

interface CourseValues {
  code: string;
  title: string;
  credits: string;
  departmentId: string;
}

type CourseField = keyof CourseValues;
type CourseErrors = Partial<Record<CourseField, string>>;

function validateCourse(values: CourseValues): CourseErrors {
  const errors: CourseErrors = {};
  const code = values.code.trim();
  const title = values.title.trim();
  const credits = values.credits.trim();

  if (!code) {
    errors.code = 'Enter the course code.';
  } else if (!CODE_PATTERN.test(code)) {
    errors.code = 'Use 1 to 20 letters, digits, - or _.';
  }
  if (!title) {
    errors.title = 'Enter the course title.';
  } else if (title.length > TITLE_MAX) {
    errors.title = `Use at most ${TITLE_MAX} characters.`;
  }
  const creditsNumber = Number(credits);
  if (!WHOLE_NUMBER.test(credits) || creditsNumber < 1 || creditsNumber > 20) {
    errors.credits = 'Credits must be a whole number from 1 to 20.';
  }
  if (!values.departmentId) {
    errors.departmentId = 'Choose a department.';
  }
  return errors;
}

/** Red border on a field marked `aria-invalid`; the global input style sets the normal one. */
export const INVALID_FIELD_CLASS = 'w-full aria-[invalid=true]:border-[#BA5974]';

interface FieldErrorProps {
  id: string;
  message: string | undefined;
}

export const FieldError: React.FC<FieldErrorProps> = ({ id, message }) => {
  if (!message) {
    return null;
  }
  return (
    <div id={id} className="mt-1 text-[11px] font-semibold text-[#BA5974]">
      {message}
    </div>
  );
};

interface CourseDialogProps {
  /** The course to edit, or null for a new course. Mount with a `key` per course. */
  course: Course | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** "New course" and "Edit course": code, title, credits and department (US-1.1). */
export const CourseDialog: React.FC<CourseDialogProps> = ({ course, onClose, onSaved }) => {
  const ids = useId();
  const { data: departments = [] } = useDepartments();
  const createMutation = useCreateCourse();
  const updateMutation = useUpdateCourse();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [values, setValues] = useState<CourseValues>({
    code: course?.code ?? '',
    title: course?.title ?? '',
    credits: course ? String(course.credits) : '',
    departmentId: course?.department.id ?? '',
  });
  const [errors, setErrors] = useState<CourseErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const setValue = (field: CourseField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const fieldProps = (field: CourseField) => ({
    id: `${ids}-${field}`,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${ids}-${field}-error` : undefined,
    className: INVALID_FIELD_CLASS,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const found = validateCourse(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

    const body = {
      code: values.code.trim(),
      title: values.title.trim(),
      credits: Number(values.credits.trim()),
      departmentId: values.departmentId,
    };
    try {
      if (course) {
        await updateMutation.mutateAsync({ id: course.id, ...body });
        onSaved(`Course ${body.code} saved.`);
      } else {
        await createMutation.mutateAsync(body);
        onSaved(`Course ${body.code} created.`);
      }
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not save the course.'));
    }
  };

  return (
    <Dialog
      open
      title={course ? 'Edit course' : 'New course'}
      onClose={onClose}
      isPending={isPending}
      width={480}
    >
      <form onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={serverError} />

        <div className="grid grid-cols-[1fr_120px] gap-3">
          <FormField label="Code" htmlFor={`${ids}-code`} hint="Letters, digits, - or _.">
            <input
              {...fieldProps('code')}
              type="text"
              autoComplete="off"
              maxLength={20}
              required
              placeholder="SE102"
              value={values.code}
              onChange={(e) => setValue('code', e.target.value)}
            />
            <FieldError id={`${ids}-code-error`} message={errors.code} />
          </FormField>

          <FormField label="Credits" htmlFor={`${ids}-credits`} hint="1 to 20.">
            <input
              {...fieldProps('credits')}
              type="number"
              min={1}
              max={20}
              step={1}
              required
              placeholder="3"
              value={values.credits}
              onChange={(e) => setValue('credits', e.target.value)}
            />
            <FieldError id={`${ids}-credits-error`} message={errors.credits} />
          </FormField>
        </div>

        <FormField label="Title" htmlFor={`${ids}-title`}>
          <input
            {...fieldProps('title')}
            type="text"
            maxLength={TITLE_MAX}
            required
            placeholder="Software Testing"
            value={values.title}
            onChange={(e) => setValue('title', e.target.value)}
          />
          <FieldError id={`${ids}-title-error`} message={errors.title} />
        </FormField>

        <FormField label="Department" htmlFor={`${ids}-departmentId`}>
          <select
            {...fieldProps('departmentId')}
            required
            value={values.departmentId}
            onChange={(e) => setValue('departmentId', e.target.value)}
          >
            <option value="">Choose a department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
          <FieldError id={`${ids}-departmentId-error`} message={errors.departmentId} />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel={course ? 'Save' : 'Create'}
          submitDisabled={isPending}
        />
      </form>
    </Dialog>
  );
};

export type CourseAction = 'archive' | 'delete';

interface CourseActionDialogProps {
  action: CourseAction;
  course: Course;
  onClose: () => void;
  onDone: (message: string) => void;
}

const ACTION_TEXT: Record<
  CourseAction,
  { title: string; label: string; body: string; fallback: string; done: string }
> = {
  archive: {
    title: 'Archive this course?',
    label: 'Archive',
    body: 'Its classes stay as they are, but it is no longer offered for new classes. This cannot be undone.',
    fallback: 'Could not archive the course.',
    done: 'archived',
  },
  delete: {
    title: 'Delete this course?',
    label: 'Delete',
    body: 'A course that has classes, materials or question banks cannot be deleted. Archive it instead.',
    fallback: 'Could not delete the course.',
    done: 'deleted',
  },
};

/** Confirmation of "Archive" and "Delete"; nothing is sent before the Admin confirms. */
export const CourseActionDialog: React.FC<CourseActionDialogProps> = ({
  action,
  course,
  onClose,
  onDone,
}) => {
  const archiveMutation = useArchiveCourse();
  const deleteMutation = useDeleteCourse();
  const mutation = action === 'archive' ? archiveMutation : deleteMutation;
  const text = ACTION_TEXT[action];
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await mutation.mutateAsync(course.id);
      onDone(`Course ${course.code} ${text.done}.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, text.fallback));
    }
  };

  return (
    <Dialog open title={text.title} onClose={onClose} isPending={mutation.isPending} width={420}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />
        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed mb-2">
          <strong>
            {course.code} {course.title}
          </strong>
          . {text.body}
        </p>
        <DialogActions
          onCancel={onClose}
          submitLabel={text.label}
          submitDisabled={mutation.isPending}
        />
      </form>
    </Dialog>
  );
};
