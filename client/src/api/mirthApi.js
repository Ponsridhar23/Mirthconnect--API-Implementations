import axios from 'axios';
import { parseMirthDate } from '../utils/dateFormat.js';

function getProxyUrl() {
  try {
    const raw = localStorage.getItem('mirthops.settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.proxyUrl) return parsed.proxyUrl;
    }
  } catch {
    /* fall through to default */
  }
  return 'http://localhost:3001';
}

export const TOKEN_KEY = 'mirthops_token';
export const USER_KEY = 'mirthops_user';

export const client = axios.create({ timeout: 15000 });

// Re-read the proxy base URL on every request so a Settings change takes
// effect immediately without a page reload. Also attach the session JWT
// (issued by POST /auth/login) so the proxy's requireAuth middleware admits
// the call.
client.interceptors.request.use((config) => {
  config.baseURL = getProxyUrl();
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A 401 from the proxy means the token is missing/expired — except when the
// 401 came from the login attempt itself (wrong credentials), which the
// Login page already handles inline. Everywhere else, force a fresh login.
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginCall = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginCall) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?session=expired');
      }
    }
    return Promise.reject(error);
  }
);

export async function login(username, password) {
  const { data } = await client.post('/auth/login', { username, password });
  return data; // { token, username, email, role }
}

/**
 * Mirth's Jackson serialization collapses a single-item XML list into a bare
 * object instead of a one-element array (a long-standing XStream/Jackson
 * quirk). Normalize any "list-shaped" field to a real array regardless of
 * whether the server sent an array, a single object, or omitted it.
 */
function asArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function unwrapList(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.list)) return payload.list;
    if (payload.list && typeof payload.list === 'object') return asArray(payload.list[key]);
    if (key in payload) return asArray(payload[key]);
  }
  return [];
}

/**
 * Mirth's /server/about and similar admin endpoints serialize a Java Map as
 * {"map":{"entry":[{"string":["key","value"]}, {"string":"key","int":5}, ...]}}
 * — each entry is either a ["key","value"] string pair, or a {string:"key",
 * <type>:value} typed pair (int/boolean/null/nested map). Flatten that into
 * a plain JS object.
 */
function parseMirthEntryMap(container) {
  const entryList = asArray(container?.entry ?? container?.map?.entry);
  const result = {};
  for (const entry of entryList) {
    if (!entry || typeof entry !== 'object') continue;
    let key;
    let rawValue;
    let valueKind;
    if (Array.isArray(entry.string)) {
      [key, rawValue] = entry.string;
      valueKind = 'string';
    } else {
      key = entry.string;
      valueKind = Object.keys(entry).find((k) => k !== 'string');
      rawValue = entry[valueKind];
    }
    if (key === undefined) continue;
    result[key] = valueKind === 'map' ? parseMirthEntryMap(rawValue) : rawValue;
  }
  return result;
}

/**
 * Some Mirth endpoints (e.g. /server/status) return a bare typed XStream
 * value like {"int":0} instead of a plain primitive. Unwrap it.
 */
function unwrapPrimitive(data) {
  if (data && typeof data === 'object') {
    const keys = Object.keys(data);
    if (keys.length === 1 && ['int', 'long', 'boolean', 'string', 'double'].includes(keys[0])) {
      return data[keys[0]];
    }
  }
  return data;
}

// ---------------------------------------------------------------------------
// Channel config, status, and statistics fetch + merge
// ---------------------------------------------------------------------------

export async function fetchChannels() {
  const { data } = await client.get('/api/channels');
  return unwrapList(data, 'channel');
}

export async function fetchChannelStatuses() {
  const { data } = await client.get('/api/channels/statuses');
  return unwrapList(data, 'dashboardStatus');
}

export async function fetchChannelStatistics() {
  const { data } = await client.get('/api/channels/statistics');
  return unwrapList(data, 'channelStatistics');
}

function readTransformer(connector) {
  const t = connector?.transformer || {};
  return {
    inboundDataType: t.inboundDataType || t.inboundProtocol || 'RAW',
    outboundDataType: t.outboundDataType || t.outboundProtocol || 'RAW',
  };
}

function readDestination(dest) {
  const propsRaw = JSON.stringify(dest?.properties || {});
  return {
    name: dest?.name || 'Destination',
    transportName: dest?.transportName || 'Unknown',
    enabled: dest?.enabled !== false,
    queueEnabled: !!dest?.properties?.destinationConnectorProperties?.queueEnabled,
    ...readTransformer(dest),
    rawPropertiesText: propsRaw,
    isFhir: /fhir|:8000\b/i.test(propsRaw),
    isChannelWriter: (dest?.transportName || '').toLowerCase().includes('channel writer'),
    targetChannelId:
      dest?.properties?.channelId ||
      dest?.properties?.destinationConnectorProperties?.channelId ||
      null,
  };
}

const STATE_ALIASES = {
  STARTED: 'STARTED',
  RUNNING: 'STARTED',
  STOPPED: 'STOPPED',
  UNDEPLOYED: 'UNDEPLOYED',
  PAUSED: 'PAUSED',
  DEPLOYING: 'DEPLOYING',
  UNDEPLOYING: 'DEPLOYING',
  STARTING: 'DEPLOYING',
  STOPPING: 'DEPLOYING',
  PAUSING: 'DEPLOYING',
  RESUMING: 'DEPLOYING',
};

function normalizeState(state) {
  if (!state) return 'STOPPED';
  const upper = String(state).toUpperCase();
  return STATE_ALIASES[upper] || 'STOPPED';
}

/**
 * Merge one channel's config + dashboard status + statistics into a single
 * flat object the UI works with everywhere.
 */
function mergeChannel(config, status, stats, allConfigs) {
  const id = config?.id || status?.channelId || stats?.channelId;
  const source = config?.sourceConnector || {};
  const destinations = asArray(
    config?.destinationConnectors?.connector ?? config?.destinationConnectors
  ).map(readDestination);

  const dependsOn = destinations
    .filter((d) => d.isChannelWriter && d.targetChannelId)
    .map((d) => {
      const target = allConfigs.find((c) => c.id === d.targetChannelId);
      return { id: d.targetChannelId, name: target?.name || d.targetChannelId };
    });

  const { inboundDataType, outboundDataType } = readTransformer(source);

  return {
    id,
    name: config?.name || status?.name || 'Unnamed Channel',
    description: config?.description || '',
    revision: config?.revision ?? '—',
    version: config?.exportData?.metadata?.version || config?.version || '—',
    state: normalizeState(status?.state),
    deployedDate: parseMirthDate(status?.deployedDate),
    sourceConnectorType: source?.transportName || 'Unknown',
    sourceConnector: source,
    destinations,
    dependsOn,
    hasDependencies: dependsOn.length > 0,
    isFhir: destinations.some((d) => d.isFhir),
    inboundDataType,
    outboundDataType,
    received: Number(stats?.received ?? stats?.RECEIVED ?? 0),
    filtered: Number(stats?.filtered ?? stats?.FILTERED ?? 0),
    queued: Number(stats?.queued ?? stats?.QUEUED ?? 0),
    sent: Number(stats?.sent ?? stats?.SENT ?? 0),
    errored: Number(stats?.error ?? stats?.ERROR ?? stats?.errored ?? 0),
    messageStorageMode: config?.properties?.messageStorageMode || 'DEVELOPMENT',
    initialState: config?.properties?.initialState || 'STARTED',
    processingThreads: source?.properties?.sourceConnectorProperties?.processingThreads ?? 1,
    lastActivity: parseMirthDate(status?.deployedDate),
    // exportData.metadata.enabled (confirmed live) — not properties.enabled,
    // which doesn't exist on the real channel object.
    enabled: config?.exportData?.metadata?.enabled ?? true,
    lastModified: parseMirthDate(config?.exportData?.metadata?.lastModified),
    connectionCount: destinations.length + 1,
    rawConfig: config,
  };
}

export async function fetchUnifiedChannels() {
  const [configs, statuses, statistics] = await Promise.all([
    fetchChannels(),
    fetchChannelStatuses(),
    fetchChannelStatistics(),
  ]);

  const statusById = new Map(statuses.map((s) => [s.channelId, s]));
  const statsById = new Map(statistics.map((s) => [s.channelId ?? s.channelID, s]));

  return configs.map((config) =>
    mergeChannel(config, statusById.get(config.id), statsById.get(config.id), configs)
  );
}

// ---------------------------------------------------------------------------
// Channel actions
// ---------------------------------------------------------------------------

export async function startChannel(id) {
  return client.post(`/api/channels/${id}/_start`);
}
export async function stopChannel(id) {
  return client.post(`/api/channels/${id}/_stop`);
}
export async function pauseChannel(id) {
  return client.post(`/api/channels/${id}/_pause`);
}
export async function resumeChannel(id) {
  return client.post(`/api/channels/${id}/_resume`);
}
export async function redeployChannel(id) {
  return client.post(`/api/channels/${id}/_redeploy`);
}
export async function enableChannel(id) {
  return client.post(`/api/channels/${id}/_enable`);
}
export async function disableChannel(id) {
  return client.post(`/api/channels/${id}/_disable`);
}

// ---------------------------------------------------------------------------
// Channel tags — the proxy bridges Mirth's bulk Set<ChannelTag> API
// (GET/PUT /server/channelTags, no per-tag endpoints) into a conventional
// per-resource REST interface at /api/channelTags[/:id]. See server.js.
// ---------------------------------------------------------------------------

export async function getChannelTags() {
  const { data } = await client.get('/api/channelTags');
  return Array.isArray(data) ? data : [];
}

export async function createChannelTag(tag) {
  const { data } = await client.post('/api/channelTags', tag);
  return data;
}

export async function updateChannelTag(tagId, tag) {
  const { data } = await client.put(`/api/channelTags/${tagId}`, tag);
  return data;
}

export async function deleteChannelTag(tagId) {
  return client.delete(`/api/channelTags/${tagId}`);
}

// ---------------------------------------------------------------------------
// Channel groups — confirmed against a live server: wrapped as
// {"list":{"channelGroup":[...]}} with each group's member channels nested
// as {"channels":{"channel":[{"id":...}, ...]}} (or a bare object instead of
// a one-element array, or omitted entirely for an empty group).
// ---------------------------------------------------------------------------

export async function getChannelGroups() {
  const { data } = await client.get('/api/channelGroups');
  const groups = unwrapList(data, 'channelGroup');
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description || '',
    channelIds: asArray(g.channels?.channel).map((c) => c.id),
  }));
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export async function fetchMessages(channelId, { limit = 20, offset = 0, status, startDate, endDate } = {}) {
  // Mirth 4.5.2's REST API serves messages under /channels/{channelId}/messages,
  // not the flat /messages?channelId= path — confirmed against a live server.
  const { data } = await client.get(`/api/channels/${channelId}/messages`, {
    params: {
      limit,
      offset,
      includeContent: true,
      status: status && status !== 'ALL' ? status : undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
  });
  return unwrapList(data, 'message').map(normalizeMessage);
}

/**
 * connectorMessages.entry is a list of {"int": metaDataId, "connectorMessage": {...}}
 * pairs (metaDataId 0 = source connector, 1+ = destinations in order).
 */
function allConnectorMessages(msg) {
  return asArray(msg?.connectorMessages?.entry)
    .map((e) => e?.connectorMessage)
    .filter(Boolean);
}

function normalizeMessage(msg) {
  const connectorMessages = allConnectorMessages(msg);
  const source = connectorMessages.find((cm) => cm.metaDataId === 0) || connectorMessages[0];
  const errored = connectorMessages.find((cm) => cm.status === 'ERROR');
  const lastDestination = connectorMessages.reduce(
    (latest, cm) => (cm.metaDataId > (latest?.metaDataId ?? -1) ? cm : latest),
    null
  );
  // Prefer an errored connector's status if any destination failed, otherwise
  // the furthest-along connector's status best represents the message's fate.
  const representative = errored || lastDestination || source;

  return {
    messageId: msg?.messageId ?? '—',
    status: representative?.status || 'UNKNOWN',
    receivedDate: parseMirthDate(msg?.receivedDate || source?.receivedDate),
    rawContent: source?.raw?.content ?? '',
    encodedContent: source?.encoded?.content ?? '',
    raw: msg,
  };
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

export async function fetchServerAbout() {
  const { data } = await client.get('/api/server/about');
  return parseMirthEntryMap(data);
}

export async function fetchServerStatus() {
  const { data } = await client.get('/api/server/status');
  return unwrapPrimitive(data);
}

export async function testConnection({ host, port, username, password }) {
  const { data } = await client.post('/api/_meta/test-connection', { host, port, username, password });
  return data;
}

// ---------------------------------------------------------------------------
// Server monitoring
//
// These two are the proxy's OWN endpoints, not Mirth passthroughs, so they
// return plain JSON and need none of the XStream normalization above.
//
// Note /api/monitoring/status is deliberately distinct from /api/server/status
// (fetchServerStatus, further up) — the latter proxies through to Mirth and
// backs the sidebar connection indicator.
// ---------------------------------------------------------------------------

export async function fetchMonitoringStatus() {
  const { data } = await client.get('/api/monitoring/status');
  return data;
}

export async function fetchServerAlerts() {
  const { data } = await client.get('/api/alerts');
  return Array.isArray(data) ? data : [];
}

// ---------------------------------------------------------------------------
// User management
// ---------------------------------------------------------------------------

export async function getUsers() {
  const { data } = await client.get('/api/users');
  return data;
}

export async function createUser(userData) {
  const { data } = await client.post('/api/users', userData);
  return data;
}

export async function updateUser(id, userData) {
  const { data } = await client.put(`/api/users/${id}`, userData);
  return data;
}

export async function deleteUser(id) {
  const { data } = await client.delete(`/api/users/${id}`);
  return data;
}
