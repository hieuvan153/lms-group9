import React, { useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { http, setCsrfToken } from '../../shared/api/http';
import { queryClient } from '../../shared/api/query-client';
import { CurrentUser } from '../../shared/api/session';
import { setStoredRoleView } from '../../app/role-view';
import { getErrorMessage } from '../../shared/ui/format';
import { AlertCircle } from 'lucide-react';

export const NEUTRAL_SIGNIN_MESSAGE =
  'Sign-in failed. Check your details or contact your administrator.';

/**
 * UI 1 (State A): Sign-in page (/sign-in)
 * Matches the provided reference design:
 *  - Left deep maroon panel (#681224 / #79152E) with top-right dot matrix, LMS logo,
 *    headline, arch + bookshelf + 3 diverse students ("Hi!") illustration, and footer note.
 *  - Right cream panel (#FAF8F6) with "Sign in", Microsoft sign-in button,
 *    "Admins only" divider, and "Admin sign-in" card.
 */
export const SignInPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  // RequireAuth passes the page the user was trying to reach, so sign-in can
  // return them there instead of always dropping them on the default landing.
  // "/" has no page of its own (it only redirects), so it falls back to the landing by role.
  const requestedPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
  const fromPath = requestedPath === '/' ? undefined : requestedPath;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const queryError = searchParams.get('error');
  const queryErrorMessage =
    queryError === 'refused'
      ? NEUTRAL_SIGNIN_MESSAGE
      : queryError === 'unavailable'
        ? 'Microsoft sign-in is not available.'
        : null;

  const showMessage = (text: string | null) => {
    setMessage(text);
  };

  const signIn = () => {
    showMessage(null);
    if (import.meta.env.DEV && import.meta.env.MODE === 'mock') {
      // The standalone mock has no identity provider; surface the neutral message.
      showMessage('Microsoft sign-in is not available.');
      return;
    }
    // The backend issues a 302 redirect to the Microsoft identity provider.
    window.location.assign('/api/auth/microsoft');
  };

  const signInLocal = async (inputEmail: string, inputPassword: string) => {
    showMessage(null);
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
      if (res.data.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (res.data.roles.includes('ADMIN')) {
        setStoredRoleView('ADMIN');
        navigate('/accounts', { replace: true });
      } else {
        navigate('/classes', { replace: true });
      }
    } catch (err) {
      showMessage(getErrorMessage(err, NEUTRAL_SIGNIN_MESSAGE));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInLocal(email, password);
  };

  const displayedError = message ?? queryErrorMessage;

  return (
    <section
      data-testid="sign-in-page"
      className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F6]"
    >
      {/* Left Maroon Branding & Campus Illustration Panel */}
      <aside className="lg:w-[48%] bg-[#681224] text-white px-8 sm:px-14 lg:px-16 py-10 sm:py-12 flex flex-col justify-between relative overflow-hidden select-none">
        {/* Top-right decorative dot grid */}
        <svg
          className="absolute top-3 right-3 w-44 h-44 pointer-events-none opacity-25"
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
        >
          {Array.from({ length: 10 }).map((_, row) =>
            Array.from({ length: 10 }).map((__, col) => (
              <circle
                key={`${row}-${col}`}
                cx={8 + col * 16}
                cy={8 + row * 16}
                r="1.6"
                fill="#FFFFFF"
              />
            )),
          )}
        </svg>

        {/* Top Brand + Headline */}
        <div className="relative z-10">
          {/* Brand Logo */}
          <div className="flex items-center gap-3.5 mb-10 sm:mb-12">
            <div className="w-11 h-11 rounded-xl bg-white text-[#79152E] font-black text-xl flex items-center justify-center shadow-xs">
              L
            </div>
            <span className="text-xl font-bold tracking-wide text-white">LMS</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.15] mb-5 max-w-md text-white">
            Online Learning &amp; Assessment System
          </h2>
          <p className="text-sm sm:text-[15px] text-white/80 max-w-md leading-relaxed">
            One place for classes, rosters and assessments at the{' '}
            <span className="text-white font-semibold underline underline-offset-4">
              university
            </span>
            .
          </p>
        </div>

        {/* Center Vector Illustration matching reference image */}
        <div className="relative z-10 my-6 flex items-center justify-center">
          <svg
            viewBox="0 0 460 270"
            className="w-full max-w-[430px] h-auto"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Decorative sparkles & dots */}
            <circle cx="94" cy="48" r="3" fill="#F9E3E6" opacity="0.85" />
            <circle cx="48" cy="108" r="2" fill="#F9E3E6" opacity="0.4" />
            <circle cx="385" cy="96" r="2" fill="#F9E3E6" opacity="0.45" />
            {/* Plus sparkle */}
            <path
              d="M358 60H370M364 54V66"
              stroke="#F9E3E6"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Center Rounded Arch Doorway */}
            <path
              d="M142 238V110C142 64 256 64 256 110V238H142Z"
              fill="#8B2236"
            />
            <path
              d="M152 238V112C152 74 246 74 246 112V238H152Z"
              fill="#A83249"
            />
            <line
              x1="199"
              y1="82"
              x2="199"
              y2="238"
              stroke="#741729"
              strokeWidth="3"
            />

            {/* Left Bookshelf */}
            <rect x="40" y="102" width="84" height="136" rx="3" fill="#841D31" />
            <rect x="47" y="110" width="70" height="54" fill="#580E1D" />
            <rect x="47" y="172" width="70" height="56" fill="#580E1D" />
            {/* Top shelf books */}
            <rect x="52" y="124" width="9" height="40" rx="1.5" fill="#FACC15" />
            <rect x="63" y="118" width="10" height="46" rx="1.5" fill="#F8FAFC" />
            <rect x="75" y="126" width="9" height="38" rx="1.5" fill="#FB7185" />
            <rect x="86" y="120" width="10" height="44" rx="1.5" fill="#4ADE80" />
            <rect
              x="99"
              y="122"
              width="9"
              height="42"
              rx="1.5"
              transform="rotate(-8 99 122)"
              fill="#FB923C"
            />
            {/* Bottom shelf books */}
            <rect x="52" y="190" width="8" height="38" rx="1.5" fill="#F8FAFC" />
            <rect x="62" y="182" width="10" height="46" rx="1.5" fill="#FACC15" />
            <rect x="74" y="192" width="9" height="36" rx="1.5" fill="#EF4444" />
            <rect x="86" y="206" width="25" height="22" rx="4" fill="#5EEAD4" />

            {/* Speech bubble "Hi!" */}
            <rect x="268" y="48" width="54" height="30" rx="15" fill="#FFFFFF" />
            <polygon points="276,76 266,85 285,77" fill="#FFFFFF" />
            <text
              x="295"
              y="68"
              textAnchor="middle"
              fontSize="14"
              fontWeight="800"
              fill="#4A101D"
              fontFamily="Inter, sans-serif"
            >
              Hi!
            </text>

            {/* Left Student (Person with bun, glasses, cream sweater, tablet, waving) */}
            {/* Legs */}
            <rect x="130" y="178" width="9" height="54" fill="#3E2723" />
            <rect x="145" y="178" width="9" height="54" fill="#3E2723" />
            {/* Shoes */}
            <rect x="126" y="230" width="14" height="7" rx="3.5" fill="#1F1614" />
            <rect x="144" y="230" width="14" height="7" rx="3.5" fill="#1F1614" />
            {/* Right raised arm */}
            <path
              d="M158 124L194 98"
              stroke="#F5EBE6"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <circle cx="197" cy="96" r="5" fill="#D99B66" />
            {/* Left arm holding white tablet */}
            <path
              d="M124 124L114 148"
              stroke="#F5EBE6"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <rect
              x="109"
              y="136"
              width="22"
              height="29"
              rx="3"
              transform="rotate(-12 109 136)"
              fill="#FFFFFF"
            />
            {/* Torso */}
            <rect x="121" y="116" width="40" height="64" rx="8" fill="#F5EBE6" />
            {/* Neck & Head */}
            <rect x="137" y="104" width="8" height="14" fill="#D99B66" />
            <circle cx="141" cy="68" r="9.5" fill="#2B1810" />
            <circle cx="141" cy="89" r="16" fill="#D99B66" />
            {/* Hair covering top of head */}
            <path d="M124.5 85 A16.5 16.5 0 0 1 157.5 85 Z" fill="#2B1810" />
            {/* Glasses */}
            <circle
              cx="135"
              cy="89"
              r="5"
              stroke="#2B1810"
              strokeWidth="1.8"
              fill="none"
            />
            <circle
              cx="147"
              cy="89"
              r="5"
              stroke="#2B1810"
              strokeWidth="1.8"
              fill="none"
            />
            <line x1="140" y1="89" x2="142" y2="89" stroke="#2B1810" strokeWidth="1.8" />
            {/* Smile */}
            <path
              d="M138 96Q141 99 144 96"
              stroke="#2B1810"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />

            {/* Middle Student (Yellow top, waving hand up) */}
            {/* Legs */}
            <rect x="218" y="178" width="9" height="54" fill="#3E2723" />
            <rect x="233" y="178" width="9" height="54" fill="#3E2723" />
            {/* Shoes */}
            <rect x="214" y="230" width="14" height="7" rx="3.5" fill="#1F1614" />
            <rect x="232" y="230" width="14" height="7" rx="3.5" fill="#1F1614" />
            {/* Waving right arm */}
            <path
              d="M246 126L262 86"
              stroke="#FACC15"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <circle cx="263" cy="82" r="5" fill="#C68642" />
            {/* Left arm */}
            <path
              d="M214 126L208 162"
              stroke="#FACC15"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <circle cx="208" cy="166" r="4.5" fill="#C68642" />
            {/* Torso */}
            <rect x="211" y="118" width="38" height="62" rx="8" fill="#FACC15" />
            {/* Neck & Head */}
            <rect x="226" y="106" width="8" height="14" fill="#C68642" />
            <circle cx="230" cy="91" r="15" fill="#C68642" />
            {/* Hair covering top of head */}
            <path d="M214.5 87 A15.5 15.5 0 0 1 245.5 87 Z" fill="#1F1614" />
            {/* Eyes & Smile */}
            <circle cx="225" cy="91" r="1.6" fill="#1F1614" />
            <circle cx="235" cy="91" r="1.6" fill="#1F1614" />
            <path
              d="M226 97Q230 100 234 97"
              stroke="#1F1614"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />

            {/* Right Student at Desk with Headphones & Laptop */}
            {/* Torso (Teal shirt) */}
            <path d="M304 182V144C304 132 346 132 346 144V182H304Z" fill="#34D399" />
            {/* Neck & Head */}
            <rect x="321" y="118" width="8" height="14" fill="#8D5524" />
            {/* Headphones band */}
            <path
              d="M308 104C308 82 342 82 342 104"
              stroke="#FFFFFF"
              strokeWidth="4"
              fill="none"
            />
            <circle cx="325" cy="105" r="15" fill="#8D5524" />
            {/* Hair covering top of head */}
            <path d="M309.5 101 A15.5 15.5 0 0 1 340.5 101 Z" fill="#1F1614" />
            {/* Headphone ear cups */}
            <rect x="305" y="99" width="6" height="13" rx="3" fill="#FFFFFF" />
            <rect x="339" y="99" width="6" height="13" rx="3" fill="#FFFFFF" />
            {/* Eyes & Smile */}
            <circle cx="320" cy="105" r="1.5" fill="#1F1614" />
            <circle cx="330" cy="105" r="1.5" fill="#1F1614" />
            <path
              d="M322 111Q325 113 328 111"
              stroke="#1F1614"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />

            {/* Laptop on desk */}
            <rect x="303" y="152" width="44" height="28" rx="3" fill="#F5EBE6" />
            <circle cx="325" cy="166" r="4" fill="#A83249" />

            {/* Wooden Desk */}
            <rect x="278" y="180" width="94" height="9" rx="2" fill="#D49B6A" />
            <rect x="286" y="189" width="8" height="49" fill="#B87D4B" />
            <rect x="356" y="189" width="8" height="49" fill="#B87D4B" />

            {/* Potted Plant on Right */}
            <path
              d="M394 205C388 188 389 170 395 162C400 172 400 188 394 205Z"
              fill="#22C55E"
            />
            <path
              d="M396 205C402 188 411 176 416 172C414 184 406 196 396 205Z"
              fill="#4ADE80"
            />
            <polygon points="386,205 408,205 412,238 382,238" fill="#FACC15" />

            {/* Ground Shadow Bar */}
            <rect x="26" y="236" width="404" height="10" rx="5" fill="#4D0B19" />
          </svg>
        </div>

        {/* Bottom Note: No self-registration */}
        <p className="relative z-10 text-xs sm:text-[13px] text-white/75 max-w-md leading-relaxed">
          There is no self-registration. Accounts are created by an Admin or by a class roster
          import.
        </p>
      </aside>

      {/* Right Sign-in Form Area */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-[#FAF8F6]">
        <div className="w-full max-w-[420px]">
          <h1 className="text-2xl sm:text-[30px] font-extrabold text-gray-900 tracking-tight mb-2">
            Sign in
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mb-7 leading-relaxed">
            Students and lecturers use their university Microsoft account.
          </p>

          {/* Note 1: Sign in with Microsoft (Primary Action) */}
          <button
            type="button"
            onClick={signIn}
            disabled={submitting}
            className="w-full py-3.5 px-5 bg-[#79152E] hover:bg-[#621024] text-white font-bold text-sm rounded-xl shadow-xs flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            <span className="w-6 h-6 rounded bg-white flex items-center justify-center flex-shrink-0">
              <span
                className="inline-grid grid-cols-2 grid-rows-2 w-3.5 h-3.5 gap-[1.5px]"
                aria-hidden="true"
              >
                <span className="bg-[#f25022] block" />
                <span className="bg-[#7fba00] block" />
                <span className="bg-[#00a4ef] block" />
                <span className="bg-[#ffb900] block" />
              </span>
            </span>
            <span>Sign in with Microsoft</span>
          </button>

          <p className="text-center text-xs text-gray-500 mt-3">
            Only accounts of the university domain are accepted.
          </p>

          {/* Note 2: Neutral Error Banner */}
          {displayedError && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-xl bg-[#FFDCE4] border border-[#F4D9DF] text-[#79152E] text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-[#BA5974] flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">{displayedError}</div>
              </div>
            </div>
          )}

          {/* Divider */}
          <div className="flex items-center gap-3.5 my-7 text-xs text-gray-400 font-medium">
            <div className="h-px flex-1 bg-[#E9E5E0]" />
            <span>Admins only</span>
            <div className="h-px flex-1 bg-[#E9E5E0]" />
          </div>

          {/* Note 3: Admin sign-in card (Secondary Form) */}
          <div className="bg-white border border-[#EDEAE4] rounded-2xl p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-bold text-gray-900">Admin sign-in</h3>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3F1ED] text-gray-600">
                Local password
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="signin-email"
                  className="block text-xs font-bold text-gray-800 mb-1.5"
                >
                  E-mail
                </label>
                <input
                  id="signin-email"
                  aria-label="E-mail"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@lms.test"
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-lg focus:border-[#79152E] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="signin-password"
                  className="block text-xs font-bold text-gray-800 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="signin-password"
                  aria-label="Password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-lg focus:border-[#79152E] focus:outline-none"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-white hover:bg-[#FAEDEF] text-[#79152E] border border-[#79152E] font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Signing in...' : 'Sign in'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
