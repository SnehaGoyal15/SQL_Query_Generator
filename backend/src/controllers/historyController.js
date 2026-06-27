import { listHistory, getHistoryById, recordHistory, updateHistory } from '../services/historyService.js';

export async function getHistory(req, res) {
  try {
    const items = await listHistory({
      userId: req.user?.sub || req.user?.id || null
    });

    return res.json({
      success: true,
      data: items
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to load history.'
    });
  }
}

export async function createHistoryEntry(req, res) {
  try {
    const entry = await recordHistory({
      prompt: String(req.body?.prompt || ''),
      generatedSQL: String(req.body?.generatedSQL || ''),
      executedSQL: String(req.body?.executedSQL || ''),
      explanation: String(req.body?.explanation || ''),
      operationType: String(req.body?.operationType || 'SELECT'),
      executionStatus: String(req.body?.executionStatus || req.body?.status || 'draft'),
      executionTimeMs: req.body?.executionTimeMs ?? null,
      executionSummary: String(req.body?.executionSummary || ''),
      database: String(req.body?.database || ''),
      dialect: String(req.body?.dialect || ''),
      userId: req.user?.sub || req.user?.id || null,
      metadata: req.body?.metadata || {}
    });

    return res.status(201).json({
      success: true,
      data: entry
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to save history entry.'
    });
  }
}

export async function patchHistoryEntry(req, res) {
  try {
    const item = await updateHistory(req.params.id, {
      executedSQL: String(req.body?.executedSQL || ''),
      executionStatus: String(req.body?.executionStatus || ''),
      executionTimeMs: req.body?.executionTimeMs ?? null,
      executionSummary: String(req.body?.executionSummary || ''),
      database: String(req.body?.database || ''),
      dialect: String(req.body?.dialect || ''),
      status: String(req.body?.status || req.body?.executionStatus || 'draft'),
      metadata: req.body?.metadata || {}
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'History item not found.'
      });
    }

    return res.json({
      success: true,
      data: item
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to update history entry.'
    });
  }
}

export async function getHistoryItem(req, res) {
  try {
    const item = await getHistoryById(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'History item not found.'
      });
    }

    return res.json({
      success: true,
      data: item
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to load history item.'
    });
  }
}
