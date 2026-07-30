export const ROLES = Object.freeze({
  SUPER_ADMIN:   'SUPER_ADMIN',
  DEVELOPER:     'DEVELOPER',
  ADMINISTRATOR: 'ADMINISTRATOR',
  READONLY:      'READONLY',
});

export const PERMISSIONS = Object.freeze({

  SUPER_ADMIN: {
    pages: '*',
    canControlChannels:   true,
    canManageUsers:       true,
    canViewMessages:      true,
    canViewSettings:      true,
    canViewReports:       true,
    canViewLogs:          true,
    canSendMessages:      true,
    canViewChannelDetail: true,
  },

  DEVELOPER: {
    pages: [
      'dashboard',
      'channels',
      'channel-detail',
      'messages',
      'settings',
      'server',
      'alerts'
    ],
    canControlChannels:   true,
    canManageUsers:       false,
    canViewMessages:      true,
    canViewSettings:      false,
    canViewReports:       false,
    canViewLogs:          false,
    canSendMessages:      true,
    canViewChannelDetail: true,
  },

  ADMINISTRATOR: {
    pages: ['dashboard', 'channels'],
    canControlChannels:   false,
    canManageUsers:       false,
    canViewMessages:      false,
    canViewSettings:      false,
    canViewReports:       false,
    canViewLogs:          false,
    canSendMessages:      false,
    canViewChannelDetail: false,
  },

  READONLY: {
    pages: ['dashboard', 'channels'],
    canControlChannels:   false,
    canManageUsers:       false,
    canViewMessages:      false,
    canViewSettings:      false,
    canViewReports:       false,
    canViewLogs:          false,
    canSendMessages:      false,
    canViewChannelDetail: false,
  },

});

export function hasPageAccess(role, pageName) {
  if (!role || !PERMISSIONS[role]) return false;
  const pages = PERMISSIONS[role].pages;
  if (pages === '*') return true;
  return pages.includes(pageName.toLowerCase());
}

export function hasPermission(role, permissionKey) {
  if (!role || !PERMISSIONS[role]) return false;
  if (PERMISSIONS[role].pages === '*') return true;
  return PERMISSIONS[role][permissionKey] === true;
}
