function stripIdentifier(value) {
  return String(value || '')
    .replace(/[`"'[\]]/g, '')
    .trim();
}

function normalizeTableName(value) {
  const cleaned = stripIdentifier(value);
  if (!cleaned) {
    return '';
  }

  const parts = cleaned.split('.');
  return stripIdentifier(parts[parts.length - 1]);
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

function tryParseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeColumns(columns) {
  if (!Array.isArray(columns)) {
    return [];
  }

  return [...new Set(columns.map((column) => String(column || '').trim()).filter(Boolean))];
}

function splitColumnList(value) {
  return String(value || '')
    .split(',')
    .map((item) => normalizeTableName(item))
    .filter(Boolean);
}

export function extractDatabaseName(statement) {
  const normalized = String(statement || '').trim();

  if (!normalized) {
    return '';
  }

  const createMatch = normalized.match(/CREATE\s+DATABASE(?:\s+IF\s+NOT\s+EXISTS)?\s+([`"[\]\w.-]+)/i);
  if (createMatch?.[1]) {
    return normalizeTableName(createMatch[1]);
  }

  const useMatch = normalized.match(/USE\s+([`"[\]\w.-]+)/i);
  if (useMatch?.[1]) {
    return normalizeTableName(useMatch[1]);
  }

  return '';
}

function parseRelationships(statement, tableName) {
  const normalized = String(statement || '').trim();

  if (!normalized) {
    return [];
  }

  const relationships = [];
  const relationRegex = /FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"[\]\w.]+)\s*\(([^)]+)\)/gi;
  let match;

  while ((match = relationRegex.exec(normalized))) {
    relationships.push({
      fromTable: tableName,
      fromColumns: splitColumnList(match[1]),
      toTable: normalizeTableName(match[2]),
      toColumns: splitColumnList(match[3]),
      rawSql: normalized
    });
  }

  return relationships;
}

function parseCreateTableStatement(statement) {
  const normalized = String(statement || '').trim();
  const match = normalized.match(
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"[\]\w.]+)\s*\(([\s\S]*)\)\s*;?$/i
  );

  if (!match) {
    return null;
  }

  const tableName = normalizeTableName(match[1]);
  const body = String(match[2] || '').trim();

  if (!tableName) {
    return null;
  }

  const columns = splitTopLevel(body)
    .filter((item) => item && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(item))
    .map((item) => normalizeTableName(item.split(/\s+/)[0]))
    .filter(Boolean);

  return {
    name: tableName,
    columns: normalizeColumns(columns),
    relationships: parseRelationships(normalized, tableName),
    rawSql: normalized
  };
}

function parseCreateTableSql(schemaText) {
  const source = String(schemaText || '').trim();
  if (!source) {
    return [];
  }

  const statements = source.match(/CREATE\s+TABLE[\s\S]*?\)\s*;?/gi) || [];
  const candidates = statements.length ? statements : [source];

  return candidates.map(parseCreateTableStatement).filter(Boolean);
}

function normalizeEntry(entry) {
  if (!entry) {
    return null;
  }

  if (typeof entry === 'string') {
    return {
      name: normalizeTableName(entry),
      columns: []
    };
  }

  if (typeof entry === 'object') {
    return {
      name: normalizeTableName(entry.name || entry.table || entry.label || ''),
      columns: normalizeColumns(entry.columns || entry.attributes || [])
    };
  }

  return null;
}

export function parseSchema(schema) {
  if (!schema) {
    return {
      database: '',
      tables: [],
      relationships: []
    };
  }

  if (typeof schema === 'string') {
    const text = schema.trim();

    if (!text) {
      return {
        database: '',
        tables: [],
        relationships: []
      };
    }

    const parsedJson = tryParseJson(text);
    if (parsedJson) {
      return parseSchema(parsedJson);
    }

    const statements = text
      .split(/;\s*(?=CREATE\s+TABLE|CREATE\s+DATABASE|USE\s+)/i)
      .map((item) => item.trim())
      .filter(Boolean);

    const tables = parseCreateTableSql(text);
    const relationships = tables.flatMap((table) => Array.isArray(table.relationships) ? table.relationships : []);
    const database = statements.reduce((currentDatabase, statement) => extractDatabaseName(statement) || currentDatabase, '');

    return {
      database,
      tables,
      relationships
    };
  }

  if (Array.isArray(schema)) {
    return {
      database: '',
      tables: schema.map(normalizeEntry).filter((item) => item?.name),
      relationships: []
    };
  }

  if (typeof schema !== 'object') {
    return {
      database: '',
      tables: [],
      relationships: []
    };
  }

  if (typeof schema.sql === 'string' || typeof schema.ddl === 'string' || typeof schema.schema === 'string') {
    const parsed = parseSchema(schema.sql || schema.ddl || schema.schema);
    return {
      database: normalizeTableName(schema.database || schema.activeDatabase || parsed.database || ''),
      tables: parsed.tables,
      relationships: parsed.relationships
    };
  }

  if (Array.isArray(schema.tables)) {
    const parsedTables = schema.tables.map(normalizeEntry).filter((item) => item?.name);
    const relationships = Array.isArray(schema.relationships)
      ? schema.relationships.map((item) => ({
          fromTable: normalizeTableName(item.fromTable || item.sourceTable || item.table || ''),
          fromColumns: normalizeColumns(item.fromColumns || item.sourceColumns || item.columns || []),
          toTable: normalizeTableName(item.toTable || item.targetTable || item.referenceTable || ''),
          toColumns: normalizeColumns(item.toColumns || item.targetColumns || item.references || []),
          rawSql: String(item.rawSql || '').trim()
        })).filter((item) => item.fromTable || item.toTable)
      : [];

    return {
      database: normalizeTableName(schema.database || schema.activeDatabase || ''),
      tables: parsedTables,
      relationships
    };
  }

  if (schema.tables && typeof schema.tables === 'object') {
    return {
      database: normalizeTableName(schema.database || schema.activeDatabase || ''),
      tables: Object.entries(schema.tables).map(([name, columns]) => ({
        name: normalizeTableName(name),
        columns: normalizeColumns(columns)
      })),
      relationships: []
    };
  }

  return {
    database: normalizeTableName(schema.database || schema.activeDatabase || ''),
    tables: Object.entries(schema)
      .map(([name, columns]) => ({
        name: normalizeTableName(name),
        columns: normalizeColumns(columns)
      }))
      .filter((item) => item.name),
    relationships: Array.isArray(schema.relationships) ? schema.relationships : []
  };
}
