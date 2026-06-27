const ROLE_ALIASES = new Map([
  ['superadmin', 'SUPER_ADMIN'],
  ['super-admin', 'SUPER_ADMIN'],
  ['super_admin', 'SUPER_ADMIN'],
  ['admin', 'ADMIN'],
  ['manager', 'MANAGER'],
  ['employee', 'EMPLOYEE'],
  ['student', 'STUDENT'],
  ['user', 'USER'],
  ['guest', 'GUEST'],
  ['analyst', 'MANAGER'],
  ['data-analyst', 'MANAGER'],
  ['data_analyst', 'MANAGER']
]);

export const roles = {
  guest: 'GUEST',
  user: 'USER',
  employee: 'EMPLOYEE',
  student: 'STUDENT',
  manager: 'MANAGER',
  admin: 'ADMIN',
  superAdmin: 'SUPER_ADMIN',
  dataAnalyst: 'MANAGER'
};

export function normalizeRole(role) {
  const cleaned = String(role || '').trim().toLowerCase();

  if (!cleaned) {
    return roles.guest;
  }

  return ROLE_ALIASES.get(cleaned) || cleaned.toUpperCase().replace(/\s+/g, '_');
}

export const rolePermissions = {
  [roles.guest]: ['view-public'],
  [roles.user]: ['generate-sql', 'view-history', 'own-data'],
  [roles.employee]: ['generate-sql', 'view-history', 'own-data'],
  [roles.student]: ['generate-sql', 'view-history'],
  [roles.manager]: ['generate-sql', 'view-history', 'explain-sql', 'manage-department'],
  [roles.admin]: ['generate-sql', 'view-history', 'explain-sql', 'manage-users', 'manage-schema'],
  [roles.superAdmin]: ['*']
};
