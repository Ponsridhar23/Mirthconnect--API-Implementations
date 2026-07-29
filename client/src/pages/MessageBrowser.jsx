import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import Header from '../components/Header.jsx';
import ServerEmptyState from '../components/ServerEmptyState.jsx';
import { useChannels } from '../hooks/useChannels.js';
import { fetchMessages } from '../api/mirthApi.js';
import { formatDateTime } from '../utils/dateFormat.js';
import { useServer } from '../context/ServerContext.jsx';

const STATUS_OPTIONS = ['ALL', 'RECEIVED', 'FILTERED', 'QUEUED', 'SENT', 'ERROR'];
const PAGE_SIZE = 20;

const STATUS_COLORS = {
  SENT: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  ERROR: 'bg-red-500/15 text-red-700 dark:text-red-400',
  FILTERED: 'bg-gray-500/15 text-gray-600 dark:text-slate-400',
  QUEUED: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  RECEIVED: 'bg-blue-500/15 text-blue-700 dark:text-blue-400',
};

function ChannelPicker() {
  const { data: channels, isLoading } = useChannels();
  const { isConnected } = useServer();
  return (
    <div className="p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
        Choose a channel to browse messages
      </h2>
      {isLoading && <p className="text-gray-400 dark:text-slate-500">Loading channels...</p>}
      {!isConnected ? (
        <ServerEmptyState title="No channels to display" />
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {channels?.map((c) => (
            <Link
              key={c.id}
              to={`/channel/${c.id}/messages`}
              className="rounded-lg border border-gray-200 bg-white p-4 text-sm font-medium text-gray-700 shadow-sm transition hover:border-blue-400 hover:bg-gray-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:border-blue-500/50 dark:hover:bg-slate-800"
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function MessageRow({ message }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <tr
        onClick={() => setExpanded((v) => !v)}
        className="cursor-pointer border-b border-gray-100 transition hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40"
      >
        <td className="px-4 py-3 text-gray-400 dark:text-slate-400">
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </td>
        <td className="px-4 py-3 font-mono text-xs text-gray-600 dark:text-slate-300">{message.messageId}</td>
        <td className="px-4 py-3">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[message.status] || 'bg-gray-200 text-gray-600 dark:bg-slate-700 dark:text-slate-300'}`}>
            {message.status}
          </span>
        </td>
        <td className="px-4 py-3 text-gray-500 dark:text-slate-400">{formatDateTime(message.receivedDate)}</td>
        <td className="max-w-md truncate px-4 py-3 font-mono text-xs text-gray-400 dark:text-slate-500">
          {message.rawContent ? message.rawContent.slice(0, 120) : '—'}
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-gray-100 bg-gray-50 dark:border-slate-800/60 dark:bg-slate-950/60">
          <td colSpan={5} className="px-6 py-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Raw Content</p>
                <pre className="max-h-64 overflow-auto rounded-md bg-white p-3 text-xs text-gray-700 dark:bg-slate-900 dark:text-slate-300">
                  {message.rawContent || '(empty)'}
                </pre>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-500">Encoded Content</p>
                <pre className="max-h-64 overflow-auto rounded-md bg-white p-3 text-xs text-gray-700 dark:bg-slate-900 dark:text-slate-300">
                  {message.encodedContent || '(empty)'}
                </pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function MessageTable({ channelId }) {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const { selectedServer, isConnected } = useServer();

  const { data: rawMessages, isLoading, isFetching, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['messages', selectedServer?.id, channelId, page, status, startDate, endDate],
    queryFn: () =>
      fetchMessages(channelId, {
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        status,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    enabled: isConnected,
    placeholderData: keepPreviousData,
  });
  const messages = isConnected ? rawMessages : [];

  const { data: channels } = useChannels();
  const channel = channels?.find((c) => c.id === channelId);

  // The Dashboard's "View all messages" link sets state.from so we return there
  // instead of to the channel detail page. Arriving any other way (channel
  // detail, a bookmark, a refresh) keeps the original destination.
  const { state } = useLocation();
  const backTo = state?.from || `/channel/${channelId}`;
  const backLabel = state?.from === '/' ? 'Back to dashboard' : 'Back to channel';

  return (
    <>
      <Header
        title={channel ? `Messages — ${channel.name}` : 'Messages'}
        dataUpdatedAt={dataUpdatedAt}
        isFetching={isFetching}
        onRefresh={refetch}
        disableRefresh={!isConnected}
      />
      <div className="space-y-4 p-6">
        <Link to={backTo} className="text-sm text-blue-600 hover:underline dark:text-blue-400">
          ← {backLabel}
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(0);
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          <span className="text-gray-400 dark:text-slate-500">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(0);
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-slate-800 dark:text-slate-500">
                <th className="w-8 px-4 py-3" />
                <th className="px-4 py-3">Message ID</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Raw Content Preview</th>
              </tr>
            </thead>
            <tbody>
              {!isConnected ? (
                <tr>
                  <td colSpan={5} className="p-0">
                    <ServerEmptyState title="No messages to display" />
                  </td>
                </tr>
              ) : (
                <>
                  {isLoading && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-slate-500">
                        Loading messages...
                      </td>
                    </tr>
                  )}
                  {!isLoading && messages?.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-slate-500">
                        No messages found for the current filters.
                      </td>
                    </tr>
                  )}
                  {messages?.map((m) => (
                    <MessageRow key={m.messageId} message={m} />
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-sm text-gray-500 dark:text-slate-400">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={!isConnected || page === 0}
            className="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-30 dark:border-slate-700"
          >
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!isConnected || !messages || messages.length < PAGE_SIZE}
            className="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-30 dark:border-slate-700"
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}

export default function MessageBrowser() {
  const { id } = useParams();
  const { isConnected } = useServer();
  if (!id) {
    return (
      <>
        <Header
          title="Messages"
          dataUpdatedAt={null}
          isFetching={false}
          onRefresh={() => {}}
          disableRefresh={!isConnected}
        />
        <ChannelPicker />
      </>
    );
  }
  return <MessageTable channelId={id} />;
}
