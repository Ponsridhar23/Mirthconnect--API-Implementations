import { ServerOff } from 'lucide-react';

export default function ServerEmptyState({
  icon: Icon = ServerOff,
  title = 'No data — server not connected',
  subtitle = 'This server is not integrated yet. Data will appear once the server API is connected.',
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <Icon size={40} className="text-gray-300 dark:text-slate-600" />
      <p className="text-sm font-medium text-gray-500 dark:text-slate-400">{title}</p>
      <p className="max-w-sm text-xs text-gray-400 dark:text-slate-500">{subtitle}</p>
    </div>
  );
}
