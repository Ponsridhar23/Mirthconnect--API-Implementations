import { createContext, useContext, useState } from 'react';
import { getServerById } from '../config/servers.js';

const ServerContext = createContext(null);

const SERVER_KEY = 'mirthops_server';

export function ServerProvider({ children }) {
  const [selectedServerId, setSelectedServerId] = useState(() => {
    try {
      return sessionStorage.getItem(SERVER_KEY) || null;
    } catch {
      return null;
    }
  });

  // Re-derived from the live config on every render (rather than snapshotting
  // the server object into storage) so a future connected: false -> true edit
  // in config/servers.js is picked up immediately, even for a restored session.
  const selectedServer = selectedServerId ? getServerById(selectedServerId) : null;

  function selectServer(serverId) {
    const server = getServerById(serverId);
    if (!server) return;
    sessionStorage.setItem(SERVER_KEY, serverId);
    setSelectedServerId(serverId);
  }

  function clearServer() {
    sessionStorage.removeItem(SERVER_KEY);
    setSelectedServerId(null);
  }

  const isConnected = selectedServer?.connected === true;

  return (
    <ServerContext.Provider value={{ selectedServer, selectServer, clearServer, isConnected }}>
      {children}
    </ServerContext.Provider>
  );
}

export function useServer() {
  const ctx = useContext(ServerContext);
  if (!ctx) throw new Error('useServer must be used within ServerProvider');
  return ctx;
}
