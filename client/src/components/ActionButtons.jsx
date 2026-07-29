import { Pause, Play, RotateCw, Square } from 'lucide-react';
import { useRole } from '../hooks/useRole.js';

function IconButton({ icon: Icon, label, onClick, disabled, tone = 'slate' }) {
  const toneClass = {
    slate: 'hover:bg-gray-200 hover:text-gray-900 dark:hover:bg-slate-700 dark:hover:text-slate-100',
    emerald: 'hover:bg-emerald-500/20 hover:text-emerald-600 dark:hover:text-emerald-400',
    red: 'hover:bg-red-500/20 hover:text-red-600 dark:hover:text-red-400',
    amber: 'hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-400',
    blue: 'hover:bg-blue-500/20 hover:text-blue-600 dark:hover:text-blue-400',
  }[tone];

  return (
    <div className="group relative inline-flex">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={`rounded-md p-1.5 text-gray-400 transition disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-400 ${toneClass}`}
      >
        <Icon size={15} />
      </button>
      <span className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs text-white opacity-0 shadow-lg transition group-hover:opacity-100 dark:bg-slate-800 dark:text-slate-100">
        {label}
      </span>
    </div>
  );
}

export default function ActionButtons({ channel, onStart, onStop, onPause, onResume, onRedeploy }) {
  const { canControl } = useRole();
  if (!canControl()) return null;

  const { state } = channel;
  const isTransitioning = state === 'DEPLOYING';

  return (
    <div className="flex items-center gap-0.5">
      {state === 'PAUSED' ? (
        <IconButton icon={Play} label="Resume" tone="emerald" disabled={isTransitioning} onClick={() => onResume(channel)} />
      ) : (
        <IconButton
          icon={Play}
          label="Start"
          tone="emerald"
          disabled={isTransitioning || state === 'STARTED'}
          onClick={() => onStart(channel)}
        />
      )}
      <IconButton
        icon={Pause}
        label="Pause"
        tone="amber"
        disabled={isTransitioning || state !== 'STARTED'}
        onClick={() => onPause(channel)}
      />
      <IconButton
        icon={Square}
        label="Stop"
        tone="red"
        disabled={isTransitioning || state === 'STOPPED'}
        onClick={() => onStop(channel)}
      />
      <IconButton
        icon={RotateCw}
        label="Redeploy"
        tone="blue"
        disabled={isTransitioning}
        onClick={() => onRedeploy(channel)}
      />
    </div>
  );
}
