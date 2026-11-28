import React from 'react';

/** Red border on a field marked `aria-invalid`; the global input style sets the normal one. */
export const INVALID_FIELD_CLASS = 'w-full aria-[invalid=true]:border-[#BA5974]';

interface FieldErrorProps {
  id: string;
  message: string | undefined;
}

/** The message under a field, in the look of the course and term dialogs of feature 003. */
export function FieldError({ id, message }: FieldErrorProps) {
  if (!message) {
    return null;
  }
  return (
    <div id={id} className="mt-1 text-[11px] font-semibold text-[#BA5974]">
      {message}
    </div>
  );
}
