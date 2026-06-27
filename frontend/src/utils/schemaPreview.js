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

  const columns = splitTopLevel(body)
    .filter((item) => item && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(item))
    .map((item) => normalizeTableName(item.split(/\s+/)[0]))
    .filter(Boolean);

  return {
    name: tableName,
    columns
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

export function parseSchemaPreview(schema) {
  if (!schema) {
    return [];
  }

  if (typeof schema === 'string') {
    const text = schema.trim();
    if (!text) {
      return [];
    }

    const parsedJson = tryParseJson(text);
    if (parsedJson) {
      return parseSchemaPreview(parsedJson);
    }

    return parseCreateTableSql(text);
  }

  if (Array.isArray(schema)) {
    return schema
      .map((item) => {
        if (!item) {
          return null;
        }

        if (typeof item === 'string') {
          return {
            name: normalizeTableName(item),
            columns: []
          };
        }

        if (typeof item === 'object') {
          return {
            name: normalizeTableName(item.name || item.table || item.label || ''),
            columns: Array.isArray(item.columns) ? item.columns.map((column) => String(column || '').trim()).filter(Boolean) : []
          };
        }

        return null;
      })
      .filter((item) => item?.name);
  }

  if (typeof schema !== 'object') {
    return [];
  }

  if (typeof schema.sql === 'string' || typeof schema.ddl === 'string' || typeof schema.schema === 'string') {
    return parseSchemaPreview(schema.sql || schema.ddl || schema.schema);
  }

  if (Array.isArray(schema.tables)) {
    return parseSchemaPreview(schema.tables);
  }

  if (schema.tables && typeof schema.tables === 'object') {
    return Object.entries(schema.tables).map(([name, columns]) => ({
      name: normalizeTableName(name),
      columns: Array.isArray(columns) ? columns.map((column) => String(column || '').trim()).filter(Boolean) : []
    }));
  }

  return Object.entries(schema).map(([name, columns]) => ({
    name: normalizeTableName(name),
    columns: Array.isArray(columns) ? columns.map((column) => String(column || '').trim()).filter(Boolean) : []
  }));
}
