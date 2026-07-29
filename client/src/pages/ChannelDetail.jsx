import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeft, MessageSquare, Pause, Play, RotateCw, Square } from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { useChannel } from '../hooks/useChannels.js';
import { useChannelActions } from '../hooks/useChannelActions.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { formatDateTime } from '../utils/dateFormat.js';

const HISTORY_LIMIT = 20;

function useStatsHistory(channelId, channel) {
  const storageKey = `mirthops.history.${channelId}`;
  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey)) || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!channel) return;
    setHistory((prev) => {
      const point = {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        Received: channel.received,
        Sent: channel.sent,
        Errored: channel.errored,
      };
      const last = prev[prev.length - 1];
      if (last && last.Received === point.Received && last.Sent === point.Sent && last.Errored === point.Errored) {
        return prev;
      }
      const next = [...prev, point].slice(-HISTORY_LIMIT);
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel?.received, channel?.sent, channel?.errored]);

  return history;
}

export default function ChannelDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: channel, isLoading, dataUpdatedAt, isFetching, refetch } = useChannel(id);
  const actions = useChannelActions();
  const { theme } = useTheme();
  const [confirmState, setConfirmState] = useState(null);
  const history = useStatsHistory(id, channel);

  const chartGrid = theme === 'dark' ? '#1e293b' : '#e5e7eb';
  const chartAxis = theme === 'dark' ? '#64748b' : '#6b7280';
  const chartTooltipBg = theme === 'dark' ? '#0f172a' : '#ffffff';
  const chartTooltipBorder = theme === 'dark' ? '#1e293b' : '#e5e7eb';

  if (isLoading) {
    return (
      <>
        <Header title="Channel Detail" dataUpdatedAt={dataUpdatedAt} isFetching={isFetching} onRefresh={refetch} />
        <div className="p-6 text-gray-500 dark:text-slate-500">Loading channel...</div>
      </>
    );
  }

  if (!channel) {
    return (
      <>
        <Header title="Channel Detail" dataUpdatedAt={dataUpdatedAt} isFetching={isFetching} onRefresh={refetch} />
        <div className="p-6">
          <p className="text-gray-500 dark:text-slate-400">Channel not found.</p>
          <Link to="/" className="mt-2 inline-block text-sm text-blue-600 hover:underline dark:text-blue-400">
            Back to Dashboard
          </Link>
        </div>
      </>
    );
  }

  function confirmAndRun() {
    if (confirmState === 'stop') actions.stopChannel(channel);
    if (confirmState === 'redeploy') actions.redeployChannel(channel);
    setConfirmState(null);
  }

  return (
    <>
      <Header title={channel.name} dataUpdatedAt={dataUpdatedAt} isFetching={isFetching} onRefresh={refetch} />
      <Breadcrumb items={['Home', 'Channels', channel.name]} />
      <div className="space-y-6 p-6">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </button>

        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">{channel.name}</h2>
              <StatusBadge status={channel.state} size="lg" />
            </div>
            <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-slate-400">{channel.description || 'No description'}</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs uppercase tracking-wide text-gray-400 dark:text-slate-500">ID</dt>
                <dd className="truncate font-mono text-xs text-gray-600 dark:text-slate-300" title={channel.id}>
                  {channel.id}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-gray-400 dark:text-slate-500">Revision</dt>
                <dd className="text-gray-700 dark:text-slate-300">{channel.revision}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-gray-400 dark:text-slate-500">Version</dt>
                <dd className="text-gray-700 dark:text-slate-300">{channel.version}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-gray-400 dark:text-slate-500">Last Deployed</dt>
                <dd className="text-gray-700 dark:text-slate-300">{formatDateTime(channel.deployedDate)}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton icon={Play} label="Start" tone="emerald" onClick={() => actions.startChannel(channel)} disabled={channel.state === 'STARTED'} />
            <ActionButton icon={Pause} label="Pause" tone="amber" onClick={() => actions.pauseChannel(channel)} disabled={channel.state !== 'STARTED'} />
            <ActionButton icon={Square} label="Stop" tone="red" onClick={() => setConfirmState('stop')} disabled={channel.state === 'STOPPED'} />
            <ActionButton icon={RotateCw} label="Redeploy" tone="blue" onClick={() => setConfirmState('redeploy')} />
            <Link
              to={`/channel/${channel.id}/messages`}
              className="flex items-center gap-2 rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <MessageSquare size={14} /> View Messages
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Source Connector</h3>
            <dl className="space-y-2 text-sm">
              <Row label="Type" value={channel.sourceConnectorType} />
              <Row label="Inbound Data Type" value={channel.inboundDataType} />
              <Row label="Outbound Data Type" value={channel.outboundDataType} />
              <Row label="Initial State" value={channel.initialState} />
            </dl>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Properties</h3>
            <dl className="space-y-2 text-sm">
              <Row label="Message Storage Mode" value={channel.messageStorageMode} />
              <Row label="Processing Threads" value={String(channel.processingThreads)} />
              <Row label="Depends On" value={channel.dependsOn.length ? channel.dependsOn.map((d) => d.name).join(', ') : 'None'} />
              <Row label="FHIR Destination" value={channel.isFhir ? 'Yes' : 'No'} />
            </dl>
          </section>
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Destination Connectors</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-slate-800 dark:text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Transport</th>
                  <th className="py-2 pr-4">Data Types</th>
                  <th className="py-2 pr-4">Queue</th>
                  <th className="py-2 pr-4">FHIR</th>
                </tr>
              </thead>
              <tbody>
                {channel.destinations.map((d, i) => (
                  <tr key={i} className="border-b border-gray-100 dark:border-slate-800/60">
                    <td className="py-2 pr-4 text-gray-800 dark:text-slate-200">{d.name}</td>
                    <td className="py-2 pr-4 text-gray-500 dark:text-slate-400">{d.transportName}</td>
                    <td className="py-2 pr-4 text-gray-500 dark:text-slate-400">
                      {d.inboundDataType} → {d.outboundDataType}
                    </td>
                    <td className="py-2 pr-4">
                      <span className={d.queueEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400 dark:text-slate-500'}>
                        {d.queueEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2 pr-4">
                      {d.isFhir && (
                        <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                          FHIR
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {channel.destinations.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-gray-400 dark:text-slate-500">
                      No destination connectors configured.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
            Message Statistics
          </h3>
          <p className="mb-4 text-xs text-gray-400 dark:text-slate-500">
            Sampled from live polling this session ({history.length} snapshot{history.length === 1 ? '' : 's'}) —
            Mirth's REST API does not expose historical statistics, so this chart builds up as the dashboard refreshes.
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history.length ? history : [{ time: 'now', Received: channel.received, Sent: channel.sent, Errored: channel.errored }]}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                <XAxis dataKey="time" stroke={chartAxis} fontSize={11} />
                <YAxis stroke={chartAxis} fontSize={11} />
                <Tooltip contentStyle={{ background: chartTooltipBg, border: `1px solid ${chartTooltipBorder}`, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Received" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Sent" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Errored" fill="#ef4444" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={!!confirmState}
        title={`${confirmState === 'stop' ? 'Stop' : 'Redeploy'} ${channel.name}?`}
        message={`Are you sure you want to ${confirmState} ${channel.name}? This will interrupt active message processing.`}
        confirmLabel={confirmState === 'stop' ? 'Stop' : 'Redeploy'}
        onConfirm={confirmAndRun}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500 dark:text-slate-500">{label}</dt>
      <dd className="text-right text-gray-800 dark:text-slate-200">{value}</dd>
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick, disabled, tone }) {
  const toneClass = {
    emerald: 'bg-emerald-600/90 hover:bg-emerald-600',
    red: 'bg-red-600/90 hover:bg-red-600',
    amber: 'bg-amber-600/90 hover:bg-amber-600',
    blue: 'bg-blue-600/90 hover:bg-blue-600',
  }[tone];

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-30 ${toneClass}`}
    >
      <Icon size={14} /> {label}
    </button>
  );
}
