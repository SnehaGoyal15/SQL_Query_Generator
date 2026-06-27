// Role definitions - centralized for consistency
export const ROLES = {
  GUEST: 'GUEST',
  USER: 'USER',
  EMPLOYEE: 'EMPLOYEE',
  STUDENT: 'STUDENT',
  MANAGER: 'MANAGER',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN'
};

// Role hierarchy (higher number = more permissions)
export const ROLE_HIERARCHY = {
  [ROLES.GUEST]: 0,
  [ROLES.USER]: 1,
  [ROLES.EMPLOYEE]: 1,
  [ROLES.STUDENT]: 1,
  [ROLES.MANAGER]: 2,
  [ROLES.ADMIN]: 3,
  [ROLES.SUPER_ADMIN]: 4
};

// What each role can do
export const ROLE_OPERATIONS = {
  [ROLES.GUEST]: ['SELECT'],
  [ROLES.USER]: ['SELECT', 'INSERT', 'UPDATE'],
  [ROLES.EMPLOYEE]: ['SELECT', 'INSERT', 'UPDATE'],
  [ROLES.STUDENT]: ['SELECT'],
  [ROLES.MANAGER]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  [ROLES.ADMIN]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER'],
  [ROLES.SUPER_ADMIN]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'USE']
};

// Role display names
export const ROLE_LABELS = {
  [ROLES.GUEST]: 'Guest',
  [ROLES.USER]: 'User',
  [ROLES.EMPLOYEE]: 'Employee',
  [ROLES.STUDENT]: 'Student',
  [ROLES.MANAGER]: 'Manager',
  [ROLES.ADMIN]: 'Admin',
  [ROLES.SUPER_ADMIN]: 'Super Admin'
};

// Role descriptions
export const ROLE_DESCRIPTIONS = {
  [ROLES.GUEST]: 'Limited preview mode - SELECT only',
  [ROLES.USER]: 'Standard user - SELECT, INSERT, UPDATE',
  [ROLES.EMPLOYEE]: 'Employee access - SELECT, INSERT, UPDATE',
  [ROLES.STUDENT]: 'Student access - SELECT only',
  [ROLES.MANAGER]: 'Manager access - SELECT, INSERT, UPDATE, DELETE',
  [ROLES.ADMIN]: 'Admin access - Full CRUD + schema management',
  [ROLES.SUPER_ADMIN]: 'Super Admin - Full access including DROP'
};