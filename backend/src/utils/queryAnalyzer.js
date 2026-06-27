const SQL_KEYWORDS = new Set(['AS', 'AND', 'OR', 'ON', 'IN', 'IS', 'NOT', 'NULL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END']);

function normalizeSql(sql) {
  return String(sql || '').trim().replace(/\s+/g, ' ');
}

function upper(sql) {
  return normalizeSql(sql).toUpperCase();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function splitTopLevel(text) {
  const parts = [];
  let current = '';
  let depth = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === '(') {
      depth += 1;
    } else if (char === ')' && depth > 0) {
      depth -= 1;
    }

    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

function stripIdentifier(value) {
  return String(value || '')
    .replace(/[`"'[\]]/g, '')
    .trim();
}

function normalizeTableName(value) {
  return stripIdentifier(value).split(/\s+/)[0]?.replace(/^[^A-Za-z0-9_]+|[^A-Za-z0-9_]+$/g, '') || '';
}

function extractSection(sql, startPattern, stopPatterns = []) {
  const normalized = normalizeSql(sql);
  const upperText = normalized.toUpperCase();
  const startIndex = upperText.indexOf(startPattern.toUpperCase());

  if (startIndex === -1) {
    return '';
  }

  const afterStart = normalized.slice(startIndex + startPattern.length);
  const afterUpper = afterStart.toUpperCase();
  let endIndex = afterStart.length;

  for (const stopPattern of stopPatterns) {
    const stopIndex = afterUpper.indexOf(stopPattern.toUpperCase());
    if (stopIndex !== -1 && stopIndex < endIndex) {
      endIndex = stopIndex;
    }
  }

  return afterStart.slice(0, endIndex).trim();
}

function extractTablesFromClause(sql) {
  const normalized = normalizeSql(sql);
  const tables = [];
  const patterns = [
    /\bFROM\s+([`"\[\]\w.]+)(?:\s+(?:AS\s+)?([`"\[\]\w]+))?/gi,
    /\bJOIN\s+([`"\[\]\w.]+)(?:\s+(?:AS\s+)?([`"\[\]\w]+))?/gi,
    /^\s*UPDATE\s+([`"\[\]\w.]+)/i,
    /\bINTO\s+([`"\[\]\w.]+)/gi,
    /^\s*DELETE\s+FROM\s+([`"\[\]\w.]+)/i,
    /^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"\[\]\w.]+)/i,
    /^\s*ALTER\s+TABLE\s+([`"\[\]\w.]+)/i,
    /^\s*DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([`"\[\]\w.]+)/i
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(normalized)) !== null) {
      tables.push(normalizeTableName(match[1]));
    }
  }

  return unique(tables);
}

function extractColumns(selectClause) {
  const clause = String(selectClause || '').trim();

  if (!clause) {
    return [];
  }

  if (clause === '*') {
    return ['*'];
  }

  return splitTopLevel(clause)
    .map((item) => item.replace(/^\bDISTINCT\b\s+/i, '').trim())
    .filter(Boolean);
}

function extractCreateColumns(sql) {
  const normalized = normalizeSql(sql);
  const match = normalized.match(
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"\[\]\w.]+\s*\(([\s\S]*?)\)\s*;?$/i
  );

  if (!match) {
    return [];
  }

  return splitTopLevel(match[1])
    .filter((item) => item && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(item))
    .map((item) => stripIdentifier(item.split(/\s+/)[0]))
    .filter(Boolean);
}

function extractDatabaseTarget(sql) {
  const normalized = normalizeSql(sql);
  const match = normalized.match(
    /^(?:USE|CREATE\s+DATABASE(?:\s+IF\s+NOT\s+EXISTS)?|DROP\s+DATABASE(?:\s+IF\s+EXISTS)?)\s+([`"\[\]\w.-]+)/i
  );

  if (!match) {
    return '';
  }

  return stripIdentifier(match[1]);
}

function extractConditions(section) {
  const clause = String(section || '').trim();
  if (!clause) {
    return [];
  }

  return clause
    .split(/\s+AND\s+/i)
    .map((item) => item.trim())
    .filter(Boolean);
}

function extractClause(sql, keyword, stopKeywords) {
  return extractSection(sql, keyword, stopKeywords);
}

function extractLimit(sql) {
  const normalized = normalizeSql(sql);
  const match = normalized.match(/\bLIMIT\s+(\d+)/i);
  return match ? Number(match[1]) : null;
}

function extractOperation(sql) {
  const normalized = normalizeSql(sql);
  const upperText = normalized.toUpperCase();

  if (upperText.startsWith('WITH ')) {
    return 'SELECT';
  }

  if (upperText.startsWith('USE ')) {
    return 'USE';
  }

  if (upperText.startsWith('ALTER ')) {
    return 'ALTER';
  }

  if (upperText.startsWith('DROP ')) {
    return 'DROP';
  }

  if (upperText.startsWith('CREATE DATABASE')) {
    return 'CREATE';
  }

  return normalized.split(/\s+/)[0]?.toUpperCase() || 'UNKNOWN';
}

export function analyzeQuery(sql) {
  const normalized = normalizeSql(sql);
  const operation = extractOperation(normalized);
  const tables = extractTablesFromClause(normalized);
  const selectClause = operation === 'SELECT' ? extractClause(normalized, 'SELECT', ['FROM']) : '';
  const fromClause = extractClause(normalized, 'FROM', ['WHERE', 'GROUP BY', 'ORDER BY', 'LIMIT', 'HAVING']);
  const whereClause = extractClause(normalized, 'WHERE', ['GROUP BY', 'ORDER BY', 'LIMIT', 'HAVING']);
  const groupByClause = extractClause(normalized, 'GROUP BY', ['ORDER BY', 'LIMIT', 'HAVING']);
  const orderByClause = extractClause(normalized, 'ORDER BY', ['LIMIT']);
  const joins = [...normalized.matchAll(/\bJOIN\s+([`"\[\]\w.]+)/gi)].map((match) => normalizeTableName(match[1]));
  const columns = operation === 'CREATE' ? extractCreateColumns(normalized) : extractColumns(selectClause);
  const groupBy = groupByClause ? splitTopLevel(groupByClause) : [];
  const orderBy = orderByClause ? splitTopLevel(orderByClause) : [];
  const filters = extractConditions(whereClause);
  const limit = extractLimit(normalized);
  const database = extractDatabaseTarget(normalized);

  return {
    rawSql: normalized,
    operation,
    tables,
    database,
    columns,
    joins: unique(joins),
    filters,
    groupBy,
    orderBy,
    limit,
    selectClause,
    fromClause,
    whereClause,
    groupByClause,
    orderByClause,
    hasWhereClause: Boolean(whereClause),
    hasJoinClause: joins.length > 0,
    hasGroupBy: Boolean(groupByClause),
    hasOrderBy: Boolean(orderByClause)
  };
}

export function listReferencedIdentifiers(sql) {
  const analysis = analyzeQuery(sql);
  const identifiers = [
    ...analysis.tables,
    analysis.database,
    ...analysis.columns.map((item) => item.replace(/\bAS\b.*$/i, '').trim()),
    ...analysis.filters
  ];

  return unique(
    identifiers
      .flatMap((item) => String(item).match(/[A-Za-z_][A-Za-z0-9_.]*/g) || [])
      .filter((token) => !SQL_KEYWORDS.has(token.toUpperCase()))
  );
}
