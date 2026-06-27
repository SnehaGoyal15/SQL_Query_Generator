import { normalizeRole, rolePermissions, roles } from '../config/permissions.js';

// Operation to permission mapping
const OPERATION_PERMISSIONS = {
  'SELECT': 'generate-sql',
  'INSERT': 'generate-sql',
  'UPDATE': 'generate-sql',
  'DELETE': 'generate-sql',
  'CREATE': 'manage-schema',
  'ALTER': 'manage-schema',
  'DROP': 'manage-schema',
  'USE': 'generate-sql'
};

const ALLOWED_OPERATIONS_BY_ROLE = {
  [roles.guest]: ['SELECT'],
  [roles.user]: ['SELECT', 'INSERT', 'UPDATE'],
  [roles.employee]: ['SELECT', 'INSERT', 'UPDATE'],
  [roles.student]: ['SELECT'],
  [roles.manager]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  [roles.admin]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER'],
  [roles.superAdmin]: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'USE']
};

const DANGEROUS_OPERATIONS = ['DROP', 'ALTER', 'DELETE'];

export function getPermissionsForRole(role) {
  const normalizedRole = normalizeRole(role);
  return rolePermissions[normalizedRole] || rolePermissions[roles.guest] || [];
}

export function hasPermission(role, permission) {
  const permissions = getPermissionsForRole(role);
  return permissions.includes('*') || permissions.includes(permission);
}

export function canPerformOperation(role, operation) {
  const normalizedRole = normalizeRole(role);
  const allowed = ALLOWED_OPERATIONS_BY_ROLE[normalizedRole] || ALLOWED_OPERATIONS_BY_ROLE[roles.guest];
  return allowed.includes(operation.toUpperCase());
}

export function isDangerousOperation(operation) {
  return DANGEROUS_OPERATIONS.includes(operation.toUpperCase());
}

export function getOperationRiskLevel(operation) {
  const op = operation.toUpperCase();
  if (op === 'SELECT') return 'low';
  if (op === 'INSERT' || op === 'UPDATE') return 'medium';
  if (op === 'DELETE' || op === 'ALTER') return 'high';
  if (op === 'DROP') return 'critical';
  return 'medium';
}

export function getRoleDescription(role) {
  const normalizedRole = normalizeRole(role);
  const descriptions = {
    [roles.guest]: 'Limited preview mode - SELECT only',
    [roles.user]: 'Standard user - SELECT, INSERT, UPDATE',
    [roles.employee]: 'Employee access - SELECT, INSERT, UPDATE',
    [roles.student]: 'Student access - SELECT only',
    [roles.manager]: 'Manager access - SELECT, INSERT, UPDATE, DELETE',
    [roles.admin]: 'Admin access - Full CRUD + schema management',
    [roles.superAdmin]: 'Super Admin - Full access including DROP'
  };
  return descriptions[normalizedRole] || 'Unknown role';
}

export function getOperationPermission(operation) {
  return OPERATION_PERMISSIONS[operation.toUpperCase()] || 'generate-sql';
}

export function checkOperationAllowed(role, operation, context = {}) {
  const normalizedRole = normalizeRole(role);
  const op = operation.toUpperCase();

  // Check if operation is allowed for this role
  if (!canPerformOperation(normalizedRole, op)) {
    return {
      allowed: false,
      reason: `${normalizedRole} is not allowed to perform ${op} operations. Allowed: ${ALLOWED_OPERATIONS_BY_ROLE[normalizedRole]?.join(', ') || 'SELECT only'}`
    };
  }

  // Additional checks for specific operations
  if (op === 'DROP') {
    if (normalizedRole !== roles.superAdmin) {
      return {
        allowed: false,
        reason: 'Only SUPER_ADMIN can perform DROP operations.'
      };
    }
  }

  if (op === 'ALTER') {
    if (![roles.admin, roles.superAdmin].includes(normalizedRole)) {
      return {
        allowed: false,
        reason: 'Only ADMIN and SUPER_ADMIN can perform ALTER operations.'
      };
    }
  }

  if (op === 'CREATE') {
    if (![roles.admin, roles.superAdmin].includes(normalizedRole)) {
      return {
        allowed: false,
        reason: 'Only ADMIN and SUPER_ADMIN can perform CREATE operations.'
      };
    }
  }

  return { allowed: true };
}