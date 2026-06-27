import { generateSQLFromPrompt, generateAlternatives, explainSQL, inspectGeneratedSQL } from '../services/aiService.js';
import { validateSQL } from '../services/sqlValidationService.js';
import { inspectPrompt, inspectSQL, recordPermissionAudit } from '../services/securityGuardService.js';
import { optimizeQuery } from '../services/queryOptimizerService.js';
import { executeSQL } from '../services/sqlExecutionService.js';
import { normalizeSchemaCatalog } from '../services/queryInsightService.js';
import { parseSchema } from '../utils/schemaParser.js';
import DatabaseState from '../models/DatabaseState.js';

function trimText(value) {
  return String(value || '').trim();
}

function normalizeTableItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map(item => {
    if (typeof item === 'string') return { name: item, columns: [] };
    if (typeof item === 'object') {
      return {
        name: trimText(item.name || item.table || item.label || ''),
        columns: Array.isArray(item.columns) ? item.columns.map(c => trimText(c)).filter(Boolean) : []
      };
    }
    return null;
  }).filter(item => item?.name);
}

async function getWorkspaceState(userId, database = '') {
  const key = trimText(database).toLowerCase() || 'default';
  let state = await DatabaseState.findOne({ userId, databaseKey: key });

  if (!state) {
    state = await DatabaseState.findOne({ userId, databaseKey: 'default' });
  }

  if (!state) {
    state = new DatabaseState({
      userId,
      databaseKey: 'default',
      databaseName: database || 'default',
      tables: [],
      relationships: []
    });
    await state.save();
  }

  return state;
}

async function saveWorkspaceState(userId, databaseKey, data) {
  let state = await DatabaseState.findOne({ userId, databaseKey: databaseKey.toLowerCase() });

  if (!state) {
    state = new DatabaseState({
      userId,
      databaseKey: databaseKey.toLowerCase(),
      databaseName: databaseKey,
      tables: [],
      relationships: []
    });
  }

  state.tables = data.tables || [];
  state.relationships = data.relationships || [];
  state.databaseName = data.databaseName || databaseKey;
  state.updatedAt = new Date();

  await state.save();
  return state;
}

function buildWorkspaceContext(req) {
  const userId = req.user?.sub || req.user?.id || req.body?.userId || 'guest';
  const database = trimText(req.body?.database || req.body?.connection?.database || '');
  const schema = parseSchema(req.body?.schema || req.body?.tables || {});
  const tables = normalizeTableItems(schema.tables || req.body?.tables || []);

  return {
    userId,
    database,
    schema,
    tables,
    role: req.user?.role || 'GUEST'
  };
}

function mergeSchemaState(existing, incoming) {
  const tableMap = new Map();

  // Add existing tables
  for (const table of existing.tables || []) {
    if (table?.name) {
      tableMap.set(table.name.toLowerCase(), {
        name: table.name,
        columns: Array.isArray(table.columns) ? [...table.columns] : []
      });
    }
  }

  // Merge incoming tables
  for (const table of incoming.tables || []) {
    if (table?.name) {
      const key = table.name.toLowerCase();
      const existingTable = tableMap.get(key);
      if (existingTable) {
        const mergedColumns = new Set([...existingTable.columns, ...(table.columns || [])]);
        existingTable.columns = [...mergedColumns];
      } else {
        tableMap.set(key, {
          name: table.name,
          columns: Array.isArray(table.columns) ? [...table.columns] : []
        });
      }
    }
  }

  return {
    tables: [...tableMap.values()],
    relationships: []
  };
}

function extractTableNameFromStatement(statement) {
  const match = trimText(statement).match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"'[\]\w.]+)/i);
  return match?.[1] ? trimText(match[1]).replace(/[`"'[\]]/g, '') : '';
}

function extractColumnNamesFromStatement(statement) {
  const normalized = trimText(statement);
  const match = normalized.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"'[\]\w.]+\s*\(([\s\S]*?)\)\s*;?$/i);
  if (!match) return [];

  const body = match[1];
  const columns = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === ',' && depth === 0) {
      const trimmed = current.trim();
      if (trimmed && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(trimmed)) {
        const colName = trimmed.split(/\s+/)[0].replace(/[`"'[\]]/g, '').trim();
        if (colName) columns.push(colName);
      }
      current = '';
      continue;
    }
    current += char;
  }

  const trimmed = current.trim();
  if (trimmed && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(trimmed)) {
    const colName = trimmed.split(/\s+/)[0].replace(/[`"'[\]]/g, '').trim();
    if (colName) columns.push(colName);
  }

  return columns;
}

function parseCreateTableStatement(statement) {
  const tableName = extractTableNameFromStatement(statement);
  const columns = extractColumnNamesFromStatement(statement);
  return { name: tableName, columns };
}

function syncWorkspaceFromExecution(req, sql, executionResult) {
  const userId = req.user?.sub || req.user?.id || 'guest';
  const operation = String(executionResult?.operation || '').trim().toUpperCase();
  const statement = trimText(sql);
  const activeDatabase = trimText(executionResult?.activeDatabase || executionResult?.database || '');

  if (operation === 'CREATE' && /create\s+database/i.test(statement)) {
    return { databaseName: activeDatabase, tables: [], relationships: [] };
  }

  if (operation === 'USE') {
    return { databaseName: activeDatabase, tables: [], relationships: [] };
  }

  if (operation === 'CREATE' && /create\s+table/i.test(statement)) {
    const parsed = parseCreateTableStatement(statement);
    if (parsed.name) {
      return {
        databaseName: activeDatabase,
        tables: [{
          name: parsed.name,
          columns: parsed.columns || []
        }],
        relationships: []
      };
    }
  }

  return null;
}

export async function generateSql(req, res) {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    const dialect = req.body?.dialect || req.body?.databaseType || 'mysql';
    const context = buildWorkspaceContext(req);
    const inspection = inspectPrompt(prompt);

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: 'Prompt is required.'
      });
    }

    // Get persisted schema from database
    const workspace = await getWorkspaceState(context.userId, context.database);
    const schemaContext = {
      ...context,
      schema: workspace.tables.length ? { tables: workspace.tables } : context.schema,
      tables: workspace.tables.length ? workspace.tables : context.tables,
      database: workspace.databaseName || context.database
    };

    const generated = await generateSQLFromPrompt(prompt, {
      ...schemaContext,
      role: context.role,
      dialect
    });

    const refused = Boolean(generated.refused);
    const normalizedSql = String(generated.sql || '').trim();
    const validation = refused ? {
      valid: false,
      operation: generated.operation || 'REJECTED',
      warnings: [],
      issues: [generated.refusalReason || generated.explanation || 'Operation not allowed.']
    } : validateSQL(normalizedSql);
    const sqlSafety = refused ? {
      safe: false,
      warnings: [generated.refusalReason || 'Operation not allowed.']
    } : inspectSQL(normalizedSql);
    const optimized = refused ? {
      sql: normalizedSql,
      suggestions: [generated.refusalReason || 'Operation not allowed.']
    } : optimizeQuery(normalizedSql);
    const insights = inspectGeneratedSQL(refused ? '' : normalizedSql, schemaContext);

    await recordPermissionAudit({
      userId: req.user?.sub || req.user?.id || 'guest',
      action: 'sql.generate',
      resource: 'sql',
      allowed: !refused,
      metadata: {
        prompt,
        refused,
        refusalReason: generated.refusalReason || '',
        validation,
        securityWarnings: [...inspection.warnings, ...(sqlSafety.warnings || [])]
      }
    });

    return res.json({
      success: true,
      data: {
        prompt,
        generatedSQL: normalizedSql,
        explanation: generated.explanation,
        alternatives: generated.alternatives || [],
        analysis: generated.analysis || insights.analysis,
        tables: generated.tables || insights.tables || [],
        columns: generated.columns || insights.columns || [],
        estimatedColumns: generated.estimatedColumns ?? insights.estimatedColumns ?? null,
        impact: generated.impact || insights.impact || null,
        executionHints: generated.executionHints || insights.executionHints || [],
        schemaCatalog: generated.schemaCatalog || insights.schemaCatalog || [],
        relationships: generated.relationships || insights.relationships || [],
        database: generated.activeDatabase || generated.database || context.database || null,
        activeDatabase: generated.activeDatabase || generated.database || context.database || null,
        validation,
        security: {
          promptWarnings: inspection.warnings,
          sqlWarnings: sqlSafety.warnings
        },
        optimization: optimized,
        refused,
        refusalReason: generated.refusalReason || '',
        policy: generated.policy || null,
        provider: generated.provider || null,
        model: generated.model || null,
        dialect
      }
    });
  } catch (error) {
    console.error('[sqlController] generate error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to generate SQL.'
    });
  }
}

export function explainSql(req, res) {
  try {
    const sql = String(req.body?.sql || '').trim();
    const dialect = req.body?.dialect || req.body?.databaseType || 'mysql';
    const context = buildWorkspaceContext(req);

    if (!sql) {
      return res.status(400).json({
        success: false,
        message: 'SQL is required.'
      });
    }

    const insights = inspectGeneratedSQL(sql, { ...context, dialect });

    return res.json({
      success: true,
      data: {
        sql,
        explanation: explainSQL(sql, { ...context, dialect }),
        analysis: insights.analysis,
        tables: insights.tables,
        columns: insights.columns,
        impact: insights.impact,
        executionHints: insights.executionHints
      }
    });
  } catch (error) {
    console.error('[sqlController] explain error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to explain SQL.'
    });
  }
}

export function validateSql(req, res) {
  try {
    const sql = String(req.body?.sql || '').trim();

    if (!sql) {
      return res.status(400).json({
        success: false,
        message: 'SQL is required.'
      });
    }

    return res.json({
      success: true,
      data: validateSQL(sql)
    });
  } catch (error) {
    console.error('[sqlController] validate error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to validate SQL.'
    });
  }
}

export function generateAlternativesController(req, res) {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    const dialect = req.body?.dialect || req.body?.databaseType || 'mysql';
    const context = buildWorkspaceContext(req);

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: 'Prompt is required.'
      });
    }

    const alternatives = generateAlternatives(prompt, {
      ...context,
      role: context.role,
      dialect
    });

    return res.json({
      success: true,
      data: {
        prompt,
        alternatives: alternatives || [],
        refused: alternatives.length === 0,
        refusalReason: alternatives.length === 0 ? `${String(context.role || 'GUEST').toUpperCase()} is not allowed to generate alternatives for this request.` : ''
      }
    });
  } catch (error) {
    console.error('[sqlController] alternatives error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to generate alternatives.'
    });
  }
}

export async function executeSql(req, res) {
  try {
    const sql = String(req.body?.sql || '').trim();
    const dialect = req.body?.dialect || req.body?.databaseType || 'mysql';
    const connection = req.body?.connection || {};
    const confirm = Boolean(req.body?.confirm);
    const userId = req.user?.sub || req.user?.id || 'guest';

    if (!sql) {
      return res.status(400).json({
        success: false,
        message: 'SQL is required.'
      });
    }

    const context = buildWorkspaceContext(req);
    const validation = validateSQL(sql);
    const sqlSafety = inspectSQL(sql);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid SQL: ' + (validation.issues || []).join(', '),
        data: { validation, security: { sqlWarnings: sqlSafety.warnings } }
      });
    }

    const result = await executeSQL(sql, {
      dialect,
      connection,
      confirm
    });

    // Sync schema changes
    const schemaUpdate = syncWorkspaceFromExecution(req, sql, result);
    if (schemaUpdate) {
      const workspace = await getWorkspaceState(userId, result.activeDatabase || context.database);
      const merged = mergeSchemaState(workspace, schemaUpdate);
      await saveWorkspaceState(
        userId,
        result.activeDatabase || context.database || 'default',
        {
          databaseName: result.activeDatabase || context.database || 'default',
          tables: merged.tables,
          relationships: merged.relationships || []
        }
      );
    }

    const activeDatabase = result.activeDatabase || result.database || context.database || null;

    await recordPermissionAudit({
      userId: req.user?.sub || req.user?.id || 'guest',
      action: 'sql.execute',
      resource: 'sql',
      allowed: true,
      metadata: {
        sql,
        operation: result.operation,
        rowCount: result.rowCount,
        activeDatabase,
        executionStatus: result.executionStatus || 'success',
        executionTimeMs: result.executionTimeMs ?? null
      }
    });

    return res.json({
      success: true,
      data: {
        ...result,
        sql,
        database: activeDatabase,
        activeDatabase,
        currentDatabase: activeDatabase,
        validation,
        security: {
          sqlWarnings: sqlSafety.warnings
        }
      }
    });
  } catch (error) {
    console.error('[sqlController] execute error:', error);

    await recordPermissionAudit({
      userId: req.user?.sub || req.user?.id || 'guest',
      action: 'sql.execute',
      resource: 'sql',
      allowed: false,
      metadata: {
        sql: String(req.body?.sql || '').trim(),
        error: error?.message || 'Unable to execute SQL.'
      }
    });

    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to execute SQL.'
    });
  }
}