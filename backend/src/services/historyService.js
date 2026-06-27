import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import QueryHistory from '../models/QueryHistory.js';

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function serializeHistory(doc) {
  if (!doc) return null;

  const value = typeof doc.toObject === 'function' ? doc.toObject() : doc;

  return {
    ...value,
    id: String(value.id || value._id || randomUUID()),
    _id: value._id ? String(value._id) : undefined
  };
}

export async function recordHistory(entry) {
  const payload = {
    userId: entry.userId || null,
    prompt: String(entry.prompt || ''),
    generatedSQL: String(entry.generatedSQL || ''),
    executedSQL: String(entry.executedSQL || ''),
    explanation: String(entry.explanation || ''),
    operationType: String(entry.operationType || 'SELECT'),
    executionStatus: String(entry.executionStatus || entry.status || 'draft'),
    executionTimeMs: Number.isFinite(Number(entry.executionTimeMs)) ? Number(entry.executionTimeMs) : null,
    executionSummary: String(entry.executionSummary || ''),
    database: String(entry.database || ''),
    dialect: String(entry.dialect || ''),
    status: String(entry.status || 'draft'),
    metadata: entry.metadata || {}
  };

  if (!isMongoReady()) {
    console.warn('[history] MongoDB not ready - history will not be saved');
    return null;
  }

  try {
    const saved = await QueryHistory.create(payload);
    return serializeHistory(saved);
  } catch (error) {
    console.error('[history] MongoDB save failed:', error?.message || error);
    throw new Error('Unable to save history: ' + (error?.message || 'unknown error'));
  }
}

export async function updateHistory(id, updates = {}) {
  if (!id) return null;

  if (!isMongoReady()) {
    console.warn('[history] MongoDB not ready - cannot update history');
    return null;
  }

  try {
    const existing = await QueryHistory.findById(id).lean();
    if (!existing) return null;

    const mergedMetadata = {
      ...(existing.metadata || {}),
      ...(updates.metadata || {})
    };

    const doc = await QueryHistory.findByIdAndUpdate(
      id,
      {
        $set: {
          ...updates,
          metadata: mergedMetadata
        }
      },
      { new: true }
    ).lean();

    return doc ? serializeHistory(doc) : null;
  } catch (error) {
    console.error('[history] MongoDB update failed:', error?.message || error);
    throw new Error('Unable to update history: ' + (error?.message || 'unknown error'));
  }
}

export async function listHistory({ userId = null } = {}) {
  if (!isMongoReady()) {
    console.warn('[history] MongoDB not ready - cannot list history');
    return [];
  }

  try {
    const query = userId ? { userId } : {};
    const items = await QueryHistory.find(query).sort({ createdAt: -1 }).limit(100).lean();
    return items.map(serializeHistory);
  } catch (error) {
    console.error('[history] MongoDB read failed:', error?.message || error);
    throw new Error('Unable to load history: ' + (error?.message || 'unknown error'));
  }
}

export async function getHistoryById(id) {
  if (!isMongoReady()) {
    console.warn('[history] MongoDB not ready - cannot get history item');
    return null;
  }

  try {
    const item = await QueryHistory.findById(id).lean();
    return item ? serializeHistory(item) : null;
  } catch (error) {
    console.error('[history] MongoDB item lookup failed:', error?.message || error);
    throw new Error('Unable to load history item: ' + (error?.message || 'unknown error'));
  }
}