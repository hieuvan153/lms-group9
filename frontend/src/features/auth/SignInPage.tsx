import React, { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { http, setCsrfToken } from '../../shared/api/http';
import { queryClient } from '../../shared/api/query-client';
import { CurrentUser, useSession } from '../../shared/api/session';
import { ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

export const NEUTRAL_SIGNIN_MESSAGE =
  'Sign-in failed. Check your details or contact your administrator.';

export const SignInPage: React.FC = () => {
  const { data: user, isLoading } = useSession();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/" replace />;
  }

  const queryError = searchParams.get('error');
  const queryErrorMessage =
    queryError === 'refused'
      ? NEUTRAL_SIGNIN_MESSAGE
      : queryError === 'unavailable'
        ? 'Microsoft sign-in is not available.'
        : null;

  const signIn = () => {
    window.location.assign('/api/auth/microsoft');
  };

  const signInLocal = async (inputEmail: string, inputPassword: string) => {
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await http.post<CurrentUser>('/auth/login', {
        email: inputEmail.trim().toLowerCase(),
        password: inputPassword,
      });
      if (res.data?.csrfToken) {
        setCsrfToken(res.data.csrfToken);
      }
      queryClient.setQueryData(['session'], res.data);
      navigate(res.data.mustChangePassword ? '/change-password' : '/', { replace: true });
    } catch (err) {
      setMessage(getErrorMessage(err, NEUTRAL_SIGNIN_MESSAGE));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInLocal(email, password);
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '22px' }}>
          <div className="app-logo" style={{ background: 'var(--maroon)', color: '#fff' }}>
            L
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '18px', color: 'var(--maroon-dark)' }}>LMS</div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Learning &amp; Assessment</div>
          </div>
        </div>

        <ErrorBanner message={message ?? queryErrorMessage} />

        <button
          type="button"
          className="btn-primary"
          onClick={signIn}
          style={{ width: '100%', padding: '11px', marginBottom: '20px' }}
        >
          Sign in with Microsoft
        </button>

        <div
          style={{
            textAlign: 'center',
            fontSize: '12px',
            color: 'var(--muted)',
            margin: '4px 0 16px',
          }}
        >
          or sign in as administrator
        </div>

        <form onSubmit={handleSubmit}>
          <FormField label="E-mail">
            <input
              aria-label="E-mail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Password">
            <input
              aria-label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <button
            type="submit"
            className="btn-secondary"
            disabled={submitting}
            style={{ width: '100%', padding: '10px' }}
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
};
