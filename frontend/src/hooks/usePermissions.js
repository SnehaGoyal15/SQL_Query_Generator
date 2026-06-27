import { normalizeRole, rolePermissions, roles } from '../constants/permissions.js';
import { useAuth } from './useAuth.js';

export function usePermissions() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role || roles.guest);
  const permissions = rolePermissions[role] || [];

  const can = (permission) => permissions.includes('*') || permissions.includes(permission);

  return {
    role,
    permissions,
    can
  };
}
