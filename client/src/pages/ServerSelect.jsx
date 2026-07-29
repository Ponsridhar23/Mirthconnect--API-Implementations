import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, LayoutDashboard, LogOut, PlugZap } from 'lucide-react';
import { SERVERS } from '../config/servers.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useServer } from '../context/ServerContext.jsx';

// Distinct from the ROLE_BADGE_STYLES used on the Users/AccessDenied pages —
// these are exact rgba values specified for this dark left panel specifically.
const ROLE_BADGE_STYLES = {
  SUPER_ADMIN: { background: 'rgba(99,102,241,.3)', color: '#a5b4fc' },
  DEVELOPER: { background: 'rgba(37,99,235,.3)', color: '#93c5fd' },
  ADMINISTRATOR: { background: 'rgba(180,83,9,.3)', color: '#fcd34d' },
  READONLY: { background: 'rgba(100,116,139,.25)', color: '#94a3b8' },
};

function ServerListItem({ server, index, active, onHighlight }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onHighlight(server.id)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onHighlight(server.id)}
      className={`mb-[2px] flex shrink-0 cursor-pointer items-center gap-[8px] rounded-[8px] p-[8px] transition-colors duration-[120ms] ${
        active
          ? 'border-[0.5px] border-[rgba(99,102,241,.25)] bg-[rgba(99,102,241,.15)]'
          : 'border-[0.5px] border-transparent hover:bg-[rgba(255,255,255,.05)]'
      }`}
    >
      <div
        className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[10px] font-medium"
        style={
          server.connected
            ? { background: 'rgba(99,102,241,.35)', color: '#a5b4fc' }
            : { background: 'rgba(255,255,255,.07)', color: 'rgba(255,255,255,.3)' }
        }
      >
        {index + 1}
      </div>
      <span
        className={`flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] ${
          active ? 'font-medium text-[#e2e8f0]' : ''
        }`}
        style={active ? undefined : { color: 'rgba(255,255,255,.45)' }}
      >
        {server.name}
      </span>
      <span
        className="h-[6px] w-[6px] shrink-0 rounded-full"
        style={{ background: server.connected ? '#22c55e' : 'rgba(255,255,255,.12)' }}
      />
    </div>
  );
}

export default function ServerSelect() {
  const { username, role, logout } = useAuth();
  const { selectServer, clearServer } = useServer();
  const navigate = useNavigate();

  const [highlightedId, setHighlightedId] = useState(SERVERS[0]?.id ?? null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 20);
    return () => clearTimeout(t);
  }, [highlightedId]);

  function handleHighlight(serverId) {
    if (serverId === highlightedId) return;
    setVisible(false);
    setHighlightedId(serverId);
  }

  function handleOpen() {
    if (!highlightedServer) return;
    selectServer(highlightedServer.id);
    navigate('/dashboard');
  }

  function handleSignOut() {
    clearServer();
    logout();
    navigate('/login', { replace: true });
  }

  const highlightedServer = SERVERS.find((s) => s.id === highlightedId) || SERVERS[0];
  const roleBadge = ROLE_BADGE_STYLES[role] || ROLE_BADGE_STYLES.READONLY;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden sm:flex-row">
      <style>{`
        @keyframes serverSelectPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>

      {/* LEFT PANEL — always dark, regardless of theme */}
      <aside className="flex w-full shrink-0 flex-col bg-[#0d1117] sm:h-full sm:w-[220px]">
        {/* Section 1 — logo */}
        <div className="border-b-[0.5px] border-[rgba(255,255,255,.07)] px-4 pb-[14px] pt-[18px]">
          <p className="text-[16px] font-medium text-white">MirthOps</p>
          <p className="mt-1 text-[10px]" style={{ color: 'rgba(255,255,255,.3)' }}>
            Select a server to continue
          </p>
        </div>

        {/* Section 2 — server list */}
        <div className="flex flex-row gap-[2px] overflow-x-auto p-[8px] sm:flex-1 sm:flex-col sm:gap-0 sm:overflow-x-visible sm:overflow-y-auto">
          {SERVERS.map((server, index) => (
            <ServerListItem
              key={server.id}
              server={server}
              index={index}
              active={server.id === highlightedId}
              onHighlight={handleHighlight}
            />
          ))}
        </div>

        {/* Section 3 — user strip */}
        <div className="border-t-[0.5px] border-[rgba(255,255,255,.07)] px-[14px] py-[14px]">
          <div className="mb-[10px] flex items-center gap-[8px]">
            <div
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[14px] font-medium"
              style={{ background: 'rgba(99,102,241,.3)', color: '#a5b4fc' }}
            >
              {username ? username.charAt(0).toUpperCase() : '?'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="overflow-hidden text-ellipsis whitespace-nowrap text-[12px] font-medium text-[#e2e8f0]">
                {username}
              </p>
              {role && (
                <span
                  className="mt-[2px] inline-block rounded-full px-[7px] py-[2px] text-[9px]"
                  style={{ background: roleBadge.background, color: roleBadge.color }}
                >
                  {role}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="group flex w-full items-center justify-center gap-[6px] rounded-[8px] border-[0.5px] p-[8px] text-[11px] transition-all duration-150"
            style={{
              background: 'rgba(255,255,255,.05)',
              borderColor: 'rgba(255,255,255,.1)',
              color: 'rgba(255,255,255,.45)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239,68,68,.12)';
              e.currentTarget.style.borderColor = 'rgba(239,68,68,.25)';
              e.currentTarget.style.color = '#fca5a5';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,.05)';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,.1)';
              e.currentTarget.style.color = 'rgba(255,255,255,.45)';
            }}
          >
            <LogOut size={13} />
            Sign out
          </button>
        </div>
      </aside>

      {/* RIGHT PANEL — theme-adaptive via Tailwind dark: classes */}
      <section className="flex flex-1 flex-col overflow-y-auto bg-white dark:bg-slate-900">
        <div
          className={`flex flex-1 flex-col transition-opacity duration-150 ${visible ? 'opacity-100' : 'opacity-0'}`}
        >
          {/* Section 1 — header */}
          <div className="px-[22px] pt-[22px]">
            <h1 className="text-[18px] font-medium text-gray-900 dark:text-white">{highlightedServer?.name}</h1>
            <p className="mt-[3px] text-[12px] text-gray-500 dark:text-slate-400">
              {highlightedServer?.connected
                ? 'Select your active server and click Open Dashboard to begin monitoring'
                : 'This server is not integrated yet'}
            </p>
          </div>

          {/* Section 2 — detail card */}
          <div className="mx-[22px] mt-[16px] rounded-[12px] border-[0.5px] border-gray-200 bg-white p-[18px] dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-[14px] text-[10px] font-medium uppercase tracking-[.06em] text-gray-500 dark:text-slate-400">
              Server information
            </p>

            <div className="flex items-center justify-between border-b-[0.5px] border-gray-200 py-[8px] text-[12px] dark:border-slate-800">
              <span className="text-gray-500 dark:text-slate-400">Server name</span>
              <span className="text-gray-900 dark:text-white">{highlightedServer?.name}</span>
            </div>
            <div className="flex items-center justify-between border-b-[0.5px] border-gray-200 py-[8px] text-[12px] dark:border-slate-800">
              <span className="text-gray-500 dark:text-slate-400">Host</span>
              <span className="font-mono text-gray-900 dark:text-white">{highlightedServer?.host}</span>
            </div>
            <div className="flex items-center justify-between border-b-[0.5px] border-gray-200 py-[8px] text-[12px] dark:border-slate-800">
              <span className="text-gray-500 dark:text-slate-400">Port</span>
              <span className="font-mono text-gray-900 dark:text-white">{highlightedServer?.port}</span>
            </div>
            <div className="flex items-center justify-between border-b-[0.5px] border-gray-200 py-[8px] text-[12px] dark:border-slate-800">
              <span className="text-gray-500 dark:text-slate-400">API endpoint</span>
              <span className="font-mono text-[10px] text-gray-500 dark:text-slate-400">
                https://{highlightedServer?.host}:{highlightedServer?.port}/api
              </span>
            </div>
            <div className="flex items-center justify-between py-[8px] text-[12px]">
              <span className="text-gray-500 dark:text-slate-400">Connection status</span>
              {highlightedServer?.connected ? (
                <span className="flex items-center gap-[5px] font-medium text-green-800 dark:text-emerald-400">
                  <span
                    className="h-[7px] w-[7px] rounded-full"
                    style={{ background: '#22c55e', animation: 'serverSelectPulse 1.5s ease-in-out infinite' }}
                  />
                  Connected — live data
                </span>
              ) : (
                <span className="flex items-center gap-[5px] text-gray-400 dark:text-slate-500">
                  <span className="h-[7px] w-[7px] rounded-full" style={{ background: 'rgba(100,116,139,.4)' }} />
                  Not connected
                </span>
              )}
            </div>
          </div>

          {/* Section 3 — notice box, only when not connected */}
          {!highlightedServer?.connected && (
            <div className="mx-[22px] mt-[12px] flex items-start gap-[8px] rounded-[10px] border-[0.5px] border-gray-200 bg-gray-50 px-[14px] py-[12px] dark:border-slate-800 dark:bg-slate-800/60">
              <Info size={16} className="mt-[1px] shrink-0 text-blue-600 dark:text-blue-400" />
              <p className="text-[11px] leading-[1.6] text-gray-500 dark:text-slate-400">
                This server portal is not integrated yet. Clicking Open Portal will show the complete dashboard and
                channel pages with empty states — no data will be loaded. Once the server API is connected, live
                data will appear automatically.
              </p>
            </div>
          )}

          {/* Section 4 — action button */}
          <div className="mt-auto px-[22px] pb-[22px] pt-[14px]">
            {highlightedServer?.connected ? (
              <button
                type="button"
                onClick={handleOpen}
                className="flex w-full items-center justify-center gap-[8px] rounded-[10px] border-none bg-blue-600 p-[12px] text-[13px] font-medium text-white transition-colors duration-150 hover:bg-blue-700"
              >
                <PlugZap size={16} />
                Open Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpen}
                className="flex w-full items-center justify-center gap-[8px] rounded-[10px] border-[0.5px] border-gray-200 bg-gray-50 p-[12px] text-[13px] font-medium text-gray-500 transition-colors duration-150 hover:bg-white hover:border-gray-300 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:border-slate-700"
              >
                <LayoutDashboard size={16} />
                Open Portal (empty)
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
