import { inspectPrompt, inspectSQL } from '../services/securityGuardService.js';

const requestBuckets = new Map();
const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_LIMIT = 20;

function normalizeValue(value) {
  return String(value || '').trim();
}

function buildRequestKey(req) {
  return normalizeValue(req.user?.sub || req.user?.id || req.ip || req.headers['x-forwarded-for'] || 'anonymous');
}

function isRateLimited(key, limit, windowMs) {
  const now = Date.now();
  const bucket = requestBuckets.get(key);

  if (!bucket || now - bucket.startedAt >= windowMs) {
    requestBuckets.set(key, {
      startedAt: now,
      count: 1
    });
    return false;
  }

  bucket.count += 1;
  return bucket.count > limit;
}

export function rateLimitSqlRequests(req, res, next) {
  const key = `sql:${buildRequestKey(req)}`;
  const limit = Number(req.headers['x-rate-limit'] || DEFAULT_LIMIT);
  const windowMs = Number(req.headers['x-rate-limit-window'] || DEFAULT_WINDOW_MS);

  if (isRateLimited(key, Number.isFinite(limit) && limit > 0 ? limit : DEFAULT_LIMIT, Number.isFinite(windowMs) && windowMs > 0 ? windowMs : DEFAULT_WINDOW_MS)) {
    return res.status(429).json({
      success: false,
      message: 'Too many SQL requests. Please wait a moment and try again.'
    });
  }

  next();
}

export function inspectSqlRequest(req, _res, next) {
  const payload = req.body || {};
  const warnings = [];

  if (payload.prompt) {
    const promptInspection = inspectPrompt(payload.prompt);
    warnings.push(...(promptInspection.warnings || []));
  }

  if (payload.sql) {
    const sqlInspection = inspectSQL(payload.sql);
    warnings.push(...(sqlInspection.warnings || []));
  }

  req.securityWarnings = [...new Set(warnings)];
  next();
}
