export const SERVERS = [
  {
    id: 'server-1',
    name: 'Local Server 1',
    host: 'localhost',
    port: 8443,
    connected: true,
  },
  {
    id: 'server-2',
    name: 'Local Server 2',
    host: 'localhost',
    port: 8444,
    connected: false,
  },
  {
    id: 'server-3',
    name: 'Local Server 3',
    host: 'localhost',
    port: 8445,
    connected: false,
  },
  {
    id: 'server-4',
    name: 'Local Server 4',
    host: 'localhost',
    port: 8446,
    connected: false,
  },
  {
    id: 'server-5',
    name: 'Local Server 5',
    host: 'localhost',
    port: 8447,
    connected: false,
  },
  {
    id: 'server-6',
    name: 'Local Server 6',
    host: 'localhost',
    port: 8448,
    connected: false,
  },
  {
    id: 'server-7',
    name: 'Local Server 7',
    host: 'localhost',
    port: 8449,
    connected: false,
  },
];

export function getServerById(id) {
  return SERVERS.find(s => s.id === id) || null;
}
