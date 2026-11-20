import React, { useEffect, useState } from 'react';
import { Account, useSuspendAccount } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface SuspendDialogProps {
  account: Account | null;
  onClose: () => void;
  onSuspended: (fullName: string) => void;
}

/**
 * UI 6 note 8: Suspend account confirmation dialog
 * States the consequence (cannot sign in, open sessions end, can be reactivated later).
 */
export const SuspendDialog: React.FC<SuspendDialogProps> = ({
  account,
  onClose,
  onSuspended,
}) => {
  const suspendMutation = useSuspendAccount();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (account) {
      setError(null);
    }
  }, [account]);

  if (!account) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await suspendMutation.mutateAsync(account.id);
      onSuspended(account.fullName);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not suspend account.'));
    }
  };

  return (
    <Dialog open={Boolean(account)} title="Suspend this account?" onClose={onClose} width={420}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed mb-2">
          <strong>{account.fullName}</strong> ({account.email}) cannot sign in and the open
          sessions end. You can reactivate it later.
        </p>

        <DialogActions
          onCancel={onClose}
          submitLabel="Suspend"
          submitDisabled={suspendMutation.isPending}
        />
      </form>
    </Dialog>
  );
};
