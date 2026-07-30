import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { MIN_USERNAME_LENGTH } from '../utils/validators.js';

const FEATURES = [
  { icon: Activity, title: 'Real-time Channel Monitoring', desc: 'Live status, queues, and throughput at a glance' },
  { icon: HeartPulse, title: 'HL7 and FHIR Data Visibility', desc: 'See message formats flowing through every channel' },
  { icon: ShieldCheck, title: 'Zero-downtime Channel Control', desc: 'Start, stop, pause, and redeploy with confidence' },
];

function NetworkIllustration() {
  return (
    <svg viewBox="0 0 400 260" className="w-full max-w-md" fill="none" aria-hidden="true">
      <g stroke="rgba(96,165,250,0.5)" strokeWidth="1.5">
        <line x1="200" y1="130" x2="70" y2="60" />
        <line x1="200" y1="130" x2="330" y2="60" />
        <line x1="200" y1="130" x2="60" y2="190" />
        <line x1="200" y1="130" x2="340" y2="190" />
        <line x1="200" y1="130" x2="200" y2="30" />
        <line x1="70" y1="60" x2="200" y2="30" />
        <line x1="330" y1="60" x2="200" y2="30" />
      </g>
      <polyline
        points="150,225 168,225 176,205 188,240 198,215 208,225 250,225"
        fill="none"
        stroke="rgba(52,211,153,0.7)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="200" cy="130" r="14" fill="#3b82f6" />
      <circle cx="200" cy="30" r="7" fill="#60a5fa" />
      <circle cx="70" cy="60" r="7" fill="#818cf8" />
      <circle cx="330" cy="60" r="7" fill="#818cf8" />
      <circle cx="60" cy="190" r="7" fill="#34d399" className="animate-pulse" />
      <circle cx="340" cy="190" r="7" fill="#34d399" className="animate-pulse" />
    </svg>
  );
}

export default function Login() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const sessionExpired = new URLSearchParams(location.search).get('session') === 'expired';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(sessionExpired ? 'Your session has expired. Please sign in again.' : '');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errors = {};
    // Presence and length only. The format rule belongs on the Add/Edit User
    // form, where an account is created — rejecting a malformed username here
    // would just tell an attacker which shapes are worth trying.
    if (!username.trim()) errors.username = 'Username is required';
    else if (username.trim().length < MIN_USERNAME_LENGTH)
      errors.username = `Username must be at least ${MIN_USERNAME_LENGTH} characters`;
    if (!password) errors.password = 'Password is required';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate(location.state?.from?.pathname || '/select-server', { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const serverMessage = err.response?.data?.message;

      if (status === 401) {
        // Deliberately generic: the server returns the same body for an
        // unknown address and a wrong password so accounts can't be
        // enumerated, and the UI must not undo that.
        setError('Invalid credentials. Please check your username and password.');
      } else if (status === 400 || status === 403) {
        // 400 = malformed request, 403 = ACCOUNT_DEACTIVATED. Both carry a
        // specific, safe-to-display reason from the server.
        setError(serverMessage || 'Unable to sign in. Please check your details and try again.');
      } else if (status === 503) {
        setError(
          serverMessage ||
            'Cannot connect to Mirth Connect server. Please ensure the server is running at localhost:8443.'
        );
      } else {
        setError(err.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full animate-fade-in flex-col bg-white dark:bg-slate-900 lg:flex-row">
      {/* Left column — brand / illustration, hidden on mobile */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-slate-900 to-slate-800 lg:flex lg:w-[55%] lg:flex-col lg:items-center lg:justify-center lg:px-12">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="animate-blob absolute -left-20 top-10 h-72 w-72 rounded-full bg-blue-600/30 blur-3xl" />
          <div className="animate-blob absolute right-0 top-1/3 h-80 w-80 rounded-full bg-indigo-600/20 blur-3xl [animation-delay:4s]" />
          <div className="animate-blob absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl [animation-delay:8s]" />
        </div>

        <div className="relative z-10 flex flex-col items-center text-center">
          <NetworkIllustration />
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white">MirthOps</h1>
          <p className="mt-2 text-lg text-slate-400">Enterprise Integration Dashboard</p>

          <div className="mt-10 w-full max-w-sm space-y-5 text-left">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                  <Icon size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-xs text-slate-400">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right column — form */}
      <div className="relative flex flex-1 items-center justify-center bg-white px-6 py-12 dark:bg-slate-900 lg:w-[45%]">
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="absolute right-5 top-5 rounded-md border border-gray-200 bg-white p-2 text-gray-500 shadow-sm transition hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">
              M
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome Back</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Sign in to your integration dashboard</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="username" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                Username
              </label>
              <div className="relative">
                <User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500" />
                <input
                  id="username"
                  name="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your username"
                  aria-invalid={!!fieldErrors.username}
                  className={`w-full rounded-md border py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                    fieldErrors.username
                      ? 'border-red-400 dark:border-red-500'
                      : 'border-gray-300 dark:border-slate-600'
                  } bg-white text-gray-900 dark:bg-slate-700 dark:text-white`}
                />
              </div>
              {fieldErrors.username && <p className="mt-1 text-xs text-red-500">{fieldErrors.username}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                Password
              </label>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={`w-full rounded-md border py-2.5 pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                    fieldErrors.password
                      ? 'border-red-400 dark:border-red-500'
                      : 'border-gray-300 dark:border-slate-600'
                  } bg-white text-gray-900 dark:bg-slate-700 dark:text-white`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.password && <p className="mt-1 text-xs text-red-500">{fieldErrors.password}</p>}
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 accent-blue-600 dark:border-slate-600"
              />
              Remember me
            </label>

            {error && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-blue-600 to-blue-500 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-blue-500 hover:to-blue-400 disabled:opacity-60"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              Sign In
            </button>

            <div className="flex items-center justify-center gap-2 pt-1 text-xs text-gray-500 dark:text-slate-500">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Connecting to Mirth Connect server at {settings.mirthHost}:{settings.mirthPort}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
