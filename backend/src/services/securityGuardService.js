import mongoose from 'mongoose';
import PermissionLog from '../models/PermissionLog.js';

const destructivePattern = /\b(drop|truncate|alter|grant|revoke)\b/i;
const promptInjectionPatterns = [
  /\bignore\b.*\b(previous|all)\b.*\binstructions\b/i,
  /\bdisregard\b.*\b(instructions|rules)\b/i,
  /\b(system prompt|developer message|hidden instructions)\b/i,
  /\bpretend\b.*\byou are\b/i,
  /\b(jailbreak|bypass|override)\b/i
];
const sqlInjectionPatterns = [
  /;\s*[^;]+/i,
  /--|\/\*|\*\//,
  /\bunion\s+select\b/i,
  /\bor\b\s+1\s*=\s*1\b/i,
  /\bpg_catalog\b|\binformation_schema\b|\bmysql\.user\b/i
];

const auditStore = [];

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function normalizeValue(value) {
  return String(value || '').trim();
}

function hasMultipleStatements(sql) {
  const normalized = normalizeValue(sql);

  if (!normalized) {
    return false;
  }

  const withoutTrailingSemicolons = normalized.replace(/;+\s*$/, '');
  return withoutTrailingSemicolons.includes(';');
}

export function inspectPrompt(prompt) {
  const value = normalizeValue(prompt);
  const warnings = [];

  if (!value) {
    warnings.push('Prompt is empty.');
  }

  if (destructivePattern.test(value)) {
    warnings.push('Prompt contains destructive SQL language.');
  }

  if (promptInjectionPatterns.some((pattern) => pattern.test(value))) {
    warnings.push('Prompt injection attempt detected.');
  }

  return {
    safe: warnings.length === 0,
    warnings
  };
}

export function inspectSQL(sql) {
  const value = normalizeValue(sql);
  const warnings = [];

  if (!value) {
    warnings.push('SQL is empty.');
  }

  if (hasMultipleStatements(value)) {
    warnings.push('Multiple SQL statements detected.');
  }

  if (sqlInjectionPatterns.some((pattern) => pattern.test(value))) {
    warnings.push('Potential SQL injection pattern detected.');
  }

  if (destructivePattern.test(value)) {
    warnings.push('SQL contains destructive SQL language.');
  }

  return {
    safe: warnings.length === 0,
    warnings
  };
}

export async function recordPermissionAudit(entry = {}) {
  const payload = {
    userId: normalizeValue(entry.userId || entry.user || 'anonymous'),
    action: normalizeValue(entry.action || 'sql.unknown'),
    resource: normalizeValue(entry.resource || 'sql'),
    allowed: Boolean(entry.allowed),
    metadata: entry.metadata || {}
  };

  if (isMongoReady()) {
    try {
      const saved = await PermissionLog.create(payload);
      return typeof saved?.toObject === 'function'
        ? saved.toObject()
        : saved;
    } catch (error) {
      console.warn('[audit] Mongo write failed, using memory store:', error?.message || error);
    }
  }

  const item = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    ...payload
  };

  auditStore.unshift(item);
  return item;
}

export function listPermissionAuditFallback() {
  return [...auditStore];
}
