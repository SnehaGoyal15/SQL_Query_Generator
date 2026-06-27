import { analyzeQuery } from '../utils/queryAnalyzer.js';
import { extractDatabaseName, parseSchema } from '../utils/schemaParser.js';

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function dedupeTables(tables) {
  const seen = new Set();
  return tables.filter((table) => {
    const key = normalizeName(table?.name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeName(value) {
  return String(value || '').trim().toLowerCase();
}

function toColumnList(columns) {
  if (!Array.isArray(columns)) return [];
  return unique(columns.map((column) => String(column || '').trim()).filter(Boolean));
}

export function normalizeSchemaCatalog(schema) {
  if (!schema) return [];

  if (typeof schema === 'string') {
    return normalizeSchemaCatalog(parseSchema(schema).tables);
  }

  if (Array.isArray(schema)) {
    return dedupeTables(
      schema
        .map((entry) => {
          if (!entry) return null;
          if (typeof entry === 'string') {
            return { name: entry, columns: [] };
          }
          if (typeof entry === 'object') {
            return {
              name: String(entry.name || entry.table || entry.label || '').trim(),
              columns: toColumnList(entry.columns || entry.attributes || [])
            };
          }
          return null;
        })
        .filter(Boolean)
        .filter((entry) => entry.name)
    );
  }

  if (typeof schema !== 'object') return [];

  if (schema.tables || schema.relationships || schema.database) {
    return normalizeSchemaCatalog(parseSchema(schema).tables);
  }

  if (typeof schema.sql === 'string' || typeof schema.ddl === 'string' || typeof schema.schema === 'string') {
    return normalizeSchemaCatalog(parseSchema(schema.sql || schema.ddl || schema.schema).tables);
  }

  if (Array.isArray(schema.tables)) {
    return normalizeSchemaCatalog(schema.tables);
  }

  if (schema.tables && typeof schema.tables === 'object') {
    return Object.entries(schema.tables).map(([name, columns]) => ({
      name,
      columns: toColumnList(columns)
    }));
  }

  return Object.entries(schema).map(([name, columns]) => ({
    name,
    columns: toColumnList(columns)
  }));
}

function matchSchemaTables(analysis, schemaCatalog) {
  const referenced = analysis.tables.length ? analysis.tables : schemaCatalog.map((item) => item.name);
  const seen = new Set();

  return referenced
    .map((tableName) => {
      const match = schemaCatalog.find((item) => normalizeName(item.name) === normalizeName(tableName));
      return {
        name: match?.name || tableName,
        columns: match?.columns || []
      };
    })
    .filter((table) => {
      const key = normalizeName(table.name);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function buildColumnsFromAnalysis(analysis) {
  return unique(analysis.columns.map((column) => String(column || '').trim()).filter(Boolean));
}

export function buildQueryExplanation(sql, analysis = analyzeQuery(sql), tables = []) {
  const operation = analysis.operation;
  const tableNames = tables.length ? tables.map((table) => table.name).filter(Boolean) : analysis.tables;
  const columnList = buildColumnsFromAnalysis(analysis);
  const fragments = [];

  if (operation === 'SELECT') {
    fragments.push(`Reads from ${tableNames.length ? tableNames.join(', ') : 'the requested table(s)'}.`);
    if (columnList.length && columnList[0] !== '*') {
      fragments.push(`It returns ${columnList.join(', ')}.`);
    } else if (columnList.includes('*')) {
      fragments.push('It returns all columns.');
    }
  } else if (operation === 'UPDATE') {
    fragments.push(`Updates rows in ${tableNames.length ? tableNames.join(', ') : 'the target table'}.`);
    if (analysis.hasWhereClause) {
      fragments.push(`Only rows matching: ${analysis.filters.join(' AND ')} will be updated.`);
    } else {
      fragments.push('⚠️ WARNING: No WHERE clause - this will update EVERY row!');
    }
  } else if (operation === 'INSERT') {
    fragments.push(`Inserts new row data into ${tableNames.length ? tableNames.join(', ') : 'the target table'}.`);
  } else if (operation === 'DELETE') {
    fragments.push(`Deletes rows from ${tableNames.length ? tableNames.join(', ') : 'the target table'}.`);
    if (analysis.hasWhereClause) {
      fragments.push(`Only rows matching: ${analysis.filters.join(' AND ')} will be deleted.`);
    } else {
      fragments.push('⚠️ WARNING: No WHERE clause - this will delete EVERY row!');
    }
  } else if (operation === 'CREATE') {
    if (analysis.database) {
      fragments.push(`Creates the database ${analysis.database}.`);
    } else {
      fragments.push(`Creates ${tableNames.length ? tableNames.join(', ') : 'a new database object'}.`);
    }
    if (columnList.length) {
      fragments.push(`It defines columns such as ${columnList.join(', ')}.`);
    }
  } else if (operation === 'ALTER') {
    fragments.push(`Changes the structure of ${tableNames.length ? tableNames.join(', ') : 'the target table'}.`);
  } else if (operation === 'DROP') {
    fragments.push(`⚠️ DANGEROUS: Drops ${tableNames.length ? tableNames.join(', ') : 'the target object'}.`);
    fragments.push('This operation is destructive and cannot be undone!');
  } else if (operation === 'USE') {
    fragments.push(`Switches the active database to ${analysis.database || 'the requested database'}.`);
  } else {
    fragments.push(`Executes a ${operation} statement.`);
  }

  if (analysis.hasJoinClause) {
    fragments.push(`Joins are used to combine related data from ${analysis.joins.join(', ')}.`);
  }

  if (analysis.hasWhereClause && operation !== 'UPDATE' && operation !== 'DELETE') {
    fragments.push(`Filters are applied with ${analysis.filters.join(' AND ')}.`);
  }

  if (analysis.hasGroupBy) {
    fragments.push(`Results are grouped by ${analysis.groupBy.join(', ')}.`);
  }

  if (analysis.hasOrderBy) {
    fragments.push(`The results are ordered by ${analysis.orderBy.join(', ')}.`);
  }

  if (analysis.limit != null) {
    fragments.push(`The query is limited to ${analysis.limit} row(s).`);
  }

  return fragments.join(' ');
}

export function estimateQueryImpact(sql, analysis = analyzeQuery(sql), schema = {}) {
  const operation = analysis.operation;
  let estimatedRows = 0;
  let riskLevel = 'low';
  let summary = '';

  if (operation === 'SELECT') {
    if (analysis.limit != null) {
      estimatedRows = analysis.limit;
      summary = `Expected to return up to ${analysis.limit} row(s).`;
    } else if (analysis.hasJoinClause && analysis.hasWhereClause) {
      estimatedRows = 50;
      summary = 'Likely returns a focused joined result set.';
      riskLevel = 'medium';
    } else if (analysis.hasJoinClause) {
      estimatedRows = 250;
      summary = 'Likely returns a broader joined result set.';
      riskLevel = 'medium';
    } else if (analysis.hasWhereClause) {
      estimatedRows = 25;
      summary = 'Likely returns a filtered result set.';
    } else if (analysis.hasGroupBy) {
      estimatedRows = 10;
      summary = 'Likely returns grouped summary rows.';
    } else {
      estimatedRows = 100;
      summary = 'Could return many rows because no filters were detected.';
      riskLevel = 'medium';
    }
  } else if (operation === 'UPDATE' || operation === 'DELETE') {
    if (analysis.hasWhereClause) {
      estimatedRows = 42;
      summary = `Approximately ${estimatedRows} row(s) may be affected based on the WHERE clause.`;
      riskLevel = 'medium';
    } else {
      estimatedRows = 1000;
      summary = '⚠️ WARNING: Potentially ALL rows may be affected because no WHERE clause was detected.';
      riskLevel = 'high';
    }
  } else if (operation === 'INSERT') {
    estimatedRows = 1;
    summary = 'One or more new row(s) may be inserted.';
    riskLevel = 'medium';
  } else if (operation === 'CREATE') {
    estimatedRows = 0;
    summary = analysis.database 
      ? `Creates the database ${analysis.database} and switches to it.`
      : 'Creates a new database object without modifying existing rows.';
    riskLevel = 'low';
  } else if (operation === 'USE') {
    estimatedRows = 0;
    summary = `Switches the active database to ${analysis.database || 'the requested database'}.`;
    riskLevel = 'low';
  } else if (operation === 'ALTER') {
    estimatedRows = 0;
    summary = 'Changes schema metadata and may affect dependent objects.';
    riskLevel = 'high';
  } else if (operation === 'DROP') {
    estimatedRows = 0;
    summary = /drop\s+database/i.test(analysis.rawSql || '')
      ? '⚠️ DANGEROUS: Drops a database and permanently removes all objects inside it.'
      : '⚠️ DANGEROUS: Drops a database object and permanently removes data.';
    riskLevel = 'high';
  } else {
    summary = 'Impact could not be estimated for this SQL statement.';
    riskLevel = 'medium';
  }

  return {
    estimatedRows,
    riskLevel,
    summary,
    predictionSource: 'heuristic'
  };
}

export function buildExecutionHints(analysis = analyzeQuery(''), impact = estimateQueryImpact('')) {
  const hints = [];

  if (analysis.operation === 'SELECT' && analysis.columns.includes('*')) {
    hints.push('Consider selecting explicit columns instead of SELECT * for better performance.');
  }

  if (analysis.operation === 'SELECT' && !analysis.hasWhereClause && !analysis.hasJoinClause) {
    hints.push('Add a WHERE clause if you want to narrow the result set.');
  }

  if (analysis.operation === 'SELECT' && analysis.hasJoinClause && !analysis.columns.length) {
    hints.push('Add explicit column names so the output is easier to read.');
  }

  if ((analysis.operation === 'UPDATE' || analysis.operation === 'DELETE') && !analysis.hasWhereClause) {
    hints.push('⚠️ Write operations without a WHERE clause are risky and can affect every row.');
  }

  if (analysis.operation === 'DROP') {
    if (/drop\s+database/i.test(analysis.rawSql || '')) {
      hints.push('⚠️ DROP DATABASE is destructive and can permanently remove every table inside the database.');
    } else {
      hints.push('⚠️ DROP TABLE is destructive and can permanently remove the target table.');
    }
  }

  if (analysis.operation === 'CREATE') {
    hints.push('Review the generated table definition and constraints before applying it to production.');
  }

  if (analysis.operation === 'USE') {
    hints.push('Confirm the target database before switching context.');
  }

  if (analysis.operation === 'ALTER' || analysis.operation === 'DROP') {
    hints.push('⚠️ Back up the target object or database before applying this statement.');
  }

  if (analysis.operation === 'SELECT' && analysis.limit == null) {
    hints.push('Consider adding LIMIT when previewing large tables.');
  }

  if (impact.riskLevel === 'high') {
    hints.push('⚠️ Review the query carefully before execution.');
  }

  if (impact.riskLevel === 'medium') {
    hints.push('Consider testing this query on a copy of your data first.');
  }

  return unique(hints);
}

export function buildQueryInsights(sql, context = {}) {
  const analysis = analyzeQuery(sql);
  const parsedSchema = parseSchema(context.schema || context.tables);
  const statementDatabase = analysis.database || extractDatabaseName(sql) || parsedSchema.database || context.database || null;
  
  const normalizedAnalysis = {
    ...analysis,
    database: statementDatabase
  };
  
  const schemaCatalog = normalizeSchemaCatalog(parsedSchema.tables);
  const tables = matchSchemaTables(normalizedAnalysis, schemaCatalog);
  const columns = buildColumnsFromAnalysis(normalizedAnalysis);
  const explanation = buildQueryExplanation(sql, normalizedAnalysis, tables);
  const impact = estimateQueryImpact(sql, normalizedAnalysis);
  const executionHints = buildExecutionHints(normalizedAnalysis, impact);
  const estimatedColumns = normalizedAnalysis.columns.includes('*')
    ? tables.reduce((total, table) => total + (Array.isArray(table.columns) ? table.columns.length : 0), 0) || columns.length || null
    : columns.length || null;
  
  // Build a more descriptive expected result
  let expectedResult = '';
  if (normalizedAnalysis.operation === 'SELECT') {
    const rowText = impact.estimatedRows > 0 
      ? `Approximately ${impact.estimatedRows} row(s) are expected.` 
      : 'A result set is expected.';
    const tableText = tables.length ? `The query reads from ${tables.map(t => t.name).join(', ')}.` : '';
    expectedResult = [rowText, tableText].filter(Boolean).join(' ');
  } else if (normalizedAnalysis.operation === 'UPDATE' || normalizedAnalysis.operation === 'DELETE') {
    expectedResult = impact.estimatedRows > 0 
      ? `Approximately ${impact.estimatedRows} row(s) may be affected. ${impact.summary}`
      : impact.summary;
  } else {
    expectedResult = impact.summary;
  }

  return {
    analysis: normalizedAnalysis,
    tables,
    columns,
    estimatedColumns,
    database: normalizedAnalysis.database,
    explanation,
    expectedResult,
    impact,
    executionHints,
    schemaCatalog,
    relationships: Array.isArray(parsedSchema.relationships) ? parsedSchema.relationships : [],
    activeDatabase: parsedSchema.database || normalizedAnalysis.database || context.database || null
  };
}