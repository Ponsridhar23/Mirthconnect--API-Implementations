import { useMemo, useState } from 'react';
import {
  Activity,
  BellOff,
  BellRing,
  CheckCircle2,
  Database,
  Eye,
  RefreshCw,
  Search,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const TABS = [
  { value: 'server', label: 'Server Down Monitor', icon: Activity },
  { value: 'database', label: 'Mirth DB Monitor', icon: Database },
  { value: 'ssl', label: 'SSL Certificate Monitor', icon: ShieldCheck },
];

// Sentinel for the "no filter applied" option. Declared once so the filter
// predicate and the <option> list can never disagree.
const ALL_STATUSES = 'All';
const STATUS_OPTIONS = [ALL_STATUSES, 'UP', 'DOWN'];

// The single Mirth instance this tab watches. Static placeholder UI state —
// the monitoring backend supplies these values in a later release.
const SERVER_CONFIG = {
  serverName: 'Local Server',
  baseUrl: 'https://localhost:8443',
  monitoringInterval: '60 Seconds',
};

/**
 * Active server-down alerts, one row per notified user.
 *
 * Empty by design — no alert exists until the monitoring engine raises one.
 * This constant is the single swap point for backend integration.
 *
 * Expected record shape, which is what that endpoint should return:
 *   {
 *     id: string | number,
 *     username: string,
 *     email: string,
 *     status: 'UP' | 'DOWN',
 *     alertTime: string | null,     // most recent status change, null if none
 *     notificationsEnabled: boolean,
 *   }
 *
 * Render timestamps through formatDateTime (utils/dateFormat.js) so they match
 * every other date in the app.
 */
const SERVER_ALERTS = [];

const PILL_TONES = {
  green: 'bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-400',
  gray: 'bg-gray-500/15 text-gray-600 ring-gray-500/30 dark:text-gray-400',
};

/**
 * Small status pill for values that are not server health.
 *
 * Deliberately separate from StatusBadge: that component maps uppercase
 * server/channel states, and overloading it with "Active" or "Enabled" would
 * mix unrelated vocabularies. The classes are identical, so the two still read
 * as one design language.
 */
function Pill({ tone = 'gray', icon: Icon, children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${PILL_TONES[tone]}`}
    >
      {Icon && <Icon size={11} />}
      {children}
    </span>
  );
}

/** Read-only summary of the monitored server and its monitoring settings. */
function ServerConfigCard() {
  const items = [
    { label: 'Server Name', value: SERVER_CONFIG.serverName },
    {
      label: 'Mirth Base URL',
      // font-mono matches how the Sidebar renders host:port elsewhere.
      value: <span className="break-all font-mono text-xs">{SERVER_CONFIG.baseUrl}</span>,
    },
    { label: 'Monitoring Interval', value: SERVER_CONFIG.monitoringInterval },
    {
      label: 'Current Monitoring',
      value: (
        <Pill tone="green">
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          Active
        </Pill>
      ),
    },
  ];

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">Server Configuration</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-slate-500">
              {label}
            </p>
            <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-slate-100">{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Shared placeholder for the tabs that are not yet built. Uses the same card
 * shell and empty-state proportions as the rest of the app so the unbuilt tabs
 * still read as finished screens rather than gaps.
 */
function ComingSoon({ title, icon: Icon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 dark:bg-slate-800">
        <Icon size={22} className="text-gray-400 dark:text-slate-500" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-gray-900 dark:text-slate-100">{title}</h2>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500 dark:text-slate-400">
        <Wrench size={14} />
        This feature will be implemented in a future release.
      </p>
    </div>
  );
}

const SELECT_CLASS =
  'h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-slate-600 dark:bg-slate-700 dark:text-white';

const COLUMNS = [
  'Username',
  'Email Address',
  'Current Status',
  'Alert Time',
  'Mail Notification',
  'Actions',
];

function ServerDownMonitor() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES);

  const isSearching = search.trim().length > 0;
  const hasAlerts = SERVER_ALERTS.length > 0;

  // Search and the status filter compose: a row must satisfy both. Search is
  // matched against Username only, per spec, and case-insensitively.
  const visibleAlerts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return SERVER_ALERTS.filter((alert) => {
      const matchesSearch = !query || alert.username.toLowerCase().includes(query);
      const matchesStatus = statusFilter === ALL_STATUSES || alert.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter]);

  function clearAll() {
    setSearch('');
    setStatusFilter(ALL_STATUSES);
  }

  return (
    <div className="space-y-4">
      <ServerConfigCard />

      {/* Toolbar — search + filter wrap onto their own line on narrow viewports */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative h-9 w-full sm:w-[280px]">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by username"
            aria-label="Search by username"
            className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-8 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-slate-600 dark:bg-slate-700 dark:text-white dark:placeholder-slate-400"
          />
          {isSearching && (
            <button
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className={SELECT_CLASS}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-3">
          {hasAlerts && (
            <span className="whitespace-nowrap text-xs text-gray-400 dark:text-slate-500">
              {visibleAlerts.length} of {SERVER_ALERTS.length} alerts
            </span>
          )}
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>
      </div>

      {/* Alerts table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-white dark:bg-slate-900">
            <tr className="border-b border-gray-200 text-left dark:border-slate-800">
              {COLUMNS.map((column) => (
                <th
                  key={column}
                  className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleAlerts.length === 0 ? (
              // Rendered inside the table so the column headers stay visible
              // while the user adjusts the filters that emptied it.
              <tr>
                <td colSpan={COLUMNS.length}>
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
                    {hasAlerts ? (
                      <>
                        <div className="mb-1 text-4xl">🔍</div>
                        <p className="text-sm font-medium text-gray-700 dark:text-slate-200">
                          No alerts match your filters.
                        </p>
                        <p className="text-xs text-gray-400 dark:text-slate-500">
                          Try a different search term or change the status filter
                        </p>
                        <button
                          onClick={clearAll}
                          className="mt-3 rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          Clear all filters
                        </button>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={40} className="text-gray-300 dark:text-slate-700" />
                        <p className="text-sm font-medium text-gray-700 dark:text-slate-200">
                          No Active Server Down Alerts.
                        </p>
                        <p className="text-xs text-gray-400 dark:text-slate-500">
                          Alerts raised for {SERVER_CONFIG.serverName} will appear here
                        </p>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              visibleAlerts.map((alert, idx) => (
                <tr
                  key={alert.id}
                  className={`border-b border-gray-100 transition last:border-0 hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40 ${
                    idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-gray-50/50 dark:bg-slate-900/60'
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-slate-100">
                    {alert.username}
                  </td>
                  {/* break-all so a long address wraps inside its own column
                      instead of widening the table. */}
                  <td className="break-all px-4 py-3 text-gray-500 dark:text-slate-400">
                    {alert.email}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={alert.status} />
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400">
                    {alert.alertTime || <span className="text-gray-400 dark:text-slate-500">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    {alert.notificationsEnabled ? (
                      <Pill tone="green" icon={BellRing}>
                        Enabled
                      </Pill>
                    ) : (
                      <Pill tone="gray" icon={BellOff}>
                        Disabled
                      </Pill>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      className="flex items-center gap-1.5 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <Eye size={13} />
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Alerts() {
  const [activeTab, setActiveTab] = useState('server');

  return (
    <>
      <Header title="Alerts" dataUpdatedAt={null} isFetching={false} onRefresh={() => {}} />
      <Breadcrumb items={['Home', 'Alerts']} />

      <div className="space-y-4 p-6">
        {/* <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Alerts</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
            Monitor infrastructure health and review monitoring alerts across all configured servers.
          </p>
        </div> */}

        <div className="flex flex-wrap gap-1 border-b border-gray-200 dark:border-slate-800" role="tablist">
          {TABS.map(({ value, label, icon: Icon }) => {
            const isActive = activeTab === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(value)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm transition ${
                  isActive
                    ? 'border-blue-600 font-semibold text-blue-600 dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent font-medium text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            );
          })}
        </div>

        {activeTab === 'server' && <ServerDownMonitor />}
        {activeTab === 'database' && <ComingSoon title="Mirth DB Monitor" icon={Database} />}
        {activeTab === 'ssl' && <ComingSoon title="SSL Certificate Monitor" icon={ShieldCheck} />}
      </div>
    </>
  );
}
