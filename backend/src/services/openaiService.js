import { createAIClient } from '../config/openai.js';

function trimPrompt(prompt) {
  return String(prompt || '').trim();
}

function inferOperation(text) {
  const value = String(text || '').toLowerCase();

  if (value.includes('update')) return 'UPDATE';
  if (value.includes('insert')) return 'INSERT';
  if (value.includes('delete')) return 'DELETE';
  return 'SELECT';
}

function ensureTerminatedSql(sql) {
  const trimmed = trimPrompt(sql);
  if (!trimmed) {
    return 'SELECT 1;';
  }

  return trimmed.endsWith(';') ? trimmed : `${trimmed};`;
}

function normalizeListValue(value) {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => normalizeListValue(item))
      .filter(Boolean);
  }

  if (value && typeof value === 'object') {
    return [value.name || value.table || value.label || '']
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function extractTables(context = {}) {
  const collected = [
    ...normalizeListValue(context.tables),
    ...normalizeListValue(context.allowedTables)
  ];

  if (context.schema && typeof context.schema === 'object') {
    collected.push(...normalizeListValue(context.schema.tables));
  }

  if (!collected.length && typeof context.schema === 'object') {
    collected.push(...normalizeListValue(context.schema));
  }

  return [...new Set(collected)];
}

function buildDemoSql(prompt, context = {}) {
  const value = prompt.toLowerCase();
  const tables = extractTables(context).map((item) => item.toLowerCase());

  if (value.includes('employee') && value.includes('salary')) {
    return 'SELECT * FROM employees WHERE salary > 50000;';
  }

  if (value.includes('student') && value.includes('cgpa')) {
    return 'SELECT * FROM students ORDER BY cgpa DESC LIMIT 5;';
  }

  if (value.includes('customer') && value.includes('order')) {
    return 'SELECT c.customer_id, c.name, SUM(o.total_amount) AS total_spent\nFROM customers c\nJOIN orders o ON c.customer_id = o.customer_id\nGROUP BY c.customer_id, c.name;';
  }

  if (tables.some((table) => table.includes('employee'))) {
    return 'SELECT employee_id, name, salary\nFROM employees\nORDER BY salary DESC\nLIMIT 10;';
  }

  if (tables.some((table) => table.includes('student'))) {
    return 'SELECT student_id, name, cgpa\nFROM students\nORDER BY cgpa DESC\nLIMIT 10;';
  }

  if (value.includes('update')) {
    return "UPDATE employees SET salary = salary * 1.1 WHERE department = 'IT';";
  }

  return 'SELECT 1;';
}

function buildSystemPrompt(context = {}) {
  const tables = extractTables(context);
  const role = String(context.role || 'USER').toUpperCase();
  const database = String(context.database || context.schema || 'unspecified database');

  return [
    'You are SQLGen AI, a careful SQL assistant.',
    'Generate safe, executable SQL for the requested database context.',
    'Prefer read-only SELECT queries unless the user explicitly asks for a write operation.',
    'Use only the provided tables and role context.',
    'Return valid JSON only. Do not include markdown fences or extra commentary.',
    'The JSON object must contain: generatedSQL, explanation, operation, alternatives.',
    `Database: ${database}`,
    `Role: ${role}`,
    `Allowed tables: ${tables.length ? tables.join(', ') : 'not provided'}`
  ].join('\n');
}

function buildUserPrompt(prompt, context = {}) {
  const tables = extractTables(context);
  const role = String(context.role || 'USER').toUpperCase();
  const database = String(context.database || context.schema || 'unspecified database');
  const schemaLabel = typeof context.schema === 'string' ? context.schema : 'custom schema object';

  return [
    `Database name: ${database}`,
    `Schema reference: ${schemaLabel}`,
    `Role: ${role}`,
    `Tables in scope: ${tables.length ? tables.join(', ') : 'not provided'}`,
    '',
    'User request:',
    prompt,
    '',
    'Return JSON with this shape:',
    '{',
    '  "generatedSQL": "SQL statement",',
    '  "explanation": "short explanation",',
    '  "operation": "SELECT",',
    '  "alternatives": [',
    '    { "label": "Primary draft", "operation": "SELECT", "sql": "..." },',
    '    { "label": "Safer read-only variant", "operation": "SELECT", "sql": "..." }',
    '  ]',
    '}'
  ].join('\n');
}

function stripCodeFences(text) {
  const trimmed = trimPrompt(text);
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);

  if (fenced?.[1]) {
    return fenced[1].trim();
  }

  return trimmed;
}

function extractJsonPayload(text) {
  const content = stripCodeFences(text);

  try {
    return JSON.parse(content);
  } catch {
    const start = content.indexOf('{');
    const end = content.lastIndexOf('}');

    if (start !== -1 && end > start) {
      try {
        return JSON.parse(content.slice(start, end + 1));
      } catch {
        return null;
      }
    }
  }

  return null;
}

function buildReadOnlyVariant(prompt, context = {}) {
  const tables = extractTables(context);

  if (tables.length) {
    return `SELECT *\nFROM ${tables[0]}\nLIMIT 10;`;
  }

  const demoSql = buildDemoSql(prompt, context);
  if (/^select/i.test(demoSql)) {
    return demoSql;
  }

  return 'SELECT 1;';
}

function normalizeAlternative(item, fallbackOperation, fallbackSql, index, prompt, context) {
  if (typeof item === 'string') {
    return {
      label: index === 0 ? 'Primary draft' : `Alternative ${index + 1}`,
      operation: fallbackOperation,
      sql: ensureTerminatedSql(item)
    };
  }

  const sql = ensureTerminatedSql(
    item?.sql ||
      item?.generatedSQL ||
      item?.query ||
      (index === 0 ? fallbackSql : buildReadOnlyVariant(prompt, context))
  );

  return {
    label: String(item?.label || (index === 0 ? 'Primary draft' : `Alternative ${index + 1}`)).trim(),
    operation: String(item?.operation || fallbackOperation || 'SELECT').trim().toUpperCase() || 'SELECT',
    sql
  };
}

function buildAlternatives(primarySql, operation, prompt, context = {}) {
  const firstSql = ensureTerminatedSql(primarySql);
  const secondSql = buildReadOnlyVariant(prompt, context);

  return [
    {
      label: 'Primary draft',
      operation,
      sql: firstSql
    },
    {
      label: 'Safer read-only variant',
      operation: 'SELECT',
      sql: secondSql
    }
  ];
}

function buildFallbackGeneration(prompt, context = {}, provider = 'fallback', model = 'local-scaffold') {
  const normalizedPrompt = trimPrompt(prompt);
  const sql = ensureTerminatedSql(buildDemoSql(normalizedPrompt, context));
  const operation = inferOperation(sql);
  const alternatives = buildAlternatives(sql, operation, normalizedPrompt, context);

  return {
    prompt: normalizedPrompt,
    generatedSQL: sql,
    sql,
    operation,
    explanation: `Fallback SQL scaffold generated for "${normalizedPrompt || 'empty prompt'}".`,
    alternatives,
    tables: extractTables(context),
    provider,
    model
  };
}

function buildGenerationResult(rawPayload, prompt, context, providerInfo, rawText) {
  if (!rawPayload || typeof rawPayload !== 'object') {
    return buildFallbackGeneration(prompt, context, providerInfo?.provider || 'fallback', providerInfo?.model || 'local-scaffold');
  }

  const generatedSQL = ensureTerminatedSql(rawPayload.generatedSQL || rawPayload.sql || rawPayload.query || buildDemoSql(prompt, context));
  const operation = String(rawPayload.operation || inferOperation(generatedSQL)).trim().toUpperCase() || inferOperation(generatedSQL);
  const alternatives = Array.isArray(rawPayload.alternatives) && rawPayload.alternatives.length
    ? rawPayload.alternatives.map((item, index) => normalizeAlternative(item, operation, generatedSQL, index, prompt, context))
    : buildAlternatives(generatedSQL, operation, prompt, context);

  return {
    prompt: trimPrompt(prompt),
    generatedSQL,
    sql: generatedSQL,
    operation,
    explanation: trimPrompt(rawPayload.explanation) || `Generated by ${providerInfo.provider} (${providerInfo.model}).`,
    alternatives,
    tables: extractTables(context),
    provider: providerInfo.provider,
    model: providerInfo.model,
    rawText
  };
}

async function runGeneration(prompt, context = {}) {
  const normalizedPrompt = trimPrompt(prompt);
  const providerInfo = createAIClient();

  if (!providerInfo) {
    return buildFallbackGeneration(normalizedPrompt, context);
  }

  const completion = await providerInfo.client.chat.completions.create({
    model: providerInfo.model,
    messages: [
      {
        role: 'system',
        content: buildSystemPrompt(context)
      },
      {
        role: 'user',
        content: buildUserPrompt(normalizedPrompt, context)
      }
    ],
    temperature: 0.2,
    max_tokens: 900
  });

  const rawChoice = completion?.choices?.[0]?.message?.content || '';
  const rawText = Array.isArray(rawChoice)
    ? rawChoice
        .map((part) => part?.text || part?.content || '')
        .join('')
    : String(rawChoice || '');
  const parsed = extractJsonPayload(rawText);

  if (!parsed) {
    return buildFallbackGeneration(normalizedPrompt, context, providerInfo.provider, providerInfo.model);
  }

  return buildGenerationResult(parsed, normalizedPrompt, context, providerInfo, rawText);
}

export async function generateSQLFromPrompt(prompt, context = {}) {
  const normalizedPrompt = trimPrompt(prompt);

  if (!normalizedPrompt) {
    return buildFallbackGeneration(normalizedPrompt, context);
  }

  try {
    return await runGeneration(normalizedPrompt, context);
  } catch (error) {
    console.warn('[ai] generation failed:', error?.message || error);
    return buildFallbackGeneration(normalizedPrompt, context);
  }
}

export function generateAlternatives(prompt, context = {}) {
  const normalizedPrompt = trimPrompt(prompt);
  const sql = buildDemoSql(normalizedPrompt, context);
  const operation = inferOperation(sql);

  return buildAlternatives(sql, operation, normalizedPrompt, context);
}

export function explainSQL(sql) {
  const trimmed = trimPrompt(sql);

  if (!trimmed) {
    return 'No SQL provided to explain.';
  }

  return `This query returns a result based on the requested filters and joins. SQL received: ${trimmed}`;
}
