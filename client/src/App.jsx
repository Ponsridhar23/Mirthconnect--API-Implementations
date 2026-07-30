import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Sidebar from './components/Sidebar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ProtectedPage from './components/ProtectedPage.jsx';
import RequireServer from './components/RequireServer.jsx';
import AccessDenied from './pages/AccessDenied.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import Login from './pages/Login.jsx';
import ServerSelect from './pages/ServerSelect.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Channels from './pages/Channels.jsx';
import ChannelDetail from './pages/ChannelDetail.jsx';
import MessageBrowser from './pages/MessageBrowser.jsx';
import ServerStatus from './pages/ServerStatus.jsx';
import Settings from './pages/Settings.jsx';
import Users from './pages/Users.jsx';
import Alerts from './pages/Alerts.jsx';
import { fetchServerStatus } from './api/mirthApi.js';
import { useServer } from './context/ServerContext.jsx';

function AppLayout() {
  const { selectedServer, isConnected } = useServer();
  const { isSuccess } = useQuery({
    queryKey: ['server-status-ping', selectedServer?.id],
    queryFn: fetchServerStatus,
    enabled: isConnected,
    refetchInterval: isConnected ? 15000 : false,
    retry: 0,
  });
  const location = useLocation();

  return (
    <ProtectedRoute>
      <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-slate-900">
        <Sidebar connected={isConnected && isSuccess} />
        <main className="flex-1 overflow-y-auto">
          <div key={location.pathname} className="animate-fade-in">
            <Outlet />
          </div>
        </main>
        <CommandPalette />
      </div>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/select-server"
        element={
          <ProtectedRoute>
            <ServerSelect />
          </ProtectedRoute>
        }
      />
      <Route element={<AppLayout />}>
        <Route
          path="/"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="dashboard">
                <Dashboard />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/channels"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="channels">
                <Channels />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/channel/:id"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="channel-detail">
                <ChannelDetail />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/channel/:id/messages"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="messages">
                <MessageBrowser />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/messages"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="messages">
                <MessageBrowser />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/server"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="server">
                <ServerStatus />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/alerts"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="alerts">
                <Alerts />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="settings">
                <Settings />
              </ProtectedPage>
            </RequireServer>
          }
        />
        <Route
          path="/users"
          element={
            <RequireServer>
              <ProtectedPage requiredPage="users">
                <Users />
              </ProtectedPage>
            </RequireServer>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
