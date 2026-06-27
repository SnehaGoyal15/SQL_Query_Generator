import { createOpenAIClient, resolveAIProvider } from '../config/openai.js';
import { buildQueryInsights, normalizeSchemaCatalog } from './queryInsightService.js';
import { analyzeQuery } from '../utils/queryAnalyzer.js';
import { parseSchema } from '../utils/schemaParser.js';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const NO_SCHEMA_MESSAGE = 'No schema found. Please create a database and at least one table using CREATE TABLE before generating queries.';

// ============================================
// ROLE-BASED OPERATION RESTRICTIONS
// ============================================
const ROLE_ALLOWED_OPERATIONS = {
  'GUEST': ['SELECT'],
  'USER': ['SELECT', 'INSERT', 'UPDATE'],
  'EMPLOYEE': ['SELECT', 'INSERT', 'UPDATE'],
  'STUDENT': ['SELECT'],
  'MANAGER': ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  'ADMIN': ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER'],
  'SUPER_ADMIN': ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'USE']
};

function isOperationAllowed(role, prompt) {
  const normalizedRole = String(role || 'GUEST').toUpperCase();
  const allowed = ROLE_ALLOWED_OPERATIONS[normalizedRole] || ROLE_ALLOWED_OPERATIONS['GUEST'];
  
  const lower = prompt.toLowerCase();
  let operation = 'SELECT';
  
  if (/\binsert\b|\badd\b|\bcreate new\b/.test(lower)) operation = 'INSERT';
  else if (/\bupdate\b|\bincrease\b|\bdecrease\b|\bset\b/.test(lower)) operation = 'UPDATE';
  else if (/\bdelete\b|\bremove\b|\bdrop\b/.test(lower)) operation = 'DELETE';
  else if (/\bcreate\s+table\b/.test(lower)) operation = 'CREATE';
  else if (/\balter\s+table\b/.test(lower)) operation = 'ALTER';
  else if (/\bdrop\s+table\b|\bdrop\s+database\b/.test(lower)) operation = 'DROP';
  else if (/\buse\s+(database\s+)?/.test(lower)) operation = 'USE';
  
  return {
    allowed: allowed.includes(operation),
    operation,
    allowedOperations: allowed
  };
}
// ============================================

function trimText(value) {
  return String(value || '').trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function normalizeSql(sql) {
  const trimmed = trimText(sql);
  return trimmed.endsWith(';') ? trimmed : `${trimmed};`;
}

function stripCodeFences(text) {
  const value = trimText(text);
  const fenced = value.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() || value;
}

function parseJsonMaybe(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;

  const text = stripCodeFences(String(value));
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function getSchemaDetails(context = {}) {
  const parsed = parseSchema(context.schema || context.tables);
  const tables = normalizeSchemaCatalog(parsed.tables);
  return {
    database: trimText(context.database || parsed.database || ''),
    tables,
    relationships: Array.isArray(parsed.relationships) ? parsed.relationships : []
  };
}

function hasSchema(context = {}) {
  return getSchemaDetails(context).tables.length > 0;
}

function isDatabaseControlPrompt(prompt) {
  const value = trimText(prompt).toLowerCase();
  return /\bcreate\s+database\b/.test(value) ||
         /\buse\s+(database\s+)?/.test(value) ||
         /\bdrop\s+database\b/.test(value) ||
         /\bcreate\s+table\b/.test(value);
}

function isCreateTablePrompt(prompt) {
  const value = trimText(prompt).toLowerCase();
  return /\bcreate\s+table\b/.test(value);
}

function getDialect(context = {}) {
  return String(context.dialect || context.databaseType || 'mysql').trim().toLowerCase() || 'mysql';
}

function normalizeIdentifier(value) {
  return String(value || '')
    .replace(/[`"'[\]]/g, '')
    .trim();
}

function findTableByPrompt(prompt, tables = []) {
  const value = trimText(prompt).toLowerCase();
  if (!tables.length) return null;

  const directMatch = tables.find((table) => value.includes(table.name.toLowerCase()));
  if (directMatch) return directMatch;

  const keywords = ['employee', 'student', 'customer', 'order', 'product', 'user', 'project', 'department'];
  for (const keyword of keywords) {
    if (value.includes(keyword)) {
      const match = tables.find((table) => table.name.toLowerCase().includes(keyword));
      if (match) return match;
    }
  }

  return tables[0] || null;
}

function getFirstColumn(table) {
  return Array.isArray(table?.columns) && table.columns.length ? table.columns[0] : null;
}

function pickColumn(table, preferredKeywords = []) {
  const columns = Array.isArray(table?.columns) ? table.columns : [];
  for (const keyword of preferredKeywords) {
    const match = columns.find((column) => String(column).toLowerCase().includes(String(keyword).toLowerCase()));
    if (match) return match;
  }
  return getFirstColumn(table);
}

function extractNumber(prompt, patterns = []) {
  const value = trimText(prompt);
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match?.[1]) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function buildOperationRefusalResponse(prompt, context, role, operationCheck) {
  const roleName = String(role || 'GUEST').toUpperCase();
  return {
    prompt: trimText(prompt),
    generatedSQL: '',
    sql: '',
    operation: operationCheck.operation,
    explanation: `${roleName} is not allowed to perform ${operationCheck.operation} operations. Allowed: ${operationCheck.allowedOperations.join(', ')}`,
    alternatives: [],
    tables: [],
    columns: [],
    estimatedColumns: 0,
    analysis: {
      rawSql: '',
      operation: operationCheck.operation,
      tables: [],
      columns: [],
      joins: [],
      filters: [],
      groupBy: [],
      orderBy: [],
      limit: null,
      selectClause: '',
      fromClause: '',
      whereClause: '',
      groupByClause: '',
      orderByClause: '',
      hasWhereClause: false,
      hasJoinClause: false,
      hasGroupBy: false,
      hasOrderBy: false
    },
    impact: {
      estimatedRows: 0,
      riskLevel: 'high',
      summary: `${roleName} is not allowed to perform ${operationCheck.operation} operations.`,
      predictionSource: 'policy'
    },
    executionHints: [`${roleName} can only perform: ${operationCheck.allowedOperations.join(', ')}`],
    schemaCatalog: [],
    relationships: [],
    database: context.database || null,
    activeDatabase: context.database || null,
    provider: 'system',
    model: 'role-enforcement',
    source: 'system',
    refused: true,
    refusalReason: `${roleName} is not allowed to perform ${operationCheck.operation} operations. Allowed: ${operationCheck.allowedOperations.join(', ')}`
  };
}

function buildNoSchemaResponse(prompt, context = {}) {
  return {
    prompt: trimText(prompt),
    generatedSQL: '',
    sql: '',
    operation: 'REJECTED',
    explanation: NO_SCHEMA_MESSAGE,
    alternatives: [],
    tables: [],
    columns: [],
    analysis: {
      rawSql: '',
      operation: 'REJECTED',
      tables: [],
      columns: [],
      joins: [],
      filters: [],
      groupBy: [],
      orderBy: [],
      limit: null,
      selectClause: '',
      fromClause: '',
      whereClause: '',
      groupByClause: '',
      orderByClause: '',
      hasWhereClause: false,
      hasJoinClause: false,
      hasGroupBy: false,
      hasOrderBy: false
    },
    impact: {
      estimatedRows: 0,
      riskLevel: 'high',
      summary: NO_SCHEMA_MESSAGE,
      predictionSource: 'policy'
    },
    executionHints: ['Please create tables first using CREATE TABLE statements.'],
    schemaCatalog: [],
    relationships: [],
    database: trimText(context.database || '') || null,
    activeDatabase: trimText(context.database || '') || null,
    provider: 'system',
    model: 'rejection',
    source: 'system',
    refused: true,
    refusalReason: NO_SCHEMA_MESSAGE
  };
}

function buildSchemaAwareSelectQuery(prompt, context = {}, schemaDetails) {
  const lower = trimText(prompt).toLowerCase();
  const tables = schemaDetails.tables;

  if (!tables.length) {
    if (isDatabaseControlPrompt(prompt) && !isCreateTablePrompt(prompt)) {
      return `CREATE DATABASE ${normalizeIdentifier(context.database || 'my_database')};`;
    }
    return NO_SCHEMA_MESSAGE;
  }

  const primaryTable = findTableByPrompt(prompt, tables);
  if (!primaryTable) {
    return `Cannot find a matching table in the schema. Available tables: ${tables.map(t => t.name).join(', ')}`;
  }

  const limit = extractNumber(prompt, [/top\s+(\d+)/i, /first\s+(\d+)/i, /limit\s+(\d+)/i]) || 10;
  const columns = Array.isArray(primaryTable.columns) && primaryTable.columns.length ? primaryTable.columns : ['*'];
  const selectColumns = columns.includes('*') ? ['*'] : columns.slice(0, 4);
  const numericColumn = pickColumn(primaryTable, ['amount', 'salary', 'total', 'price', 'score', 'cgpa', 'count', 'value']) || getFirstColumn(primaryTable);

  if (/count/i.test(lower)) {
    return `SELECT COUNT(*) AS total_rows\nFROM ${primaryTable.name};`;
  }

  if (/top\s+\d+|highest|largest|ordered by/i.test(lower)) {
    const orderColumn = numericColumn || getFirstColumn(primaryTable);
    return [
      `SELECT ${selectColumns.join(', ')}`,
      `FROM ${primaryTable.name}`,
      orderColumn ? `ORDER BY ${orderColumn} DESC` : null,
      `LIMIT ${limit}`
    ].filter(Boolean).join('\n');
  }

  if (/update/i.test(lower) || /increase/i.test(lower) || /set/i.test(lower)) {
    const updateColumn = pickColumn(primaryTable, ['salary', 'amount', 'status', 'name', 'count']) || getFirstColumn(primaryTable);
    const whereColumn = pickColumn(primaryTable, ['id', 'status', 'name']) || getFirstColumn(primaryTable);
    const whereValue = /id|count|amount|salary|price|score|cgpa/i.test(whereColumn || '') ? '1' : `'sample'`;
    const updateValue = /salary|amount|price|score|cgpa|count/i.test(updateColumn || '') ? `${updateColumn} * 1.10` : `'updated'`;
    return [
      `UPDATE ${primaryTable.name}`,
      `SET ${updateColumn} = ${updateValue}`,
      `WHERE ${whereColumn} = ${whereValue};`
    ].join('\n');
  }

  if (/insert|add new|new record/i.test(lower)) {
    const insertColumns = (Array.isArray(primaryTable.columns) ? primaryTable.columns : []).slice(0, 3);
    const safeColumns = insertColumns.length ? insertColumns : (getFirstColumn(primaryTable) ? [getFirstColumn(primaryTable)] : []);
    if (!safeColumns.length) return NO_SCHEMA_MESSAGE;
    const values = safeColumns.map((col, idx) => {
      const name = String(col).toLowerCase();
      if (/created_at|updated_at|date|time/.test(name)) return 'CURRENT_TIMESTAMP';
      if (/id|count|age|qty|quantity|total|score|cgpa|amount|price|salary|value|number/.test(name)) return String((idx + 1) * 10);
      return `'sample_${normalizeIdentifier(col)}'`;
    }).join(', ');
    return `INSERT INTO ${primaryTable.name} (${safeColumns.join(', ')})\nVALUES (${values});`;
  }

  if (/delete|remove/i.test(lower)) {
    const whereColumn = pickColumn(primaryTable, ['id', 'status', 'name']) || getFirstColumn(primaryTable);
    if (!whereColumn) return NO_SCHEMA_MESSAGE;
    const whereValue = /id|count|amount|salary|price|score|cgpa/i.test(whereColumn) ? '1' : `'sample'`;
    return `DELETE FROM ${primaryTable.name}\nWHERE ${whereColumn} = ${whereValue};`;
  }

  const projection = selectColumns.length ? selectColumns.join(', ') : '*';
  return `SELECT ${projection}\nFROM ${primaryTable.name}\nLIMIT ${limit};`;
}

function buildLocalDraft(prompt, context = {}) {
  const schemaDetails = getSchemaDetails(context);
  
  // ===== ROLE CHECK =====
  const role = context.role || 'GUEST';
  const operationCheck = isOperationAllowed(role, prompt);
  
  if (!operationCheck.allowed) {
    return buildOperationRefusalResponse(prompt, context, role, operationCheck);
  }
  // ===== END ROLE CHECK =====

  if (!schemaDetails.tables.length) {
    if (isCreateTablePrompt(prompt)) {
      const tableName = normalizeIdentifier(context.database || 'my_table');
      return {
        prompt: trimText(prompt),
        generatedSQL: `CREATE TABLE ${tableName} (\n  id INT PRIMARY KEY,\n  name VARCHAR(255),\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);`,
        sql: `CREATE TABLE ${tableName} (\n  id INT PRIMARY KEY,\n  name VARCHAR(255),\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);`,
        operation: 'CREATE',
        explanation: 'CREATE TABLE statement generated based on your request.',
        alternatives: [],
        tables: [],
        columns: ['id', 'name', 'created_at'],
        estimatedColumns: 3,
        analysis: { operation: 'CREATE', tables: [tableName] },
        impact: { estimatedRows: 0, riskLevel: 'low', summary: 'Creates a new table.' },
        executionHints: ['Review the table structure before executing.'],
        schemaCatalog: [],
        relationships: [],
        database: context.database || null,
        provider: 'heuristic',
        model: 'local-rules',
        source: 'heuristic',
        activeDatabase: context.database || null,
        refused: false
      };
    }

    if (isDatabaseControlPrompt(prompt)) {
      const dbName = normalizeIdentifier(context.database || 'my_database');
      const sql = `CREATE DATABASE ${dbName};`;
      return {
        prompt: trimText(prompt),
        generatedSQL: sql,
        sql: sql,
        operation: 'CREATE',
        explanation: `Creates the database "${dbName}".`,
        alternatives: [],
        tables: [],
        columns: [],
        estimatedColumns: 0,
        analysis: { operation: 'CREATE', database: dbName },
        impact: { estimatedRows: 0, riskLevel: 'low', summary: `Creates database "${dbName}".` },
        executionHints: ['Database created. Now you can create tables.'],
        schemaCatalog: [],
        relationships: [],
        database: dbName,
        provider: 'heuristic',
        model: 'local-rules',
        source: 'heuristic',
        activeDatabase: dbName,
        refused: false
      };
    }

    return buildNoSchemaResponse(prompt, context);
  }

  const sql = buildSchemaAwareSelectQuery(prompt, context, schemaDetails);

  if (sql === NO_SCHEMA_MESSAGE) {
    return buildNoSchemaResponse(prompt, context);
  }

  const normalizedSql = normalizeSql(sql);
  const insights = buildQueryInsights(normalizedSql, { ...context, schema: schemaDetails });
  const operation = insights.analysis.operation;

  return {
    prompt: trimText(prompt),
    generatedSQL: normalizedSql,
    sql: normalizedSql,
    operation,
    explanation: insights.explanation || 'Query generated based on your request.',
    alternatives: [{
      label: 'Primary draft',
      operation: operation,
      sql: normalizedSql
    }],
    tables: insights.tables || schemaDetails.tables,
    columns: insights.columns || [],
    estimatedColumns: insights.estimatedColumns || null,
    analysis: insights.analysis,
    impact: insights.impact || { estimatedRows: 0, riskLevel: 'low', summary: 'Query impact estimated.' },
    executionHints: insights.executionHints || [],
    schemaCatalog: insights.schemaCatalog || schemaDetails.tables,
    relationships: insights.relationships || [],
    database: insights.activeDatabase || context.database || null,
    provider: 'heuristic',
    model: 'local-rules',
    source: 'heuristic',
    activeDatabase: insights.activeDatabase || context.database || null,
    refused: false
  };
}

function normalizeAlternatives(alternatives, prompt, context, fallbackSql) {
  const localFallback = buildLocalDraft(prompt, context).alternatives || [];
  const source = Array.isArray(alternatives) && alternatives.length ? alternatives : localFallback;
  return source.slice(0, 3).map((item, index) => {
    if (typeof item === 'string') {
      return {
        label: index === 0 ? 'Primary draft' : `Alternative ${index + 1}`,
        operation: analyzeQuery(item).operation || 'SELECT',
        sql: normalizeSql(item)
      };
    }
    return {
      label: trimText(item?.label) || (index === 0 ? 'Primary draft' : `Alternative ${index + 1}`),
      operation: trimText(item?.operation).toUpperCase() || analyzeQuery(item?.sql || item?.generatedSQL || fallbackSql).operation || 'SELECT',
      sql: normalizeSql(item?.sql || item?.generatedSQL || fallbackSql)
    };
  });
}

function normalizeTables(tables, context = {}) {
  const catalog = getSchemaDetails(context).tables;
  const list = Array.isArray(tables) ? tables : [];
  if (!list.length) return catalog;

  const seen = new Set();
  return list.map((item) => {
    if (!item) return null;
    if (typeof item === 'string') {
      const match = catalog.find((entry) => entry.name.toLowerCase() === item.toLowerCase());
      return { name: match?.name || item, columns: match?.columns || [] };
    }
    if (typeof item === 'object') {
      return {
        name: trimText(item.name || item.table || item.label || ''),
        columns: Array.isArray(item.columns) ? item.columns : []
      };
    }
    return null;
  }).filter(item => item?.name).filter(item => {
    const key = item.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractStructuredText(payload) {
  if (!payload) return '';
  if (typeof payload === 'string') return payload;
  if (typeof payload.output_text === 'string') return payload.output_text;
  if (typeof payload.text === 'string') return payload.text;
  if (typeof payload.outputText === 'string') return payload.outputText;
  if (typeof payload.response?.output_text === 'string') return payload.response.output_text;
  if (typeof payload.candidates?.[0]?.content?.parts?.[0]?.text === 'string') {
    return payload.candidates[0].content.parts.map((part) => part.text || '').join('');
  }
  return '';
}

function normalizeFinalResult(rawPayload, prompt, context, sourceInfo, rawText = '') {
  const localDraft = buildLocalDraft(prompt, context);
  const payload = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};

  if (payload.refused || payload.rejected) {
    return {
      ...localDraft,
      refused: true,
      refusalReason: payload.refusalReason || payload.reason || payload.explanation || 'Request refused.',
      provider: sourceInfo?.provider || 'system',
      model: sourceInfo?.model || 'rejection',
      source: sourceInfo?.source || 'system'
    };
  }

  const generatedSQL = normalizeSql(payload.generatedSQL || payload.sql || payload.query || localDraft.generatedSQL);
  const insights = buildQueryInsights(generatedSQL, context);
  const operation = trimText(payload.operation).toUpperCase() || insights.analysis.operation || localDraft.operation;
  const explanation = trimText(payload.explanation) || insights.explanation || localDraft.explanation;
  const alternatives = normalizeAlternatives(payload.alternatives, prompt, context, generatedSQL);
  const tables = normalizeTables(payload.tables || insights.tables, context);
  const columns = unique([...(Array.isArray(payload.columns) ? payload.columns : []), ...insights.columns].map(v => trimText(v)));

  return {
    prompt: trimText(prompt),
    generatedSQL,
    sql: generatedSQL,
    operation,
    explanation,
    alternatives,
    tables,
    columns,
    estimatedColumns: insights.estimatedColumns || null,
    analysis: insights.analysis,
    impact: insights.impact || localDraft.impact || { estimatedRows: 0, riskLevel: 'low', summary: explanation },
    executionHints: insights.executionHints || [],
    schemaCatalog: insights.schemaCatalog || tables,
    relationships: insights.relationships || [],
    database: insights.activeDatabase || context.database || null,
    activeDatabase: insights.activeDatabase || context.database || null,
    provider: sourceInfo?.provider || 'heuristic',
    model: sourceInfo?.model || 'local-rules',
    source: sourceInfo?.source || 'heuristic',
    refused: false,
    rawText: rawText || null
  };
}

async function callGemini(prompt, context, providerInfo) {
  if (!providerInfo?.apiKey) return null;

  const schemaDetails = getSchemaDetails(context);
  const schemaCatalog = schemaDetails.tables;

  const systemPrompt = [
    'You are SQLGen AI, a SQL assistant that generates SQL based on the user\'s request.',
    '',
    `Database: ${context.database || 'unspecified'}`,
    `SQL dialect: ${getDialect(context)}`,
    '',
    'IMPORTANT RULES (MUST FOLLOW):',
    '1. ONLY use the tables and columns provided in the schema below.',
    '2. NEVER guess table or column names. If a table doesn\'t exist, refuse and explain why.',
    '3. Return JSON only. Do NOT use markdown fences.',
    '4. For SELECT queries, include a LIMIT clause unless the user explicitly asks for all rows.',
    '5. For write operations (INSERT, UPDATE, DELETE), include a WHERE clause when appropriate.',
    '',
    'Schema:',
    schemaCatalog.length ? schemaCatalog.map(t =>
      `- Table: ${t.name}\n  Columns: ${t.columns.length ? t.columns.join(', ') : 'not specified'}`
    ).join('\n') : 'No schema available. Only CREATE DATABASE and CREATE TABLE are allowed.',
    '',
    'Role: ' + String(context.role || 'GUEST').toUpperCase(),
    '',
    'Response must be JSON with this shape:',
    '{',
    '  "generatedSQL": "SQL statement",',
    '  "explanation": "Explanation of what the query does",',
    '  "operation": "SELECT|INSERT|UPDATE|DELETE|CREATE",',
    '  "alternatives": [{"label": "Alternative name", "operation": "SELECT", "sql": "..."}]',
    '  "tables": [{"name": "table_name", "columns": ["col1", "col2"]}]',
    '  "columns": ["col1", "col2"],',
    '  "impact": {"estimatedRows": 10, "riskLevel": "low", "summary": "..."}',
    '  "executionHints": ["Hint 1", "Hint 2"]',
    '}'
  ].join('\n');

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerInfo.apiKey}`
      },
      body: JSON.stringify({
        model: providerInfo.model || 'gemini-2.0-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: trimText(prompt) }
        ],
        temperature: 0.2,
        max_tokens: 1000,
        response_format: { type: 'json_object' }
      })
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const message = payload?.error?.message || payload?.message || `Gemini request failed with HTTP ${response.status}`;
      console.warn('[ai] Gemini API error:', message);
      return null;
    }

    const rawText = payload?.choices?.[0]?.message?.content || '';
    const parsed = parseJsonMaybe(rawText) || parseJsonMaybe(payload);

    if (parsed) {
      return {
        payload: parsed,
        rawText,
        provider: 'gemini',
        model: providerInfo.model || 'gemini-2.0-flash',
        source: 'gemini'
      };
    }

    return null;
  } catch (error) {
    console.warn('[ai] Gemini call failed:', error?.message || error);
    return null;
  }
}

async function callOpenAI(prompt, context, providerInfo) {
  const client = createOpenAIClient(providerInfo?.apiKey);
  if (!client) return null;

  const schemaDetails = getSchemaDetails(context);
  const schemaCatalog = schemaDetails.tables;

  const systemPrompt = [
    'You are SQLGen AI, a SQL assistant.',
    '',
    `Database: ${context.database || 'unspecified'}`,
    `SQL dialect: ${getDialect(context)}`,
    '',
    'RULES:',
    '1. ONLY use the tables and columns in the schema.',
    '2. NEVER guess table or column names.',
    '3. Return JSON only. No markdown fences.',
    '4. Include LIMIT for SELECT queries.',
    '5. Include WHERE for UPDATE/DELETE when appropriate.',
    '',
    'Schema:',
    schemaCatalog.length ? schemaCatalog.map(t =>
      `- ${t.name}: ${t.columns.length ? t.columns.join(', ') : 'columns not specified'}`
    ).join('\n') : 'No schema available. Only CREATE DATABASE and CREATE TABLE are allowed.',
    '',
    'Role: ' + String(context.role || 'GUEST').toUpperCase(),
    '',
    'Return JSON: { "generatedSQL", "explanation", "operation", "alternatives", "tables", "columns", "impact", "executionHints" }'
  ].join('\n');

  try {
    const completion = await client.chat.completions.create({
      model: providerInfo.model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: trimText(prompt) }
      ],
      temperature: 0.2,
      max_tokens: 1000,
      response_format: { type: 'json_object' }
    });

    const rawText = completion?.choices?.[0]?.message?.content || '';
    const parsed = parseJsonMaybe(rawText);

    if (parsed) {
      return {
        payload: parsed,
        rawText,
        provider: 'openai',
        model: providerInfo.model || 'gpt-4o-mini',
        source: 'openai'
      };
    }

    return null;
  } catch (error) {
    console.warn('[ai] OpenAI call failed:', error?.message || error);
    return null;
  }
}

async function tryAI(prompt, context) {
  const providerInfo = resolveAIProvider();
  if (!providerInfo) return null;

  if (providerInfo.provider === 'gemini') {
    return callGemini(prompt, context, providerInfo);
  }

  if (providerInfo.provider === 'openai') {
    return callOpenAI(prompt, context, providerInfo);
  }

  return null;
}

export async function generateSQLFromPrompt(prompt, context = {}) {
  const normalizedPrompt = trimText(prompt);

  if (!normalizedPrompt) {
    return buildLocalDraft(normalizedPrompt, context);
  }

  // ===== ROLE CHECK - ENFORCE BEFORE ANY GENERATION =====
  const role = context.role || 'GUEST';
  const operationCheck = isOperationAllowed(role, normalizedPrompt);
  
  if (!operationCheck.allowed) {
    return buildOperationRefusalResponse(normalizedPrompt, context, role, operationCheck);
  }
  // ===== END ROLE CHECK =====

  // Check if we have schema
  if (!hasSchema(context) && !isDatabaseControlPrompt(normalizedPrompt)) {
    return buildNoSchemaResponse(normalizedPrompt, context);
  }

  // Try AI first, fallback to local rules
  try {
    const aiResult = await tryAI(normalizedPrompt, {
      ...context,
      role: context.role || 'GUEST'
    });

    if (aiResult?.payload) {
      return normalizeFinalResult(aiResult.payload, normalizedPrompt, context, aiResult, aiResult.rawText);
    }
  } catch (error) {
    console.warn('[ai] generation failed:', error?.message || error);
  }

  // Fallback to local draft
  return buildLocalDraft(normalizedPrompt, context);
}

export function generateAlternatives(prompt, context = {}) {
  const normalizedPrompt = trimText(prompt);

  if (!normalizedPrompt) return [];

  // ===== ROLE CHECK FOR ALTERNATIVES =====
  const role = context.role || 'GUEST';
  const operationCheck = isOperationAllowed(role, normalizedPrompt);
  
  if (!operationCheck.allowed) {
    return [];
  }
  // ===== END ROLE CHECK =====

  if (!hasSchema(context) && !isDatabaseControlPrompt(normalizedPrompt)) {
    return [];
  }

  const draft = buildLocalDraft(normalizedPrompt, context);
  return draft.alternatives || [];
}

export function explainSQL(sql, context = {}) {
  const insights = buildQueryInsights(sql, context);
  return insights.explanation || `SQL query: ${trimText(sql)}`;
}

export function inspectGeneratedSQL(sql, context = {}) {
  return buildQueryInsights(sql, context);
}