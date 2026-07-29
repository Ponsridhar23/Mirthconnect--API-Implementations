import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ServerOff, XCircle } from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import { useChannels } from '../hooks/useChannels.js';
import { fetchServerAbout, fetchServerStatus } from '../api/mirthApi.js';
import { useServer } from '../context/ServerContext.jsx';

function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between border-b border-gray-100 py-2.5 text-sm last:border-0 dark:border-slate-800/60">
      <span className="text-gray-500 dark:text-slate-500">{label}</span>
      <span className="font-medium text-gray-800 dark:text-slate-200">{value ?? '—'}</span>
    </div>
  );
}

export default function ServerStatus() {
  const { selectedServer, isConnected } = useServer();
  const about = useQuery({
    queryKey: ['server-about', selectedServer?.id],
    queryFn: fetchServerAbout,
    enabled: isConnected,
  });
  const status = useQuery({
    queryKey: ['server-status', selectedServer?.id],
    queryFn: fetchServerStatus,
    enabled: isConnected,
    refetchInterval: isConnected ? 15000 : false,
  });
  const { data: channels, dataUpdatedAt, isFetching, refetch } = useChannels();

  // status.data can legitimately be 0 (falsy) — health means the request
  // succeeded, not that the returned value is truthy.
  const healthy = isConnected && status.isSuccess && !status.isError;
  const totalReceivedToday = channels?.reduce((sum, c) => sum + c.received, 0) ?? 0;
  const totalSentToday = channels?.reduce((sum, c) => sum + c.sent, 0) ?? 0;
  const totalErrorsToday = channels?.reduce((sum, c) => sum + c.errored, 0) ?? 0;

  const info = about.data || {};

  return (
    <>
      <Header
        title="Server Status"
        dataUpdatedAt={dataUpdatedAt}
        isFetching={isFetching}
        onRefresh={refetch}
        disableRefresh={!isConnected}
      />
      <Breadcrumb items={['Home', 'Server Status']} />
      <div className="space-y-6 p-6">
        <div
          className={`flex items-center gap-3 rounded-xl border p-4 ${
            !isConnected
              ? 'border-gray-300 bg-gray-50 dark:border-slate-700 dark:bg-slate-800/50'
              : healthy
              ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
              : 'border-red-300 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10'
          }`}
        >
          {!isConnected ? (
            <ServerOff className="text-gray-400 dark:text-slate-500" size={22} />
          ) : healthy ? (
            <CheckCircle2 className="text-emerald-500 dark:text-emerald-400" size={22} />
          ) : (
            <XCircle className="text-red-500 dark:text-red-400" size={22} />
          )}
          <div>
            <p
              className={`text-sm font-semibold ${
                !isConnected
                  ? 'text-gray-600 dark:text-slate-400'
                  : healthy
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-red-700 dark:text-red-300'
              }`}
            >
              {!isConnected
                ? 'Not connected'
                : healthy
                ? 'Server is healthy and reachable'
                : 'Server is unreachable or reported an error'}
            </p>
            {isConnected && status.isError && (
              <p className="text-xs text-red-500/80 dark:text-red-400/80">{status.error.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Server / Build Info
            </h3>
            <InfoRow label="Version" value={info.version} />
            <InfoRow label="Build Date" value={info.date} />
            <InfoRow label="Database" value={info.database} />
            <InfoRow label="Channel Count" value={info.channelCount} />
            <InfoRow
              label="Connector Types Available"
              value={info.connectors ? Object.keys(info.connectors).length : '—'}
            />
            {about.isError && (
              <p className="mt-2 text-xs text-red-500 dark:text-red-400">
                Could not load /api/server/about: {about.error.message}
              </p>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Global Statistics
            </h3>
            <InfoRow label="Total Channels" value={isConnected ? channels?.length ?? '—' : '—'} />
            <InfoRow label="Messages Received (since last stats reset)" value={isConnected ? totalReceivedToday : '—'} />
            <InfoRow label="Messages Sent (since last stats reset)" value={isConnected ? totalSentToday : '—'} />
            <InfoRow
              label="Total Errors"
              value={
                isConnected ? (
                  <span className={totalErrorsToday > 0 ? 'font-bold text-red-600 dark:text-red-400' : ''}>{totalErrorsToday}</span>
                ) : (
                  '—'
                )
              }
            />
          </section>
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Full /server/about Response (parsed)</h3>
          <pre className="max-h-72 overflow-auto rounded-md bg-gray-50 p-3 text-xs text-gray-600 dark:bg-slate-950 dark:text-slate-400">
            {JSON.stringify(info, null, 2)}
          </pre>
        </section>
      </div>
    </>
  );
}
