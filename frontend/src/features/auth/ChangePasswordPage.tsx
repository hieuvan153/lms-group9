import React, { useMemo, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { http } from '../../shared/api/http';
import { queryClient } from '../../shared/api/query-client';
import { signOut, useSession } from '../../shared/api/session';
import { getErrorMessage } from '../../shared/ui/format';
import { Shield, Info, Check, AlertCircle } from 'lucide-react';

/** The in-app target of `state.from` (path, query and hash), or null when it is not safe to use. */
function safeFromTarget(from: unknown): string | null {
  if (typeof from !== 'string' || !from.startsWith('/')) return null;
  const url = new URL(from, window.location.origin);
  if (url.origin !== window.location.origin) return null;
  if (matchPath({ path: '/change-password', caseSensitive: false, end: true }, url.pathname)) {
    return null;
  }
  return url.pathname + url.search + url.hash;
}

/**
 * UI 1 (State B) & UC-20: Change password page (/change-password)
 * - Forced change (`mustChangePassword`): no menu and no other page opens while the password is
 *   temporary; only the form and "Sign out".
 * - Voluntary change (opened from the header link "Change password"): the same form plus "Cancel",
 *   which changes nothing on the server and goes back to the page the header link came from
 *   (`location.state.from`), or to the home page of the role when there is none.
 * - Rule hint right below the input: at least 10 characters and different from the temporary password;
 *   inline error shown right next to the input.
 */
export const ChangePasswordPage: React.FC = () => {
  const { data: user } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  // Until the session is known the page shows the gate texts (the safe default).
  const isForced = user?.mustChangePassword ?? true;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLengthOk = newPassword.length >= 10 && newPassword.length <= 128;
  const isDifferentOk =
    newPassword.length > 0 &&
    currentPassword.length > 0 &&
    newPassword !== currentPassword;
  const isMatchOk =
    newPassword.length > 0 &&
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  // Strength score 0..4
  const strengthScore = useMemo(() => {
    if (!newPassword) return 0;
    let score = 0;
    if (newPassword.length >= 6) score += 1;
    if (newPassword.length >= 10) score += 1;
    if (/[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword)) score += 1;
    if (/[^A-Za-z0-9]/.test(newPassword) || newPassword.length >= 14) score += 1;
    return Math.min(4, score);
  }, [newPassword]);

  // Inline validation messages
  const lengthError =
    newPassword.length > 0 && newPassword.length < 10
      ? 'New password must be at least 10 characters.'
      : null;
  const sameError =
    newPassword.length >= 10 && currentPassword && newPassword === currentPassword
      ? isForced
        ? 'New password must be different from the current/temporary password.'
        : 'New password must be different from the current password.'
      : null;
  const mismatchError =
    confirmPassword.length > 0 && newPassword !== confirmPassword
      ? 'The two passwords do not match.'
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword) {
      setError('Current password is required.');
      return;
    }
    if (newPassword.length < 10) {
      setError('New password must be at least 10 characters.');
      return;
    }
    if (newPassword.length > 128) {
      setError('New password must be at most 128 characters.');
      return;
    }
    if (newPassword === currentPassword) {
      setError(
        isForced
          ? 'New password must be different from the temporary password.'
          : 'New password must be different from the current password.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await http.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      await queryClient.invalidateQueries({ queryKey: ['session'] });
      navigate(user?.roles.includes('ADMIN') ? '/accounts' : '/classes', {
        replace: true,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not change password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    // Back to the page the header link came from; the browser history is not used (it may hold
    // nothing but redirects). Only an in-app target is trusted: same origin (so not `//host`),
    // and not this page again, however it is spelled (`/CHANGE-PASSWORD`, `/a/../change-password/`).
    const from = (location.state as { from?: unknown } | null)?.from;
    const target = safeFromTarget(from);
    navigate(target ?? (user?.roles.includes('ADMIN') ? '/accounts' : '/classes'), {
      replace: true,
    });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/sign-in', { replace: true });
  };

  return (
    <div
      data-testid="change-password-page"
      className="min-h-screen flex flex-col bg-canvas-dots"
    >
      {/* Top Minimal Header — No navigation menu, only Brand & Sign out (UI 1 note 5) */}
      <header className="h-14 px-6 sm:px-10 flex items-center justify-between border-b border-[#EBE8E3] bg-[#F8F7F5]/90 backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#79152E] text-white font-black text-base flex items-center justify-center shadow-xs">
            L
          </div>
          <div>
            <span className="font-bold text-sm text-gray-900">LMS</span>
            <span className="text-xs text-gray-500 ml-2 hidden sm:inline">
              Online Learning &amp; Assessment System
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user?.email && (
            <span className="text-xs text-gray-500 font-mono hidden sm:inline">
              {user.email}
            </span>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="text-xs font-semibold text-[#79152E] hover:underline cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Centered Card */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-[460px] bg-white border border-[#EBE8E3] rounded-2xl shadow-lg p-7 sm:p-9">
          {/* Shield Icon */}
          <div className="w-14 h-14 rounded-2xl bg-[#FAEDEF] border border-[#F4D9DF] text-[#79152E] flex items-center justify-center mb-5">
            <Shield className="w-7 h-7" />
          </div>

          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight mb-1.5">
            Set a new password
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mb-6 leading-relaxed">
            {isForced
              ? 'Your password is temporary. Set a new one before you continue.'
              : 'Choose a new password for your account.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-[#FFDCE4] border border-[#F4D9DF] text-[#79152E] text-xs font-semibold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-[#BA5974] flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Current / Temporary password */}
            <div>
              <label
                htmlFor="current-password"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                {isForced ? 'Current (temporary) password' : 'Current password'}
              </label>
              <input
                id="current-password"
                aria-label="Current password"
                type="password"
                autoComplete="current-password"
                maxLength={128}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={isForced ? 'Enter your temporary password' : 'Enter your current password'}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] focus:outline-none"
              />
            </div>

            {/* New password */}
            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                New password
              </label>
              <input
                id="new-password"
                aria-label="New password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 10 characters"
                className={`w-full px-3.5 py-2.5 text-xs bg-white border rounded-xl focus:outline-none ${
                  lengthError || sameError
                    ? 'border-[#D02145] focus:border-[#D02145]'
                    : 'border-gray-200 focus:border-[#79152E]'
                }`}
              />
              <div className="text-[11px] text-gray-500 mt-1">
                {isForced
                  ? 'At least 10 characters, different from the temporary one'
                  : 'At least 10 characters, different from the current one'}
              </div>
              {(lengthError || sameError) && (
                <div className="text-[11px] font-semibold text-[#D02145] mt-1 flex items-center gap-1">
                  <span>!</span>
                  <span>{lengthError ?? sameError}</span>
                </div>
              )}

              {/* Strength meter bars */}
              <div className="grid grid-cols-4 gap-1.5 mt-2.5">
                {[1, 2, 3, 4].map((bar) => (
                  <div
                    key={bar}
                    className={`h-1.5 rounded-full transition-colors ${
                      strengthScore >= bar ? 'bg-[#79152E]' : 'bg-gray-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-gray-500 mt-1">
                {strengthScore === 0
                  ? 'Password strength appears as you type'
                  : strengthScore === 1
                    ? 'Strength: Weak'
                    : strengthScore === 2
                      ? 'Strength: Fair'
                      : strengthScore === 3
                        ? 'Strength: Good'
                        : 'Strength: Strong'}
              </p>
            </div>

            {/* Requirements checklist */}
            <ul className="space-y-1.5 py-1 text-xs">
              <li
                className={`flex items-center gap-2 ${
                  isLengthOk ? 'text-gray-900 font-medium' : 'text-gray-500'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                    isLengthOk
                      ? 'bg-[#009D57] border-[#009D57] text-white'
                      : 'border-gray-300'
                  }`}
                >
                  {isLengthOk && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span>At least 10 characters</span>
              </li>

              <li
                className={`flex items-center gap-2 ${
                  isDifferentOk ? 'text-gray-900 font-medium' : 'text-gray-500'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                    isDifferentOk
                      ? 'bg-[#009D57] border-[#009D57] text-white'
                      : 'border-gray-300'
                  }`}
                >
                  {isDifferentOk && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span>
                  {isForced ? 'Different from the temporary password' : 'Different from the current password'}
                </span>
              </li>

              <li
                className={`flex items-center gap-2 ${
                  isMatchOk ? 'text-gray-900 font-medium' : 'text-gray-500'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                    isMatchOk
                      ? 'bg-[#009D57] border-[#009D57] text-white'
                      : 'border-gray-300'
                  }`}
                >
                  {isMatchOk && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span>Both entries match</span>
              </li>
            </ul>

            {/* Confirm new password */}
            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Confirm new password
              </label>
              <input
                id="confirm-password"
                aria-label="Confirm new password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className={`w-full px-3.5 py-2.5 text-xs bg-white border rounded-xl focus:outline-none ${
                  mismatchError
                    ? 'border-[#D02145] focus:border-[#D02145]'
                    : 'border-gray-200 focus:border-[#79152E]'
                }`}
              />
              {mismatchError && (
                <div className="text-[11px] font-semibold text-[#D02145] mt-1 flex items-center gap-1">
                  <span>!</span>
                  <span>{mismatchError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 bg-[#79152E] hover:bg-[#621024] text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer mt-2"
            >
              {submitting ? 'Saving...' : 'Save and continue'}
            </button>

            {user && !user.mustChangePassword && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancel}
                className="w-full py-3 px-5 bg-white hover:bg-[#FAEDEF] text-[#79152E] border border-[#79152E] font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
          </form>

          {/* Bottom Sign out & Gate notice (UI 1 note 5) */}
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs font-semibold text-gray-700 hover:text-[#79152E] underline underline-offset-2 cursor-pointer"
            >
              Sign out
            </button>
          </div>

          {isForced && (
            <div className="mt-5 p-3 rounded-xl bg-[#FAF9F7] border border-[#EBE8E3] flex items-start gap-2.5 text-xs text-gray-500">
              <Info className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
              <span>
                No menu and no other page opens until the new password is saved.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
