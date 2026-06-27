import { hasPermission } from '../services/permissionService.js';
import { normalizeRole } from '../config/permissions.js';

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    const role = normalizeRole(req.user?.role);
    const normalizedAllowedRoles = allowedRoles.map((item) => normalizeRole(item));

    if (normalizedAllowedRoles.length > 0 && !normalizedAllowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${allowedRoles.join(', ')}. Your role: ${role}`
      });
    }

    next();
  };
}

export function requirePermission(permission) {
  return (req, res, next) => {
    const role = normalizeRole(req.user?.role);

    if (!hasPermission(role, permission)) {
      return res.status(403).json({
        success: false,
        message: `Missing required permission: ${permission}`
      });
    }

    next();
  };
}

// Check if user has admin role
export function requireAdmin(req, res, next) {
  const role = normalizeRole(req.user?.role);
  if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Admin privileges required.'
    });
  }
  next();
}