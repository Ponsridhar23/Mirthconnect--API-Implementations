import { CheckCircle2, X, XCircle } from 'lucide-react';

export default function ToastContainer({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 shadow-lg backdrop-blur-sm animate-in fade-in slide-in-from-top-2 ${
            t.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-950/90 dark:text-red-100'
              : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-950/90 dark:text-emerald-100'
          }`}
        >
          {t.type === 'error' ? (
            <XCircle size={18} className="mt-0.5 shrink-0 text-red-500 dark:text-red-400" />
          ) : (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500 dark:text-emerald-400" />
          )}
          <p className="flex-1 text-sm leading-snug">{t.message}</p>
          <button
            onClick={() => onDismiss(t.id)}
            className="shrink-0 rounded p-0.5 text-current opacity-60 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
