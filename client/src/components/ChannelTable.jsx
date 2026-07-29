import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Code2,
  FileText,
  Globe,
  Link as ChainIcon,
  Link2,
  Radio,
} from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import ActionButtons from './ActionButtons.jsx';
import ServerEmptyState from './ServerEmptyState.jsx';
import { formatDateTime, timeAgo } from '../utils/dateFormat.js';
import { useServer } from '../context/ServerContext.jsx';

// const CONNECTOR_ICONS = {
//   'file reader': FileText,
//   'http listener': Globe,
//   'channel reader': Link2,
//   'javascript reader': Code2,
// };

// function ConnectorIcon({ type }) {
//   const Icon = CONNECTOR_ICONS[(type || '').toLowerCase()] || Radio;
//   return <Icon size={14} className="shrink-0 text-gray-400 dark:text-slate-500" />;
// }

function DataTypePill({ label }) {
  if (!label) return null;
  return (
    <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:bg-slate-800 dark:text-slate-400">
      {label}
    </span>
  );
}

const NUMERIC_COLUMNS = [
  { key: 'received', label: 'Received' },
  { key: 'filtered', label: 'Filtered' },
  { key: 'queued', label: 'Queued' },
  { key: 'sent', label: 'Sent' },
  { key: 'errored', label: 'Errored' },
];

function SortHeader({ label, sortKey, sortConfig, onSort }) {
  const active = sortConfig?.key === sortKey;
  const Icon = active ? (sortConfig.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      onClick={() => onSort(sortKey)}
      className={`inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide transition ${
        active ? 'text-gray-900 dark:text-slate-100' : 'text-gray-400 hover:text-gray-700 dark:text-slate-500 dark:hover:text-slate-300'
      }`}
    >
      {label}
      <Icon size={12} />
    </button>
  );
}

export default function ChannelTable({
  channels,
  selected,
  onToggleSelect,
  onToggleSelectAll,
  sortConfig,
  onSort,
  actions,
  onConfirmStop,
  onConfirmRedeploy,
}) {
  const { isConnected } = useServer();
  const allSelected = channels.length > 0 && channels.every((c) => selected.has(c.id));

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full min-w-[1400px] border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-white dark:bg-slate-900">
          <tr className="border-b border-gray-200 text-left dark:border-slate-800">
            <th className="w-10 px-4 py-3">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => onToggleSelectAll(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 accent-blue-600 dark:border-slate-600 dark:bg-slate-800"
              />
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Channel Name</th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Status</th>
            <th className="px-4 py-3">
              <SortHeader label="Last Deployed" sortKey="deployedDate" sortConfig={sortConfig} onSort={onSort} />
            </th>
            {NUMERIC_COLUMNS.map((col) => (
              <th key={col.key} className="px-4 py-3 text-right">
                <SortHeader label={col.label} sortKey={col.key} sortConfig={sortConfig} onSort={onSort} />
              </th>
            ))}
            {/* <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Connections</th> */}
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Last Activity</th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Actions</th>
          </tr>
        </thead>
        <tbody>
          {!isConnected ? (
            <tr>
              <td colSpan={10} className="p-0">
                <ServerEmptyState />
              </td>
            </tr>
          ) : (
            <>
          {channels.map((c, idx) => (
            <tr
              key={c.id}
              className={`border-b border-gray-100 transition hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40 ${
                idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-gray-50/50 dark:bg-slate-900/60'
              }`}
            >
              <td className="px-4 py-3">
                <input
                  type="checkbox"
                  checked={selected.has(c.id)}
                  onChange={() => onToggleSelect(c.id)}
                  className="h-4 w-4 rounded border-gray-300 accent-blue-600 dark:border-slate-600 dark:bg-slate-800"
                />
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Link to={`/channel/${c.id}`} className="font-medium text-gray-900 hover:text-blue-600 hover:underline dark:text-slate-100 dark:hover:text-blue-400">
                    {c.name}
                  </Link>
                  {c.hasDependencies && (
                    <div className="group relative inline-flex">
                      <ChainIcon size={13} className="text-blue-500 dark:text-blue-400" />
                      <div className="pointer-events-none absolute left-1/2 top-6 z-20 w-56 -translate-x-1/2 rounded-md border border-gray-200 bg-white p-2 text-xs text-gray-600 opacity-0 shadow-xl transition group-hover:opacity-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <p className="mb-1 font-semibold text-gray-900 dark:text-slate-100">Routes to:</p>
                        <ul className="space-y-0.5">
                          {c.dependsOn.map((dep) => (
                            <li key={dep.id}>{dep.name}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                  {c.isFhir && (
                    <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 ring-1 ring-inset ring-purple-500/30 dark:text-purple-300">
                      FHIR
                    </span>
                  )}
                </div>
                <div className="mt-1 flex gap-1">
                  <DataTypePill label={c.inboundDataType} />
                  <DataTypePill label={c.outboundDataType} />
                </div>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={c.state} />
              </td>
              <td className="px-4 py-3 text-gray-500 dark:text-slate-400">{formatDateTime(c.deployedDate)}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700 dark:text-slate-300">{c.received}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700 dark:text-slate-300">{c.filtered}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700 dark:text-slate-300">{c.queued}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700 dark:text-slate-300">{c.sent}</td>
              <td
                className={`px-4 py-3 text-right tabular-nums ${
                  c.errored > 0 ? 'font-bold text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-slate-300'
                }`}
              >
                {c.errored}
              </td>
              {/* <td className="px-4 py-3">
                <div className="flex items-center gap-1.5 text-gray-500 dark:text-slate-400">
                  <ConnectorIcon type={c.sourceConnectorType} />
                  <span className="whitespace-nowrap text-xs">{c.sourceConnectorType}</span>
                </div>
              </td> */}
              <td className="whitespace-nowrap px-4 py-3 text-gray-400 dark:text-slate-500">{timeAgo(c.lastActivity)}</td>
              <td className="px-4 py-3">
                <ActionButtons
                  channel={c}
                  onStart={actions.startChannel}
                  onStop={onConfirmStop}
                  onPause={actions.pauseChannel}
                  onResume={actions.resumeChannel}
                  onRedeploy={onConfirmRedeploy}
                />
              </td>
            </tr>
          ))}
          {channels.length === 0 && (
            <tr>
              <td colSpan={10} className="px-4 py-10 text-center text-gray-400 dark:text-slate-500">
                No channels match the current filters.
              </td>
            </tr>
          )}
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
