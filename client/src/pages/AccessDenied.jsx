import { useNavigate } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { useRole } from '../hooks/useRole.js';

// Matches the role-pill colors used on the Users management page — the
// closest existing "role badge" precedent in the app (the sidebar footer
// itself doesn't currently show one).
const ROLE_BADGE_STYLES = {
  SUPER_ADMIN: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 ring-purple-500/30',
  DEVELOPER: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 ring-blue-500/30',
  ADMINISTRATOR: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/30',
  READONLY: 'bg-gray-500/15 text-gray-700 dark:text-gray-300 ring-gray-500/30',
};

export default function AccessDenied() {
  const { role } = useRole();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-white px-6 py-12 text-center dark:bg-slate-900">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-500/10 text-red-500 dark:text-red-400">
        <ShieldOff size={40} />
      </div>

      <p className="mt-6 text-6xl font-extrabold tracking-tight text-gray-900 dark:text-white">403</p>
      <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">Access denied</h1>
      <p className="mt-2 max-w-md text-sm text-gray-500 dark:text-slate-400">
        You do not have permission to view this page. Contact your administrator if you believe this is a mistake.
      </p>

      {role && (
        <span
          className={`mt-4 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
            ROLE_BADGE_STYLES[role] || ROLE_BADGE_STYLES.READONLY
          }`}
        >
          {role}
        </span>
      )}

      <button
        onClick={() => navigate('/dashboard')}
        className="mt-8 flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
      >
        Back to dashboard
      </button>
    </div>
  );
}
