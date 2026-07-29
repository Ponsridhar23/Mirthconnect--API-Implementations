import { AlertCircle, Play, Radio, Square } from 'lucide-react';
import { useServer } from '../context/ServerContext.jsx';

function Card({ label, value, icon: Icon, tone }) {
  const toneClass = {
    slate: 'text-gray-600 bg-gray-100 dark:text-slate-300 dark:bg-slate-800/60',
    emerald: 'text-emerald-600 bg-emerald-500/10 dark:text-emerald-400',
    red: 'text-red-600 bg-red-500/10 dark:text-red-400',
    amber: 'text-amber-600 bg-amber-500/10 dark:text-amber-400',
  }[tone];

  return (
    <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-slate-100">{value}</p>
      </div>
      <div className={`rounded-lg p-2.5 ${toneClass}`}>
        <Icon size={20} />
      </div>
    </div>
  );
}

export default function SummaryCards({ channels }) {
  const { isConnected } = useServer();

  if (!isConnected) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Total Channels" value="—" icon={Radio} tone="slate" />
        <Card label="Started" value="—" icon={Play} tone="slate" />
        <Card label="Stopped" value="—" icon={Square} tone="slate" />
        <Card label="Total Errors Today" value="—" icon={AlertCircle} tone="slate" />
      </div>
    );
  }

  const total = channels.length;
  const started = channels.filter((c) => c.state === 'STARTED').length;
  const stopped = channels.filter((c) => c.state === 'STOPPED').length;
  const totalErrors = channels.reduce((sum, c) => sum + c.errored, 0);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card label="Total Channels" value={total} icon={Radio} tone="slate" />
      <Card label="Started" value={started} icon={Play} tone="emerald" />
      <Card label="Stopped" value={stopped} icon={Square} tone="red" />
      <Card label="Total Errors Today" value={totalErrors} icon={AlertCircle} tone={totalErrors > 0 ? 'amber' : 'slate'} />
    </div>
  );
}
