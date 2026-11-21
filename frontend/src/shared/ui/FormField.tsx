import React, { useId } from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({ label, htmlFor, hint, children }) => {
  const generatedId = useId();
  const childElement = React.isValidElement<{ id?: string }>(children) ? children : null;
  const controlId = htmlFor ?? childElement?.props.id ?? generatedId;
  const linkedChildren =
    childElement && !childElement.props.id
      ? React.cloneElement(childElement, { id: controlId })
      : children;

  return (
    <div style={{ marginBottom: '14px' }}>
      <label
        htmlFor={controlId}
        style={{
          display: 'block',
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--maroon-dark)',
          marginBottom: '5px',
        }}
      >
        {label}
      </label>
      {linkedChildren}
      {hint && (
        <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>{hint}</div>
      )}
    </div>
  );
};

interface ErrorBannerProps {
  message: string | null | undefined;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message }) => {
  if (!message) {
    return null;
  }
  return (
    <div className="error-banner" role="alert">
      {message}
    </div>
  );
};

interface DialogActionsProps {
  onCancel: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  submitDisabled?: boolean;
}

/** Every input dialog: "Cancel" on the left, primary action on the right. */
export const DialogActions: React.FC<DialogActionsProps> = ({
  onCancel,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  submitDisabled = false,
}) => {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
      <button type="button" className="btn-secondary" onClick={onCancel}>
        {cancelLabel}
      </button>
      <button type="submit" className="btn-primary" disabled={submitDisabled}>
        {submitLabel}
      </button>
    </div>
  );
};
