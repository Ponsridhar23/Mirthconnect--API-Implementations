import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Search } from 'lucide-react';
import { useChannels } from '../hooks/useChannels.js';
import { useRole } from '../hooks/useRole.js';

const RECENT_KEY = 'mirthops_recent_channels';
const MAX_RECENT = 5;

export function recordRecentChannel(channel) {
  try {
    const existing = JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
    const next = [
      { id: channel.id, name: channel.name },
      ...existing.filter((c) => c.id !== channel.id),
    ].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* localStorage unavailable — skip */
  }
}

function getRecentChannels() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
  } catch {
    return [];
  }
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { data: channels } = useChannels();
  const { canViewChannelDetail } = useRole();
  const canOpenDetail = canViewChannelDetail();
  const navigate = useNavigate();

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setQuery('');
      }
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const results = useMemo(() => {
    if (!channels) return [];
    if (!query.trim()) return [];
    const q = query.trim().toLowerCase();
    return channels.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 8);
  }, [channels, query]);

  const recent = useMemo(() => getRecentChannels(), [open]);

  function go(channel) {
    if (!canOpenDetail) return;
    recordRecentChannel(channel);
    setOpen(false);
    navigate(`/channel/${channel.id}`);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-start justify-center bg-black/50 pt-24"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-3 dark:border-slate-700">
          <Search size={16} className="text-gray-400 dark:text-slate-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels by name..."
            className="w-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
          />
          <kbd className="rounded border border-gray-300 px-1.5 py-0.5 text-[10px] text-gray-400 dark:border-slate-600 dark:text-slate-500">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {!query.trim() && recent.length > 0 && (
            <div className="px-2">
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-slate-500">
                Recently Viewed
              </p>
              {recent.map((c) => (
                <button
                  key={c.id}
                  onClick={() => go(c)}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Clock size={14} className="text-gray-400 dark:text-slate-500" />
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {query.trim() && (
            <div className="px-2">
              {results.length === 0 && (
                <p className="px-3 py-4 text-center text-sm text-gray-400 dark:text-slate-500">No channels found.</p>
              )}
              {results.map((c) => (
                <button
                  key={c.id}
                  onClick={() => go(c)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <span>{c.name}</span>
                  <span className="text-xs text-gray-400 dark:text-slate-500">{c.state}</span>
                </button>
              ))}
            </div>
          )}

          {!query.trim() && recent.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-gray-400 dark:text-slate-500">
              Type to search channels by name.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
