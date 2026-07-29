export default function LoadingSkeleton({ rows = 8 }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-slate-800 dark:bg-slate-900" />
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="h-11 border-b border-gray-200 bg-gray-50 dark:border-slate-800 dark:bg-slate-900/80" />
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-gray-100 px-4 py-3 dark:border-slate-800/60">
            <div className="h-3 w-3 animate-pulse rounded bg-gray-200 dark:bg-slate-800" />
            <div className="h-3 w-40 animate-pulse rounded bg-gray-200 dark:bg-slate-800" />
            <div className="h-5 w-20 animate-pulse rounded-full bg-gray-200 dark:bg-slate-800" />
            <div className="h-3 w-28 animate-pulse rounded bg-gray-200 dark:bg-slate-800" />
            <div className="ml-auto h-3 w-24 animate-pulse rounded bg-gray-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    </div>
  );
}
