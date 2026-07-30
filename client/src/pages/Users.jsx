import { useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Pencil,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users as UsersIcon,
  UserX,
} from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import LoadingSkeleton from '../components/LoadingSkeleton.jsx';
import UserModal from '../components/UserModal.jsx';
import { useDeleteUser, useToggleUserActive, useUsers } from '../hooks/useUsers.js';

const ROLE_STYLES = {
  SUPER_ADMIN: {
    badge: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 ring-purple-500/30',
    avatar: 'bg-purple-600',
  },
  DEVELOPER: {
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 ring-blue-500/30',
    avatar: 'bg-blue-600',
  },
  ADMINISTRATOR: {
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/30',
    avatar: 'bg-amber-600',
  },
  READONLY: {
    badge: 'bg-gray-500/15 text-gray-700 dark:text-gray-300 ring-gray-500/30',
    avatar: 'bg-gray-500',
  },
};

function roleStyle(role) {
  return ROLE_STYLES[role] || ROLE_STYLES.READONLY;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatCreatedDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const TONE_CLASSES = {
  blue: 'hover:bg-blue-500/20 hover:text-blue-600 dark:hover:text-blue-400',
  amber: 'hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-400',
  red: 'hover:bg-red-500/20 hover:text-red-600 dark:hover:text-red-400',
};

function RowIconButton({ icon: Icon, label, tone, onClick, disabled, loading }) {
  return (
    <div className="group relative inline-flex">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        aria-label={label}
        className={`rounded-md p-1.5 text-gray-400 transition disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-400 ${TONE_CLASSES[tone]}`}
      >
        {loading ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />}
      </button>
      <span className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs text-white opacity-0 shadow-lg transition group-hover:opacity-100 dark:bg-slate-800 dark:text-slate-100">
        {label}
      </span>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone }) {
  const toneClass = {
    slate: 'text-gray-600 bg-gray-100 dark:text-slate-300 dark:bg-slate-800/60',
    emerald: 'text-emerald-600 bg-emerald-500/10 dark:text-emerald-400',
    red: 'text-red-600 bg-red-500/10 dark:text-red-400',
    blue: 'text-blue-600 bg-blue-500/10 dark:text-blue-400',
  }[tone];

  return (
    <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-slate-100">{value}</p>
      </div>
      <div className={`rounded-lg p-2.5 ${toneClass}`}>
        <Icon size={20} />
      </div>
    </div>
  );
}

export default function Users() {
  const { data: users, isLoading, isFetching, isError, error, dataUpdatedAt, refetch } = useUsers();
  const deleteMutation = useDeleteUser();
  const toggleMutation = useToggleUserActive();

  const [modalState, setModalState] = useState(null); // { mode: 'create' } | { mode: 'edit', user }
  const [deletingUser, setDeletingUser] = useState(null);

  const list = users || [];
  const totalUsers = list.length;
  const activeCount = list.filter((u) => u.active).length;
  const inactiveCount = totalUsers - activeCount;
  const roleCount = new Set(list.map((u) => u.role)).size;

  function confirmDelete() {
    if (!deletingUser) return;
    deleteMutation.mutate(deletingUser.id);
    setDeletingUser(null);
  }

  return (
    <>
      <Header title="Users" dataUpdatedAt={dataUpdatedAt} isFetching={isFetching} onRefresh={refetch} />
      <Breadcrumb items={['Home', 'Users']} />

      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">User Management</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
              Manage application users and their access roles
            </p>
          </div>
          <button
            onClick={() => setModalState({ mode: 'create' })}
            className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
          >
            <UserPlus size={16} />
            Add User
          </button>
        </div>

        {isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50 px-6 py-12 text-center dark:border-red-500/30 dark:bg-red-500/10">
            <AlertCircle size={32} className="text-red-500 dark:text-red-400" />
            <p className="text-sm font-medium text-red-700 dark:text-red-300">
              {error?.response?.data?.message || error?.message || 'Failed to load users'}
            </p>
            <button
              onClick={() => refetch()}
              className="flex items-center gap-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:bg-transparent dark:text-red-300 dark:hover:bg-red-500/10"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Total Users" value={totalUsers} icon={UsersIcon} tone="slate" />
              <StatCard label="Active" value={activeCount} icon={UserCheck} tone="emerald" />
              <StatCard label="Inactive" value={inactiveCount} icon={UserX} tone="red" />
              <StatCard label="Roles" value={roleCount} icon={Shield} tone="blue" />
            </div>

            {totalUsers === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
                <UsersIcon size={48} className="text-gray-300 dark:text-slate-700" />
                <p className="text-sm font-medium text-gray-700 dark:text-slate-200">No users found</p>
                <p className="text-xs text-gray-400 dark:text-slate-500">Create your first user to get started</p>
                <button
                  onClick={() => setModalState({ mode: 'create' })}
                  className="mt-2 flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                >
                  <UserPlus size={16} />
                  Add User
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-white dark:bg-slate-900">
                    <tr className="border-b border-gray-200 text-left dark:border-slate-800">
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Username
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Email Address
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Role
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Active
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Receive Email Alerts
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Created
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((user, idx) => {
                      const created = formatCreatedDate(user.createdAt);
                      const isProtected = user.role === 'SUPER_ADMIN' && user.id === '1';
                      const isDeleting = deleteMutation.isPending && deleteMutation.variables === user.id;
                      const isToggling = toggleMutation.isPending && toggleMutation.variables?.id === user.id;

                      return (
                        <tr
                          key={user.id}
                          className={`border-b border-gray-100 transition hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40 ${
                            idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-gray-50/50 dark:bg-slate-900/60'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${roleStyle(user.role).avatar}`}
                              >
                                {(user.username || '?').charAt(0).toUpperCase()}
                              </div>
                              <span className="font-medium text-gray-900 dark:text-slate-100">{user.username}</span>
                            </div>
                          </td>
                          <td className="break-all px-4 py-3 text-gray-500 dark:text-slate-400">{user.email}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${roleStyle(user.role).badge}`}
                            >
                              {user.role}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {user.active ? (
                              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400">
                                <span className="h-2 w-2 rounded-full bg-red-500" />
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {user.receiveEmailAlerts ? (
                              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                Enabled
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-slate-400">
                                <span className="h-2 w-2 rounded-full bg-gray-400" />
                                Disabled
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-500 dark:text-slate-400">
                            {created || <span className="text-gray-400 dark:text-slate-500">—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-0.5">
                              <RowIconButton
                                icon={Pencil}
                                label="Edit"
                                tone="blue"
                                onClick={() => setModalState({ mode: 'edit', user })}
                              />
                              <RowIconButton
                                icon={user.active ? UserX : UserCheck}
                                label={user.active ? 'Deactivate' : 'Activate'}
                                tone="amber"
                                loading={isToggling}
                                onClick={() => toggleMutation.mutate({ id: user.id, active: !user.active })}
                              />
                              <RowIconButton
                                icon={Trash2}
                                label={isProtected ? 'Cannot delete the default Super Admin account' : 'Delete'}
                                tone="red"
                                disabled={isProtected}
                                loading={isDeleting}
                                onClick={() => setDeletingUser(user)}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <UserModal
        key={modalState ? `${modalState.mode}-${modalState.user?.id ?? 'new'}` : 'closed'}
        isOpen={!!modalState}
        mode={modalState?.mode}
        user={modalState?.mode === 'edit' ? modalState.user : null}
        onClose={() => setModalState(null)}
        onSuccess={() => setModalState(null)}
      />

      <ConfirmModal
        open={!!deletingUser}
        title={`Delete ${deletingUser?.username}?`}
        message={`Are you sure you want to delete ${deletingUser?.username}? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingUser(null)}
      />
    </>
  );
}
