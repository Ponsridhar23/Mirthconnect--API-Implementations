import { Loader2 } from 'lucide-react';
import { useRole } from '../hooks/useRole.js';
import AccessDenied from '../pages/AccessDenied.jsx';

export default function ProtectedPage({ requiredPage, children }) {
  const { role, canAccess } = useRole();

  if (!role) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-white dark:bg-slate-900">
        <Loader2 size={32} className="animate-spin text-blue-600 dark:text-blue-400" />
      </div>
    );
  }

  if (!canAccess(requiredPage)) {
    return <AccessDenied />;
  }

  return children;
}
