import { ChevronRight } from 'lucide-react';

export default function Breadcrumb({ items }) {
  return (
    <nav className="flex items-center gap-1.5 border-b border-gray-200 bg-white px-6 py-2 text-xs text-gray-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
      {items.map((item, i) => (
        <span key={item} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={12} className="text-gray-300 dark:text-slate-600" />}
          <span className={i === items.length - 1 ? 'font-medium text-gray-700 dark:text-slate-200' : ''}>
            {item}
          </span>
        </span>
      ))}
    </nav>
  );
}
