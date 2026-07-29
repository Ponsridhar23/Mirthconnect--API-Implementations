import { Navigate } from 'react-router-dom';
import { useServer } from '../context/ServerContext.jsx';

export default function RequireServer({ children }) {
  const { selectedServer } = useServer();

  if (!selectedServer) {
    return <Navigate to="/select-server" replace />;
  }

  return children;
}
