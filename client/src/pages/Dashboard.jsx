import { Fragment, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Inbox,
  MessageSquare,
  Pause,
  Play,
  RotateCw,
  Search,
  Square,
  X,
} from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
// import ErrorBanner from '../components/ErrorBanner.jsx';
import ServerEmptyState from '../components/ServerEmptyState.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import LoadingSkeleton from '../components/LoadingSkeleton.jsx';
import { useChannels } from '../hooks/useChannels.js';
import { useChannelActions } from '../hooks/useChannelActions.js';
import { downloadChannelsCsv } from '../utils/csvExport.js';
import { useRole } from '../hooks/useRole.js';
import { useServer } from '../context/ServerContext.jsx';
import { fetchMessages } from '../api/mirthApi.js';
import { formatDateTime, timeAgo } from '../utils/dateFormat.js';

const STATUS_OPTIONS = ['All', 'Started', 'Stopped', 'Paused'];

// Written by the Settings page, read here. Keep the two in sync.
const ITEMS_PER_PAGE_KEY = 'mirthops_items_per_page';

const MSG_FILTERS = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'SENT', label: 'Sent' },
  { value: 'ERROR', label: 'Error' },
  { value: 'FILTERED', label: 'Filtered' },
  { value: 'QUEUED', label: 'Queued' },
];

const MSG_STATUS_STYLES = {
  SENT: { background: '#dcfce7', color: '#166534' },
  ERROR: { background: '#fee2e2', color: '#991b1b' },
  FILTERED: { background: '#fef3c7', color: '#92400e' },
  QUEUED: { background: '#eff6ff', color: '#1e40af' },
};

const STATE_PILL_STYLES = {
  STARTED: { background: 'rgba(16,185,129,0.15)', color: '#047857' },
  STOPPED: { background: 'rgba(239,68,68,0.15)', color: '#b91c1c' },
  PAUSED: { background: 'rgba(245,158,11,0.15)', color: '#b45309' },
  DEPLOYING: { background: 'rgba(59,130,246,0.15)', color: '#1d4ed8' },
  UNDEPLOYED: { background: 'rgba(100,116,139,0.15)', color: '#475569' },
};

const NUMERIC_COLUMNS = [
  { key: 'received', label: 'Received' },
  { key: 'filtered', label: 'Filtered' },
  { key: 'queued', label: 'Queued' },
  { key: 'sent', label: 'Sent' },
  { key: 'errored', label: 'Errored' },
];

// The channel table is a CSS grid rather than a <table> so the header row and
// every data row share ONE grid-template-columns value (.mo-grid) and can never
// drift out of alignment — change a width once and the whole table follows.
//
// The tracks are fractional, so the eight columns always consume exactly 100%
// of the container: no dead space on the right, no horizontal scrollbar. Every
// cell carries min-width:0 so long content ellipsises instead of forcing a
// track wider than its share.
//
// Design tokens live here because this page owns them; the rest of the app
// styles with Tailwind utilities. `.dark` follows `:root` at equal specificity,
// so it wins when ThemeContext puts .dark on <html>.
const DASHBOARD_CSS = `
:root {
  --text-primary: #0f172a;
  --text-secondary: #64748b;
  --text-muted: #94a3b8;
  --text-accent: #2563eb;
  --text-danger: #dc2626;
  --border: #e2e8f0;
  --border-accent: #bfdbfe;
  --surface-0: #ffffff;
  --surface-1: #f8fafc;
  --bg-accent: #eff6ff;
  --surface-2: #f1f5f9;
  --border-strong: #cbd5e1;
  --surface-3: #1e293b;
  --text-on-surface-3: #f8fafc;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.dark {
  --text-primary: #f1f5f9;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --text-accent: #60a5fa;
  --text-danger: #f87171;
  --border: #1e293b;
  --border-accent: #1e40af;
  --surface-0: #0f172a;
  --surface-1: #172033;
  --bg-accent: #172554;
  --surface-2: #1e293b;
  --border-strong: #334155;
  --surface-3: #0b1220;
  --text-on-surface-3: #f1f5f9;
}

/* ---------- channel table ---------- */
.mo-table {
  width: 100%;
  /* Deliberately NOT clipped. Any overflow value other than visible makes this
     element clip its descendants, which swallowed the action tooltips as they
     rose above the first row. The grid tracks sum to less than 100% at every
     supported width, so there is nothing to clip anyway. */
  overflow: visible;
  border: 0.5px solid var(--border);
  border-radius: 10px;
  background: var(--surface-0);
}
.mo-grid {
  display: grid;
  /* Channel is FIXED at 200px so it can never stretch and open a canyon before
     Status. Every other track is elastic and shares the leftover width evenly,
     so the row spans the full card with no pool of empty space at either end —
     the slack is absorbed as a few extra pixels per column rather than 100+
     pixels in one place. Actions is right-aligned, so the icons finish flush
     against the card's right padding edge. */
  grid-template-columns:
    200px                  /* Channel       */
    minmax(80px, 0.85fr)   /* Status        */
    minmax(118px, 1.15fr)  /* Last deployed */
    minmax(72px, 1fr)      /* Received      */
    minmax(72px, 1fr)      /* Filtered      */
    minmax(72px, 1fr)      /* Queued        */
    minmax(72px, 1fr)      /* Sent          */
    minmax(72px, 1fr)      /* Errored       */
    minmax(96px, 1.1fr);   /* Actions       */
  /* Column separation comes from cell padding alone, never from grid gap. */
  gap: 0;
  align-items: stretch;
}
.mo-head {
  position: sticky;
  top: 0;
  z-index: 2;
  border-bottom: 1.5px solid var(--border);
  background: var(--surface-0);
  border-radius: 10px 10px 0 0;
}
.mo-h {
  font-size: 10px;
  font-weight: 500;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 7px 8px;
  display: flex;
  align-items: center;
  min-width: 0;
  background: none;
  border: none;
  font-family: inherit;
}
.mo-h-num { justify-content: flex-end; }
.mo-h-sort { cursor: pointer; }
.mo-h-sort:hover { color: var(--text-primary); }
.mo-h-active { color: var(--text-primary); }

.mo-row {
  border-bottom: 0.5px solid var(--border);
  transition: background 0.1s ease;
}
.mo-row-odd { background: transparent; }
.mo-row-even { background: var(--surface-1); }
.mo-row-odd:hover { background: var(--surface-1); }
.mo-row-even:hover { background: var(--surface-0); }
.mo-row-open,
.mo-row-open:hover {
  background: var(--bg-accent);
  border-bottom-color: var(--border-accent);
}

.mo-c {
  font-size: 12px;
  padding: 7px 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: flex;
  align-items: center;
  min-width: 0;
}
.mo-c-num {
  justify-content: flex-end;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}
.mo-c-name {
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 3px;
}
.mo-c-status { justify-content: flex-start; }
/* Right-aligned so the date sits hard against the Received column instead of
   leaving slack between the two. The header carries mo-h-num to match. */
.mo-c-date {
  justify-content: flex-end;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}
.mo-c-date-empty { color: var(--text-muted); }
/* Flush right, so the icons end level with the card's right padding edge and
   leave no trailing whitespace after them.
   overflow must be visible here: .mo-c clips its contents so long text can
   ellipsise, and that clipping was cutting the action tooltips off at the cell
   boundary. This cell holds icons only, so it has nothing to ellipsise. */
.mo-c-actions {
  justify-content: flex-end;
  overflow: visible;
}

.mo-name {
  font-weight: 500;
  color: var(--text-primary);
  font-size: 12px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-decoration: none;
}
.mo-name:hover { text-decoration: underline; }

.mo-msglink {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  font-weight: 400;
  color: var(--text-accent);
  cursor: pointer;
  border: none;
  background: none;
  padding: 0;
  text-decoration: none;
  font-family: inherit;
}
.mo-msglink:hover { text-decoration: underline; }

.mo-pill {
  display: inline-block;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.02em;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
/* Four 13px icons at 3px padding plus three 3px gaps = 85px, inside the ~93px
   content box the Actions column now settles at. */
.mo-acts { display: flex; align-items: center; gap: 3px; }
.mo-act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px;
  border: none;
  background: none;
  border-radius: 4px;
  color: var(--text-muted);
  cursor: pointer;
  transition: background 0.1s ease, color 0.1s ease;
}
.mo-act:hover:not(:disabled) { color: var(--text-primary); background: var(--bg-accent); }
.mo-act:disabled { opacity: 0.3; cursor: not-allowed; }

/* ---------- pagination bar ---------- */
.mo-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0;
  margin-top: 12px;
}
.mo-pager-info,
.mo-pager-size {
  font-size: 12px;
  color: var(--text-secondary);
}
.mo-pager-nav { display: flex; align-items: center; gap: 4px; }
.mo-pg {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 400;
  border: 0.5px solid var(--border);
  background: var(--surface-2);
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  font-family: inherit;
}
.mo-pg:hover:not(:disabled):not(.mo-pg-active) {
  background: var(--surface-1);
  border-color: var(--border-strong);
}
.mo-pg:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  pointer-events: none;
}
.mo-pg-active {
  background: #2563eb;
  color: #ffffff;
  border-color: #2563eb;
  font-weight: 500;
}
.mo-pg-gap {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-muted);
}

/* ---------- action button tooltips (pure CSS, :hover only) ---------- */
.tooltip-wrap {
  position: relative;
  display: inline-flex;
}
/* Lifts the hovered wrapper above the sticky header (z-index 2) so the label
   is never painted underneath it. */
.tooltip-wrap:hover { z-index: 60; }
.tooltip-label {
  position: absolute;
  /* Below the icon, not above. Above would put it under the sticky header on
     the first row and under the page's scroll-container edge near the top. */
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--surface-3, #1e293b);
  color: var(--text-on-surface-3, #f8fafc);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: 5px;
  border: 0.5px solid var(--border);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s ease;
  z-index: 50;
}
.tooltip-wrap:hover .tooltip-label { opacity: 1; }

.mo-empty {
  padding: 40px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

/* ---------- inline drop-down under the clicked row ---------- */
.mo-expand {
  background: var(--surface-1);
  border-bottom: 0.5px solid var(--border);
  padding: 10px 12px 12px;
  animation: mo-drop 0.14s ease-out;
}
@keyframes mo-drop {
  from { opacity: 0; transform: translateY(-3px); }
  to { opacity: 1; transform: none; }
}

.mp {
  border: 0.5px solid var(--border-accent);
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface-0);
  width: 100%;
}
.mp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  background: var(--bg-accent);
  border-bottom: 0.5px solid var(--border);
}
.mp-head-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
.mp-title {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-accent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mp-count {
  font-size: 10px;
  background: var(--border-accent);
  color: var(--text-accent);
  padding: 1px 8px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
}
.mp-head-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.mp-select {
  font-size: 11px;
  height: 26px;
  padding: 0 8px;
  border-radius: 5px;
  border: 0.5px solid var(--border);
  background: var(--surface-0);
  color: var(--text-primary);
  font-family: inherit;
  cursor: pointer;
}
.mp-close {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 5px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0.5px solid var(--border);
  background: var(--surface-0);
  color: var(--text-secondary);
  cursor: pointer;
  font-family: inherit;
}
.mp-close:hover { color: var(--text-primary); }

/* One shared grid for the panel's header row and every message row. */
.mp-grid {
  display: grid;
  grid-template-columns: 96px 88px minmax(0, 1fr) 104px;
  gap: 10px;
  align-items: center;
}
.mp-colhead {
  padding: 6px 12px;
  background: var(--surface-1);
  border-bottom: 0.5px solid var(--border);
}
.mp-colhead span {
  font-size: 10px;
  font-weight: 500;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
}
.mp-colhead .mp-right, .mp-row .mp-right { text-align: right; justify-self: end; }
.mp-row {
  padding: 6px 12px;
  border-bottom: 0.5px solid var(--border);
}
.mp-row:last-of-type { border-bottom: none; }
.mp-row-even { background: var(--surface-1); }
.mp-row-odd { background: transparent; }

.mp-id {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mp-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
  justify-self: start;
}
.mp-preview {
  font-size: 11px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.mp-preview-error { color: #dc2626; }
.mp-time {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mp-skeleton {
  height: 26px;
  background: var(--surface-1);
  border-radius: 4px;
  margin: 6px 12px;
  animation: mo-pulse 1.5s ease-in-out infinite;
}
@keyframes mo-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.mp-state {
  padding: 24px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}
.mp-error {
  padding: 24px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-danger);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.mp-retry {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 5px;
  border: 0.5px solid var(--border);
  background: var(--surface-0);
  color: var(--text-primary);
  cursor: pointer;
  font-family: inherit;
}
.mp-foot {
  padding: 7px 12px;
  text-align: right;
  border-top: 0.5px solid var(--border);
  background: var(--surface-0);
}
.mp-foot button {
  font-size: 11px;
  color: var(--text-accent);
  cursor: pointer;
  border: none;
  background: none;
  padding: 0;
  font-family: inherit;
}
.mp-foot button:hover { text-decoration: underline; }
`;

/** Collapse message content to a single line that fits the preview cell. */
function previewOf(message) {
  const raw = message.encodedContent || message.rawContent || '';
  const flat = String(raw).replace(/\s+/g, ' ').trim();
  return flat ? flat.slice(0, 220) : '—';
}

/**
 * The message drop-down. Rendered as a full-width sibling immediately after
 * the channel row it belongs to, so it reads as that row expanding rather
 * than as a detached panel.
 */
function MessageDropdown({
  channel,
  filter,
  onFilterChange,
  isLoading,
  isError,
  messages,
  onRetry,
  onClose,
  onViewAll,
}) {
  return (
    <div className="mo-expand">
      <div className="mp">
        <div className="mp-head">
          <div className="mp-head-left">
            <MessageSquare size={14} style={{ color: 'var(--text-accent)', flexShrink: 0 }} />
            <span className="mp-title">Messages — {channel.name}</span>
            {!isLoading && !isError && <span className="mp-count">{messages.length}</span>}
          </div>
          <div className="mp-head-right">
            <select className="mp-select" value={filter} onChange={(e) => onFilterChange(e.target.value)}>
              {MSG_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <button type="button" className="mp-close" onClick={onClose}>
              <X size={11} />
              Close
            </button>
          </div>
        </div>

        <div className="mp-grid mp-colhead">
          <span>Message ID</span>
          <span>Status</span>
          <span>Content preview</span>
          <span className="mp-right">Received</span>
        </div>

        {isLoading ? (
          <>
            <div className="mp-skeleton" />
            <div className="mp-skeleton" />
            <div className="mp-skeleton" />
          </>
        ) : isError ? (
          <div className="mp-error">
            Could not load messages
            <button type="button" className="mp-retry" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="mp-state">
            <Inbox size={20} style={{ color: 'var(--text-muted)', display: 'block', margin: '0 auto 6px' }} />
            No messages found
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={m.messageId ?? idx}
              className={`mp-grid mp-row ${idx % 2 === 0 ? 'mp-row-odd' : 'mp-row-even'}`}
            >
              <span className="mp-id">#{m.messageId}</span>
              <span className="mp-badge" style={MSG_STATUS_STYLES[m.status] || MSG_STATUS_STYLES.QUEUED}>
                {m.status}
              </span>
              <span
                className={`mp-preview ${m.status === 'ERROR' ? 'mp-preview-error' : ''}`}
                title={previewOf(m)}
              >
                {previewOf(m)}
              </span>
              <span className="mp-time mp-right">{timeAgo(m.receivedDate)}</span>
            </div>
          ))
        )}

        <div className="mp-foot">
          <button type="button" onClick={onViewAll}>
            View all messages for {channel.name} →
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { canControl } = useRole();
  const { selectedServer, isConnected } = useServer();
  const { data: channels, isLoading, isFetching, dataUpdatedAt, refetch } = useChannels();
  const actions = useChannelActions();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortConfig, setSortConfig] = useState({ key: 'name', direction: 'asc' });
  const [selected, setSelected] = useState(new Set());
  const [confirmState, setConfirmState] = useState(null); // { type: 'stop'|'redeploy', channel } | { type: 'bulk', action, channels }
  const [openMsgChannelId, setOpenMsgChannelId] = useState(null);
  const [msgFilter, setMsgFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  // Seeded from the same localStorage key the Settings page writes, so the
  // choice made there applies as soon as this page mounts.
  const [itemsPerPage] = useState(() => {
    const saved = localStorage.getItem(ITEMS_PER_PAGE_KEY);
    return saved ? parseInt(saved, 10) : 10;
  });

  const filtered = useMemo(() => {
    if (!channels) return [];
    let result = channels;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter((c) => c.name.toLowerCase().includes(q));
    }
    if (statusFilter !== 'All') {
      result = result.filter((c) => c.state === statusFilter.toUpperCase());
    }
    const { key, direction } = sortConfig;
    result = [...result].sort((a, b) => {
      let av = a[key];
      let bv = b[key];
      if (av instanceof Date || bv instanceof Date) {
        av = av ? av.getTime() : 0;
        bv = bv ? bv.getTime() : 0;
      }
      if (typeof av === 'string') return direction === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      return direction === 'asc' ? av - bv : bv - av;
    });
    return result;
  }, [channels, search, statusFilter, sortConfig]);

  const errorCount = channels ? channels.filter((c) => c.errored > 0).length : 0;

  // Paging is applied AFTER search/filter/sort. `filtered` stays the full
  // result set so Export CSV and select-all still cover every match, not just
  // the visible page.
  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  // Guards against landing on a page that no longer exists — auto-refresh can
  // shrink the list while the user sits on the last page.
  const safePage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const paginatedChannels = filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  let startPage = Math.max(1, safePage - 2);
  let endPage = Math.min(totalPages, startPage + 4);
  if (endPage - startPage < 4) startPage = Math.max(1, endPage - 4);
  const pageNumbers = [];
  for (let p = startPage; p <= endPage; p += 1) pageNumbers.push(p);

  const {
    data: msgsData,
    isLoading: msgsLoading,
    isError: msgsError,
    refetch: msgsRefetch,
  } = useQuery({
    queryKey: ['dashMsgs', openMsgChannelId, msgFilter],
    queryFn: () =>
      fetchMessages(openMsgChannelId, {
        limit: 10,
        status: msgFilter === 'ALL' ? undefined : msgFilter,
      }),
    enabled: !!openMsgChannelId,
    staleTime: 10000,
  });

  const messages = Array.isArray(msgsData) ? msgsData.slice(0, 10) : [];

  function toggleMessages(channelId) {
    if (openMsgChannelId === channelId) {
      setOpenMsgChannelId(null);
    } else {
      // Opening a different channel starts from an unfiltered view.
      setMsgFilter('ALL');
      setOpenMsgChannelId(channelId);
    }
  }

  function handleSort(key) {
    setSortConfig((prev) =>
      prev.key === key ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'desc' }
    );
  }

  function toggleSelect(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll(checked) {
    setSelected(checked ? new Set(filtered.map((c) => c.id)) : new Set());
  }

  const selectedChannels = channels ? channels.filter((c) => selected.has(c.id)) : [];

  function confirmAndRun() {
    if (!confirmState) return;
    if (confirmState.type === 'stop') actions.stopChannel(confirmState.channel);
    if (confirmState.type === 'redeploy') actions.redeployChannel(confirmState.channel);
    if (confirmState.type === 'bulk') actions.runBulk(confirmState.action, confirmState.channels);
    setConfirmState(null);
  }

  if (isLoading) {
    return (
      <>
        <Header title="Dashboard" dataUpdatedAt={dataUpdatedAt} isFetching={isFetching} onRefresh={refetch} />
        <div className="p-6">
          <LoadingSkeleton />
        </div>
      </>
    );
  }

  return (
    <>
      <style>{DASHBOARD_CSS}</style>
      <Header
        title="Dashboard"
        dataUpdatedAt={dataUpdatedAt}
        isFetching={isFetching}
        onRefresh={refetch}
        disableRefresh={!isConnected}
      />
      <Breadcrumb items={['Home', 'Dashboard']} />
      <div className="space-y-4 p-6">
        {!isConnected && selectedServer && (
          <p className="text-sm text-gray-500 dark:text-slate-400">{selectedServer.name} — no data available</p>
        )}
        {/* <ErrorBanner
          count={errorCount}
          onClick={() => {
            setStatusFilter('All');
            setSearch('');
            setSortConfig({ key: 'errored', direction: 'desc' });
          }}
        /> */}

        <SummaryCards channels={channels || []} />

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search channels by name..."
              className="w-full rounded-md border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:placeholder:text-slate-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <button
            onClick={() => downloadChannelsCsv(filtered)}
            className="flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>

        {selected.size > 0 && canControl() && (
          <div className="flex items-center gap-3 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2.5 dark:border-blue-500/30 dark:bg-blue-500/10">
            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">{selected.size} selected</span>
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => actions.runBulk('start', selectedChannels)}
                className="flex items-center gap-1.5 rounded-md bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                <Play size={13} /> Start All
              </button>
              <button
                onClick={() => setConfirmState({ type: 'bulk', action: 'stop', channels: selectedChannels })}
                className="flex items-center gap-1.5 rounded-md bg-red-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
              >
                <Square size={13} /> Stop All
              </button>
              <button
                onClick={() => setConfirmState({ type: 'bulk', action: 'redeploy', channels: selectedChannels })}
                className="flex items-center gap-1.5 rounded-md bg-blue-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
              >
                <RotateCw size={13} /> Redeploy All
              </button>
            </div>
          </div>
        )}

        {/* Wrapper keeps the pager out of the parent's space-y-4 rhythm so its
            own 12px margin-top applies. */}
        <div>
        <div className="mo-table">
          <div className="mo-grid mo-head">
            <button
              type="button"
              onClick={() => handleSort('name')}
              className={`mo-h mo-h-sort ${sortConfig.key === 'name' ? 'mo-h-active' : ''}`}
              title="Sort by channel name"
            >
              Channel
            </button>
            <div className="mo-h">Status</div>
            <button
              type="button"
              onClick={() => handleSort('deployedDate')}
              className={`mo-h mo-h-num mo-h-sort ${sortConfig.key === 'deployedDate' ? 'mo-h-active' : ''}`}
              title="Sort by last deployed"
            >
              Last Deployed
            </button>
            {NUMERIC_COLUMNS.map((col) => (
              <button
                key={col.key}
                type="button"
                onClick={() => handleSort(col.key)}
                className={`mo-h mo-h-num mo-h-sort ${sortConfig.key === col.key ? 'mo-h-active' : ''}`}
                title={`Sort by ${col.label.toLowerCase()}`}
              >
                {col.label}
              </button>
            ))}
            <div className="mo-h mo-h-num">Actions</div>
          </div>

          {!isConnected ? (
            <ServerEmptyState />
          ) : filtered.length === 0 ? (
            <div className="mo-empty">No channels match the current filters.</div>
          ) : (
            paginatedChannels.map((c, idx) => {
              const isOpen = openMsgChannelId === c.id;
              const rowClass = isOpen ? 'mo-row-open' : idx % 2 === 0 ? 'mo-row-odd' : 'mo-row-even';
              const isTransitioning = c.state === 'DEPLOYING';
              return (
                <Fragment key={c.id}>
                  <div className={`mo-grid mo-row ${rowClass}`}>
                    <div className="mo-c mo-c-name">
                      <Link to={`/channel/${c.id}`} className="mo-name" title={c.name}>
                        {c.name}
                      </Link>
                      <button
                        type="button"
                        className="mo-msglink"
                        onClick={() => toggleMessages(c.id)}
                        aria-expanded={isOpen}
                      >
                        {isOpen ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                        <MessageSquare size={10} />
                        {isOpen ? 'Hide messages' : 'View messages'}
                      </button>
                    </div>

                    <div className="mo-c mo-c-status">
                      <span className="mo-pill" style={STATE_PILL_STYLES[c.state] || STATE_PILL_STYLES.STOPPED}>
                        {c.state}
                      </span>
                    </div>

                    {/* deployedDate comes from /api/channels/statuses; Mirth
                        omits a status entry for undeployed channels, so it can
                        legitimately be null. */}
                    <div
                      className={`mo-c mo-c-date ${c.deployedDate ? '' : 'mo-c-date-empty'}`}
                      title={c.deployedDate ? `Deployed ${timeAgo(c.deployedDate)}` : 'Not deployed'}
                    >
                      {formatDateTime(c.deployedDate)}
                    </div>

                    <div className="mo-c mo-c-num">{c.received.toLocaleString()}</div>
                    <div className="mo-c mo-c-num">{c.filtered.toLocaleString()}</div>
                    <div
                      className="mo-c mo-c-num"
                      style={c.queued > 0 ? { color: '#d97706', fontWeight: 500 } : undefined}
                    >
                      {c.queued.toLocaleString()}
                    </div>
                    <div className="mo-c mo-c-num">{c.sent.toLocaleString()}</div>
                    <div
                      className="mo-c mo-c-num"
                      style={c.errored > 0 ? { color: '#dc2626', fontWeight: 500 } : undefined}
                    >
                      {c.errored.toLocaleString()}
                    </div>

                    <div className="mo-c mo-c-actions">
                      {canControl() && (
                        <div className="mo-acts">
                          {c.state === 'PAUSED' ? (
                            <div className="tooltip-wrap">
                              <button
                                type="button"
                                className="mo-act"
                                aria-label="Resume"
                                disabled={isTransitioning}
                                onClick={() => actions.resumeChannel(c)}
                              >
                                <Play size={13} />
                              </button>
                              <span className="tooltip-label">Resume</span>
                            </div>
                          ) : (
                            <div className="tooltip-wrap">
                              <button
                                type="button"
                                className="mo-act"
                                aria-label="Start"
                                disabled={isTransitioning || c.state === 'STARTED'}
                                onClick={() => actions.startChannel(c)}
                              >
                                <Play size={13} />
                              </button>
                              <span className="tooltip-label">Start</span>
                            </div>
                          )}
                          <div className="tooltip-wrap">
                            <button
                              type="button"
                              className="mo-act"
                              aria-label="Pause"
                              disabled={isTransitioning || c.state !== 'STARTED'}
                              onClick={() => actions.pauseChannel(c)}
                            >
                              <Pause size={13} />
                            </button>
                            <span className="tooltip-label">Pause</span>
                          </div>
                          <div className="tooltip-wrap">
                            <button
                              type="button"
                              className="mo-act"
                              aria-label="Stop"
                              disabled={isTransitioning || c.state === 'STOPPED'}
                              onClick={() => setConfirmState({ type: 'stop', channel: c })}
                            >
                              <Square size={13} />
                            </button>
                            <span className="tooltip-label">Stop</span>
                          </div>
                          <div className="tooltip-wrap">
                            <button
                              type="button"
                              className="mo-act"
                              aria-label="Redeploy"
                              disabled={isTransitioning}
                              onClick={() => setConfirmState({ type: 'redeploy', channel: c })}
                            >
                              <RotateCw size={13} />
                            </button>
                            <span className="tooltip-label">Redeploy</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <MessageDropdown
                      channel={c}
                      filter={msgFilter}
                      onFilterChange={setMsgFilter}
                      isLoading={msgsLoading}
                      isError={msgsError}
                      messages={messages}
                      onRetry={() => msgsRefetch()}
                      onClose={() => setOpenMsgChannelId(null)}
                      // `from` lets the message browser send the user back here
                      // rather than to the channel detail page.
                      onViewAll={() => navigate(`/channel/${c.id}/messages`, { state: { from: '/' } })}
                    />
                  )}
                </Fragment>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="mo-pager">
            <span className="mo-pager-info">
              Showing {(safePage - 1) * itemsPerPage + 1} to{' '}
              {Math.min(safePage * itemsPerPage, totalItems)} of {totalItems} channels
            </span>

            <span className="mo-pager-size">{itemsPerPage} per page</span>

            <div className="mo-pager-nav">
              <button
                type="button"
                className="mo-pg"
                aria-label="First page"
                disabled={safePage === 1}
                onClick={() => setCurrentPage(1)}
              >
                <ChevronsLeft size={14} />
              </button>
              <button
                type="button"
                className="mo-pg"
                aria-label="Previous page"
                disabled={safePage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeft size={14} />
              </button>

              {startPage > 1 && <span className="mo-pg-gap">…</span>}

              {pageNumbers.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`mo-pg ${p === safePage ? 'mo-pg-active' : ''}`}
                  aria-current={p === safePage ? 'page' : undefined}
                  onClick={() => setCurrentPage(p)}
                >
                  {p}
                </button>
              ))}

              {endPage < totalPages && <span className="mo-pg-gap">…</span>}

              <button
                type="button"
                className="mo-pg"
                aria-label="Next page"
                disabled={safePage === totalPages || totalPages === 0}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                className="mo-pg"
                aria-label="Last page"
                disabled={safePage === totalPages || totalPages === 0}
                onClick={() => setCurrentPage(totalPages)}
              >
                <ChevronsRight size={14} />
              </button>
            </div>
          </div>
        )}
        </div>
      </div>

      <ConfirmModal
        open={!!confirmState}
        title={
          confirmState?.type === 'bulk'
            ? `${confirmState.action === 'stop' ? 'Stop' : 'Redeploy'} ${confirmState.channels.length} channels?`
            : `${confirmState?.type === 'stop' ? 'Stop' : 'Redeploy'} ${confirmState?.channel?.name}?`
        }
        message={
          confirmState?.type === 'bulk'
            ? `This will ${confirmState.action} all selected channels. Active message processing on started channels will be interrupted.`
            : `Are you sure you want to ${confirmState?.type} ${confirmState?.channel?.name}? This will interrupt active message processing.`
        }
        confirmLabel={confirmState?.type === 'redeploy' || confirmState?.action === 'redeploy' ? 'Redeploy' : 'Stop'}
        onConfirm={confirmAndRun}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}
