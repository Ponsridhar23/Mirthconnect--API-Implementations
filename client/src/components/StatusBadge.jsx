const STYLES = {
  STARTED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 ring-emerald-500/30',
  STOPPED: 'bg-red-500/15 text-red-700 dark:text-red-400 ring-red-500/30',
  PAUSED: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 ring-amber-500/30',
  DEPLOYING: 'bg-blue-500/15 text-blue-700 dark:text-blue-400 ring-blue-500/30',
  UNDEPLOYED: 'bg-gray-500/15 text-gray-600 dark:text-gray-400 ring-gray-500/30',
  // Server-health statuses used by the Alerts module. Declared explicitly
  // rather than leaning on the STOPPED fallback below — without an UP entry a
  // healthy server would inherit that fallback and render red.
  UP: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 ring-emerald-500/30',
  DOWN: 'bg-red-500/15 text-red-700 dark:text-red-400 ring-red-500/30',
};

export default function StatusBadge({ status, size = 'sm' }) {
  const style = STYLES[status] || STYLES.STOPPED;
  const sizeClass = size === 'lg' ? 'px-4 py-1.5 text-sm' : 'px-2.5 py-0.5 text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ${style} ${sizeClass}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
