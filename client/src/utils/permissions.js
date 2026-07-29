export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  DEVELOPER: 'DEVELOPER',
  ADMINISTRATOR: 'ADMINISTRATOR',
  READONLY: 'READONLY',
};

// Page-level access, deny-by-default: a page not listed for a role is blocked.
// Single source of truth for both route guards (RequirePage) and sidebar
// filtering (Sidebar) — update here, not per-component.
const PAGE_ACCESS = {
  SUPER_ADMIN: ['dashboard', 'channels', 'channelDetail', 'messages', 'server', 'settings', 'users'],
  DEVELOPER: ['dashboard', 'channels', 'channelDetail', 'messages', 'server','settings'],
  ADMINISTRATOR: ['dashboard', 'channels', 'server'],
  READONLY: ['dashboard', 'channels', 'server'],
};

// Channel control actions: start/stop/pause/resume/halt/redeploy/deploy/
// undeploy/enable/disable. Mirrors developerAndAbove in server/middleware/rbac.js.
const CHANNEL_CONTROL_ROLES = [ROLES.SUPER_ADMIN, ROLES.DEVELOPER];

export function canAccessPage(role, page) {
  return PAGE_ACCESS[role]?.includes(page) ?? false;
}

export function canControlChannels(role) {
  return CHANNEL_CONTROL_ROLES.includes(role);
}
