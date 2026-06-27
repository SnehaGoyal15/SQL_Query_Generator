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
  if (!cleaned) return roles.guest;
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

// Role display names
export const ROLE_LABELS = {
  [roles.guest]: 'Guest',
  [roles.user]: 'User',
  [roles.employee]: 'Employee',
  [roles.student]: 'Student',
  [roles.manager]: 'Manager',
  [roles.admin]: 'Admin',
  [roles.superAdmin]: 'Super Admin'
};

// Role descriptions
export const ROLE_DESCRIPTIONS = {
  [roles.guest]: 'Limited preview mode - SELECT only',
  [roles.user]: 'Standard user - SELECT, INSERT, UPDATE',
  [roles.employee]: 'Employee access - SELECT, INSERT, UPDATE',
  [roles.student]: 'Student access - SELECT only',
  [roles.manager]: 'Manager access - SELECT, INSERT, UPDATE, DELETE',
  [roles.admin]: 'Admin access - Full CRUD + schema management',
  [roles.superAdmin]: 'Super Admin - Full access including DROP'
};

// Operations allowed per role
export const ROLE_OPERATIONS = {
  [roles.guest]: ['SELECT'],
  [roles.user]: ['SELECT', 'INSERT', 'UPDATE'],
  [roles.employee]: ['SELECT', 'INSERT', 'UPDATE'],
  [roles.student]: ['SELECT'],
  [roles.manager]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  [roles.admin]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER'],
  [roles.superAdmin]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'USE']
};

// Allowed registration roles
export const ALLOWED_REGISTRATION_ROLES = [roles.user, roles.admin];