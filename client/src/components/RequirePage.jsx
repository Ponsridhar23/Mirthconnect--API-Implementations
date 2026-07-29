import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { canAccessPage } from '../utils/permissions.js';

export default function RequirePage({ page, children }) {
  const { role } = useAuth();

  if (!canAccessPage(role, page)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
