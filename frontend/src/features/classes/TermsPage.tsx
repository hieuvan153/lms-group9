import React, { useState } from 'react';
import {
  Term,
  useCreateTerm,
  useDeleteTerm,
  useTerms,
  useUpdateTerm,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { getErrorMessage } from '../../shared/ui/format';

export const TermsPage: React.FC = () => {
  const { data, isLoading } = useTerms({ limit: 100 });
  const createTerm = useCreateTerm();
  const updateTerm = useUpdateTerm();
  const deleteTerm = useDeleteTerm();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const openNewDialog = () => {
    setEditingTerm(null);
    setCode('');
    setName('');
    setStartDate('');
    setEndDate('');
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (term: Term) => {
    setEditingTerm(term);
    setCode(term.code);
    setName(term.name);
    setStartDate(term.startDate);
    setEndDate(term.endDate);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editingTerm) {
        await updateTerm.mutateAsync({
          id: editingTerm.id,
          code: code.trim(),
          name: name.trim(),
          startDate,
          endDate,
        });
      } else {
        await createTerm.mutateAsync({
          code: code.trim(),
          name: name.trim(),
          startDate,
          endDate,
        });
      }
      setDialogOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save the term.'));
    }
  };

  const handleDelete = async (term: Term) => {
    setPageError(null);
    try {
      await deleteTerm.mutateAsync(term.id);
    } catch (err) {
      setPageError(getErrorMessage(err, 'Could not delete the term.'));
    }
  };

  const terms = data?.items ?? [];

  return (
    <div>
      <PageHeader
        breadcrumb="Administration / Terms"
        title="Academic terms"
        actions={
          <button type="button" className="btn-primary" onClick={openNewDialog}>
            New term
          </button>
        }
      />

      <ErrorBanner message={pageError} />

      {isLoading ? (
        <p>Loading terms...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Start date</th>
              <th>End date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {terms.map((term) => (
              <tr key={term.id}>
                <td>{term.code}</td>
                <td>{term.name}</td>
                <td>{term.startDate}</td>
                <td>{term.endDate}</td>
                <td style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => openEditDialog(term)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleDelete(term)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {terms.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No terms found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      <Dialog
        open={dialogOpen}
        title={editingTerm ? 'Edit term' : 'New term'}
        onClose={() => setDialogOpen(false)}
      >
        <form onSubmit={handleSave}>
          <ErrorBanner message={formError} />

          <FormField label="Term code">
            <input
              aria-label="Term code"
              type="text"
              required
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Name">
            <input
              aria-label="Name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Start date">
            <input
              aria-label="Start date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="End date">
            <input
              aria-label="End date"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <DialogActions onCancel={() => setDialogOpen(false)} submitLabel="Save" />
        </form>
      </Dialog>
    </div>
  );
};
