import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Server,
  Settings as SettingsIcon,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useServer } from '../context/ServerContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, page: 'dashboard' },
  { to: '/channels', label: 'Channels', icon: Activity, page: 'channels' },
  { to: '/messages', label: 'Messages', icon: MessageSquare, page: 'messages' },
  { to: '/server', label: 'Server Status', icon: Server, page: 'server' },
  { to: '/alerts', label: 'Alerts', icon: Bell, page: 'alerts' },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, page: 'settings' },
  { to: '/users', label: 'User Management', icon: Users, page: 'users' },
];

const COLLAPSE_KEY = 'mirthops_sidebar_collapsed';

export default function Sidebar({ connected }) {
  const { username, logout } = useAuth();
  const { selectedServer, isConnected } = useServer();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === 'true');

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_KEY, String(next));
      return next;
    });
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-gray-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-950 ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className={`flex items-center gap-2 border-b border-gray-200 px-5 py-5 dark:border-slate-800 ${collapsed ? 'justify-center px-0' : ''}`}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
          M
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight text-gray-900 dark:text-slate-100">MirthOps</p>
            <p className="text-[11px] leading-tight text-gray-500 dark:text-slate-500">Interop Dashboard</p>
            {selectedServer && (
              <div className="mt-2 flex items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-gray-700 dark:text-slate-300">
                    {selectedServer.name}
                  </p>
                  <p className="truncate font-mono text-[10px] text-gray-400 dark:text-slate-500">
                    {selectedServer.host}:{selectedServer.port}
                  </p>
                  {isConnected ? (
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Live
                    </span>
                  ) : (
                    <span className="mt-0.5 inline-block text-[10px] font-medium text-gray-400 dark:text-slate-500">
                      Empty
                    </span>
                  )}
                </div>
                <button
                  onClick={() => navigate('/select-server')}
                  title="Switch server"
                  aria-label="Switch server"
                  className="shrink-0 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-slate-500 dark:hover:bg-slate-900 dark:hover:text-slate-200"
                >
                  <ArrowLeftRight size={13} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
                collapsed ? 'justify-center px-0' : ''
              } ${
                isActive
                  ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400'
                  : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200'
              }`
            }
          >
            <Icon size={16} />
            {!collapsed && label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-gray-200 px-3 py-3 dark:border-slate-800">
        {!collapsed && username && (
          <p className="truncate px-1 pb-2 text-xs text-gray-500 dark:text-slate-500">
            Signed in as <span className="font-medium text-gray-700 dark:text-slate-300">{username}</span>
          </p>
        )}
        <button
          onClick={handleLogout}
          title={collapsed ? 'Log out' : undefined}
          className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-gray-500 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/10 dark:hover:text-red-400 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut size={16} />
          {!collapsed && 'Log out'}
        </button>
      </div>

      <div className={`flex items-center border-t border-gray-200 px-4 py-3 dark:border-slate-800 ${collapsed ? 'justify-center px-0' : 'justify-between'}`}>
        {!collapsed && (
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-red-500'}`} />
            {connected ? 'Connected to Mirth' : 'Disconnected'}
          </div>
        )}
        <button
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-slate-500 dark:hover:bg-slate-900 dark:hover:text-slate-200"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>
    </aside>
  );
}
