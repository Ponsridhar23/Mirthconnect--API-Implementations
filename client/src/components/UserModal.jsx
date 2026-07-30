import { useState } from 'react';
import { Check, Eye, EyeOff, Loader2, UserPlus, X } from 'lucide-react';
import { useCreateUser, useUpdateUser } from '../hooks/useUsers.js';
import { isValidEmail, isValidUsername, MIN_USERNAME_LENGTH } from '../utils/validators.js';

const ROLE_OPTIONS = [
  { value: 'SUPER_ADMIN', dot: 'bg-purple-500' },
  { value: 'DEVELOPER', dot: 'bg-blue-500' },
  { value: 'ADMINISTRATOR', dot: 'bg-amber-500' },
  { value: 'READONLY', dot: 'bg-gray-400' },
];

export default function UserModal({ isOpen, mode, user, onClose, onSuccess }) {
  const isEdit = mode === 'edit';
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const mutation = isEdit ? updateMutation : createMutation;

  const [username, setUsername] = useState(isEdit ? user?.username || '' : '');
  const [email, setEmail] = useState(isEdit ? user?.email || '' : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState(isEdit ? user?.role || 'READONLY' : 'READONLY');
  const [receiveEmailAlerts, setReceiveEmailAlerts] = useState(
    isEdit ? user?.receiveEmailAlerts !== false : true
  );
  const [active, setActive] = useState(isEdit ? user?.active !== false : true);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  if (!isOpen) return null;

  const showConfirmPassword = !isEdit || password.length > 0;

  function validate() {
    const next = {};

    // Username authenticates, so it is format-checked here as well as on the
    // server. Uniqueness can only be decided server-side, which answers with
    // 409 and surfaces via formError.
    if (!username.trim()) next.username = 'Username is required';
    else if (!isValidUsername(username))
      next.username = `At least ${MIN_USERNAME_LENGTH} characters, letters, numbers, and underscores only`;

    // Email never authenticates — it is the destination for monitoring alert
    // emails — but it is mandatory, format-checked, and unique all the same.
    if (!email.trim()) next.email = 'Email address is required';
    else if (!isValidEmail(email)) next.email = 'Enter a valid email address';

    if (!isEdit && !password) {
      next.password = 'Password is required';
    } else if (password && password.length < 6) {
      next.password = 'Password must be at least 6 characters';
    }

    if (showConfirmPassword && password && password !== confirmPassword) {
      next.confirmPassword = 'Passwords do not match';
    }

    if (!role) next.role = 'Role is required';

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  // Reused by the Name and Email inputs so both keep the exact styling the
  // form already used, error state included.
  function inputClass(hasError) {
    return `w-full rounded-md border py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
      hasError ? 'border-red-400 dark:border-red-500' : 'border-gray-300 dark:border-slate-600'
    } bg-white text-gray-900 dark:bg-slate-800 dark:text-white`;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;

    const payload = { username: username.trim(), email: email.trim(), role, active, receiveEmailAlerts };
    // password is omitted entirely when editing and left blank — that absence
    // is what tells the API to leave the stored hash untouched.
    if (!isEdit || password) {
      payload.password = password;
    }

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({ id: user.id, userData: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Something went wrong');
    }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900 dark:text-slate-100">
            {isEdit ? 'Edit User' : 'Create User'}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X size={18} />
          </button>
        </div>

        {formError && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Username
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="Enter username"
              className={inputClass(errors.username)}
            />
            {errors.username && <p className="mt-1 text-xs text-red-500">{errors.username}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={!!errors.email}
              className={inputClass(errors.email)}
            />
            {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              {isEdit ? 'Password (leave blank to keep current)' : 'Password'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEdit ? 'Leave blank to keep current password' : 'Enter password'}
                className={`w-full rounded-md border py-2 pl-3 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                  errors.password ? 'border-red-400 dark:border-red-500' : 'border-gray-300 dark:border-slate-600'
                } bg-white text-gray-900 dark:bg-slate-800 dark:text-white`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
          </div>

          {showConfirmPassword && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                Confirm Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={`w-full rounded-md border py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                  errors.confirmPassword ? 'border-red-400 dark:border-red-500' : 'border-gray-300 dark:border-slate-600'
                } bg-white text-gray-900 dark:bg-slate-800 dark:text-white`}
              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-500">{errors.confirmPassword}</p>}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${ROLE_OPTIONS.find((o) => o.value === role)?.dot}`} />
              <span className="text-xs text-gray-400 dark:text-slate-500">Selected role color</span>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={receiveEmailAlerts}
              onChange={(e) => setReceiveEmailAlerts(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 accent-blue-600 dark:border-slate-600"
            />
            Receive Email Alerts
          </label>

          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 accent-blue-600 dark:border-slate-600"
            />
            Active
          </label>

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {mutation.isPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : isEdit ? (
                <Check size={15} />
              ) : (
                <UserPlus size={15} />
              )}
              {isEdit ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
