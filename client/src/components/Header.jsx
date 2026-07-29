import { Moon, RefreshCw, Sun } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAutoRefresh } from '../hooks/useAutoRefresh.js';
import { formatDateTime } from '../utils/dateFormat.js';

export default function Header({ title, dataUpdatedAt, isFetching, onRefresh, disableRefresh = false }) {
  const { settings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const countdown = useAutoRefresh(dataUpdatedAt, settings.refreshInterval);

  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white/80 px-6 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div>
        <h1 className="text-lg font-bold text-gray-900 dark:text-slate-100">{title}</h1>
        <p className="text-xs text-gray-500 dark:text-slate-500">
          {settings.proxyUrl} → https://{settings.mirthHost}:{settings.mirthPort}/api
        </p>
      </div>

      <div className="flex items-center gap-4">
        <div className="text-right text-xs text-gray-500 dark:text-slate-500">
          <p>Last refreshed: {dataUpdatedAt ? formatDateTime(new Date(dataUpdatedAt)) : '—'}</p>
          {countdown !== null && <p>Next refresh in {countdown}s</p>}
        </div>
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="rounded-md border border-gray-200 bg-white p-2 text-gray-500 transition hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        {disableRefresh ? (
          <span className="flex items-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-500">
            <RefreshCw size={14} />
            Not connected
          </span>
        ) : (
          <button
            onClick={onRefresh}
            disabled={isFetching}
            className="flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </button>
        )}
      </div>
    </header>
  );
}
