import { useAuth } from '../context/AuthContext.jsx';
import { ROLES, hasPageAccess, hasPermission } from '../config/permissions.js';

export function useRole() {
  const { role } = useAuth();

  function canAccess(page) {
    return hasPageAccess(role, page);
  }

  function canControl() {
    return hasPermission(role, 'canControlChannels');
  }

  function canManageUsers() {
    return hasPermission(role, 'canManageUsers');
  }

  function canViewMessages() {
    return hasPermission(role, 'canViewMessages');
  }

  function canViewSettings() {
    return hasPermission(role, 'canViewSettings');
  }

  function canSendMessages() {
    return hasPermission(role, 'canSendMessages');
  }

  function canViewChannelDetail() {
    return hasPermission(role, 'canViewChannelDetail');
  }

  function isSuperAdmin() {
    return role === ROLES.SUPER_ADMIN;
  }

  function isDeveloper() {
    return role === ROLES.DEVELOPER;
  }

  function isAdmin() {
    return role === ROLES.ADMINISTRATOR;
  }

  function isReadOnly() {
    return role === ROLES.READONLY;
  }

  return {
    role,
    ROLES,
    canAccess,
    canControl,
    canManageUsers,
    canViewMessages,
    canViewSettings,
    canSendMessages,
    canViewChannelDetail,
    isSuperAdmin,
    isDeveloper,
    isAdmin,
    isReadOnly,
  };
}
