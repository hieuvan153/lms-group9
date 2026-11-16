import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { http } from '../../shared/api/http';
import { queryClient } from '../../shared/api/query-client';
import { signOut, useSession } from '../../shared/api/session';
import { ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

export const ChangePasswordPage: React.FC = () => {
  const { data: user } = useSession();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await http.post('/auth/change-password', { currentPassword, newPassword });
      await queryClient.invalidateQueries({ queryKey: ['session'] });
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not change password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/sign-in', { replace: true });
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '14px',
          }}
        >
          <h1 style={{ margin: 0, fontSize: '20px' }}>Change password</h1>
          <button type="button" className="link-btn" onClick={handleSignOut}>
            Sign out
          </button>
        </div>

        {user?.mustChangePassword && (
          <p style={{ fontSize: '13px', color: 'var(--muted)', marginTop: 0 }}>
            You are using a temporary password. Choose a new one to continue.
          </p>
        )}

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <FormField label="Current password">
            <input
              aria-label="Current password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="New password" hint="At least 10 characters.">
            <input
              aria-label="New password"
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <button
            type="submit"
            className="btn-primary"
            disabled={submitting}
            style={{ width: '100%', padding: '10px', marginTop: '6px' }}
          >
            {submitting ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      </div>
    </div>
  );
};
