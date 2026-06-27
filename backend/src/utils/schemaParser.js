function stripIdentifier(value) {
  return String(value || '')
    .replace(/[`"'[\]]/g, '')
    .trim();
}

function normalizeTableName(value) {
  const cleaned = stripIdentifier(value);
  if (!cleaned) return '';
  const parts = cleaned.split('.');
  return stripIdentifier(parts[parts.length - 1]);
}

function tryParseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeColumns(columns) {
  if (!Array.isArray(columns)) return [];
  return [...new Set(columns.map((column) => String(column || '').trim()).filter(Boolean))];
}

export function extractDatabaseName(statement) {
  const normalized = String(statement || '').trim();
  if (!normalized) return '';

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

// ===== SIMPLER: Extract columns by splitting on comma at the top level =====
function parseCreateTableStatement(statement) {
  const normalized = String(statement || '').trim();
  
  const match = normalized.match(
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"[\]\w.]+)\s*\(([\s\S]*?)\)\s*;?$/i
  );

  if (!match) {
    return null;
  }

  const tableName = normalizeTableName(match[1]);
  const body = String(match[2] || '').trim();

  if (!tableName) {
    return null;
  }

  // ===== SIMPLE APPROACH: Find all column names using regex =====
  // Match patterns like: `id INT`, `name VARCHAR(255)`, `salary DECIMAL(10,2)`
  // The column name is the first word before any space, (, or comma
  const columnRegex = /(?:^|,)\s*([`"']?)([a-zA-Z_][a-zA-Z0-9_]*)\1\s+(?:[a-zA-Z_][a-zA-Z0-9_()]*\s*\([^)]*\)|[a-zA-Z_][a-zA-Z0-9_()]*)/gi;
  const columns = [];
  let colMatch;
  
  // Reset regex and find all matches
  const regex = /(?:^|,)\s*([`"']?)([a-zA-Z_][a-zA-Z0-9_]*)\1\s+(?:[a-zA-Z_][a-zA-Z0-9_()]*\s*\([^)]*\)|[a-zA-Z_][a-zA-Z0-9_()]*)/gi;
  while ((colMatch = regex.exec(body)) !== null) {
    columns.push(colMatch[2]);
  }

  // If no columns found with the above method, try a simpler approach
  if (columns.length === 0) {
    // Split by comma and extract the first word of each part
    const parts = body.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      // Skip constraints
      if (/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(trimmed)) {
        continue;
      }
      // Extract the first word (column name)
      const nameMatch = trimmed.match(/^[`"']?([a-zA-Z_][a-zA-Z0-9_]*)[`"']?/);
      if (nameMatch) {
        columns.push(nameMatch[1]);
      }
    }
  }

  return {
    name: tableName,
    columns: normalizeColumns(columns),
    rawSql: normalized
  };
}

function parseCreateTableSql(schemaText) {
  const source = String(schemaText || '').trim();
  if (!source) return [];

  const statements = source.match(/CREATE\s+TABLE[\s\S]*?\)\s*;?/gi) || [];
  const candidates = statements.length ? statements : [source];

  return candidates.map(parseCreateTableStatement).filter(Boolean);
}

function normalizeEntry(entry) {
  if (!entry) return null;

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

    const tables = parseCreateTableSql(text);
    const database = extractDatabaseName(text) || '';
    
    return {
      database,
      tables,
      relationships: []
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
      relationships: parsed.relationships || []
    };
  }

  if (Array.isArray(schema.tables)) {
    const parsedTables = schema.tables.map(normalizeEntry).filter((item) => item?.name);
    return {
      database: normalizeTableName(schema.database || schema.activeDatabase || ''),
      tables: parsedTables,
      relationships: []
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
    relationships: []
  };
}