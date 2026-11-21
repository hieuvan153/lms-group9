import React, { useEffect, useState } from 'react';
import { Account, useResetPassword } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface ResetPasswordDialogProps {
  account: Account | null;
  onClose: () => void;
  onReset: (fullName: string) => void;
}

/**
 * UI 6 note 7: Reset temporary password dialog
 * Sets a new temporary local password (10–128 chars). Existing passwords are never displayed.
 */
export const ResetPasswordDialog: React.FC<ResetPasswordDialogProps> = ({
  account,
  onClose,
  onReset,
}) => {
  const resetPasswordMutation = useResetPassword();
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (account) {
      setTemporaryPassword('');
      setError(null);
    }
  }, [account]);

  if (!account) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (temporaryPassword.length < 10 || temporaryPassword.length > 128) {
      setError('Temporary password must be between 10 and 128 characters.');
      return;
    }

    try {
      await resetPasswordMutation.mutateAsync({
        userId: account.id,
        temporaryPassword,
      });
      onReset(account.fullName);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reset temporary password.'));
    }
  };

  return (
    <Dialog
      open={Boolean(account)}
      title="Reset temporary password"
      onClose={onClose}
      width={440}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <div className="mb-3">
          <div className="text-sm font-bold text-gray-900">
            {account.fullName} · {account.signInMethod} sign-in
          </div>
          <div className="text-xs text-gray-500 font-mono">{account.email}</div>
        </div>

        <FormField
          label="New temporary password"
          hint="The user must set a new password at next sign-in. Existing passwords are never displayed."
        >
          <input
            aria-label="New temporary password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
            placeholder="At least 10 characters"
            value={temporaryPassword}
            onChange={(e) => setTemporaryPassword(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel="Reset"
          submitDisabled={resetPasswordMutation.isPending}
        />
      </form>
    </Dialog>
  );
};
