import { decodeToken } from '../utils/generateToken.js';
import { normalizeRole } from '../config/permissions.js';

function getBearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

export function requireAuth(req, res, next) {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  const payload = decodeToken(token);

  if (!payload) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token.'
    });
  }

  // Ensure role is always set and normalized
  const role = normalizeRole(payload.role || 'GUEST');

  req.user = {
    ...payload,
    role,
    // Ensure sub is always set for user identification
    sub: payload.sub || payload.id || payload.userId || null
  };

  next();
}

export function optionalAuth(req, _res, next) {
  const token = getBearerToken(req);

  if (!token) {
    req.user = {
      role: 'GUEST',
      sub: null,
      isGuest: true
    };
    return next();
  }

  const payload = decodeToken(token);

  if (!payload) {
    req.user = {
      role: 'GUEST',
      sub: null,
      isGuest: true
    };
    return next();
  }

  const role = normalizeRole(payload.role || 'GUEST');

  req.user = {
    ...payload,
    role,
    sub: payload.sub || payload.id || payload.userId || null,
    isGuest: false
  };

  next();
}