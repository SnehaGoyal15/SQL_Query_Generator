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

// Role display names for UI
export const ROLE_LABELS = {
  [roles.guest]: 'Guest',
  [roles.user]: 'User',
  [roles.employee]: 'Employee',
  [roles.student]: 'Student',
  [roles.manager]: 'Manager',
  [roles.admin]: 'Admin',
  [roles.superAdmin]: 'Super Admin'
};

// Role descriptions for tooltips/help
export const ROLE_DESCRIPTIONS = {
  [roles.guest]: 'Limited preview mode - SELECT only',
  [roles.user]: 'Standard user - SELECT, INSERT, UPDATE',
  [roles.employee]: 'Employee access - SELECT, INSERT, UPDATE',
  [roles.student]: 'Student access - SELECT only',
  [roles.manager]: 'Manager access - SELECT, INSERT, UPDATE, DELETE',
  [roles.admin]: 'Admin access - Full CRUD + schema management',
  [roles.superAdmin]: 'Super Admin - Full access including DROP'
};

// Role permissions mapping
export const rolePermissions = {
  [roles.guest]: ['view-public'],
  [roles.user]: ['generate-sql', 'view-history', 'own-data'],
  [roles.employee]: ['generate-sql', 'view-history', 'own-data'],
  [roles.student]: ['generate-sql', 'view-history'],
  [roles.manager]: ['generate-sql', 'view-history', 'explain-sql', 'manage-department'],
  [roles.admin]: ['generate-sql', 'view-history', 'explain-sql', 'manage-users', 'manage-schema'],
  [roles.superAdmin]: ['*']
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

// Registration allowed roles (only USER and ADMIN)
export const REGISTRATION_ROLES = [
  { value: roles.user, label: ROLE_LABELS[roles.user] },
  { value: roles.admin, label: ROLE_LABELS[roles.admin] }
];

// All roles for admin management
export const ALL_ROLES = [
  { value: roles.user, label: ROLE_LABELS[roles.user] },
  { value: roles.student, label: ROLE_LABELS[roles.student] },
  { value: roles.employee, label: ROLE_LABELS[roles.employee] },
  { value: roles.manager, label: ROLE_LABELS[roles.manager] },
  { value: roles.admin, label: ROLE_LABELS[roles.admin] },
  { value: roles.superAdmin, label: ROLE_LABELS[roles.superAdmin] }
];

// Check if a role is allowed during registration
export function isValidRegistrationRole(role) {
  const normalized = normalizeRole(role);
  return normalized === roles.user || normalized === roles.admin;
}

// Check if a role has permission for an operation
export function canPerformOperation(role, operation) {
  const normalized = normalizeRole(role);
  const allowed = ROLE_OPERATIONS[normalized] || ROLE_OPERATIONS[roles.guest];
  return allowed.includes(operation.toUpperCase());
}

// Get all users with their role descriptions
export function getRoleInfo(role) {
  const normalized = normalizeRole(role);
  return {
    role: normalized,
    label: ROLE_LABELS[normalized] || normalized,
    description: ROLE_DESCRIPTIONS[normalized] || 'Unknown role',
    permissions: rolePermissions[normalized] || [],
    operations: ROLE_OPERATIONS[normalized] || []
  };
}