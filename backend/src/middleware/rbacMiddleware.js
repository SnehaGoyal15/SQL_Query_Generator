import { hasPermission } from '../services/permissionService.js';
import { normalizeRole } from '../config/permissions.js';

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    const role = normalizeRole(req.user?.role);
    const normalizedAllowedRoles = allowedRoles.map((item) => normalizeRole(item));

    if (normalizedAllowedRoles.length > 0 && !normalizedAllowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have access to this resource.'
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
        message: 'Missing required permission.'
      });
    }

    next();
  };
}
