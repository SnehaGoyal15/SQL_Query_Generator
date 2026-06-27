import { analyzeQuery } from '../utils/queryAnalyzer.js';
import { extractDatabaseName } from '../utils/schemaParser.js';

function trimText(value) {
  return String(value || '').trim();
}

function normalizeDialect(value) {
  const normalized = trimText(value).toLowerCase();
  if (normalized === 'postgresql' || normalized === 'postgres') return 'postgres';
  if (normalized === 'mysql' || normalized === 'mariadb') return 'mysql';
  return normalized || 'mysql';
}

function isTruthy(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

function normalizePort(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function resolveConnectionString(dialect, connection = {}) {
  const requested = trimText(connection.connectionString);
  if (requested) return requested;
  if (dialect === 'postgres') {
    return trimText(connection.postgresUrl || process.env.POSTGRES_URL || process.env.DATABASE_URL);
  }
  return trimText(connection.mysqlUrl || process.env.MYSQL_URL || process.env.DATABASE_URL);
}

function resolveConnectionConfig(dialect, connection = {}) {
  const connectionString = resolveConnectionString(dialect, connection);
  if (connectionString) return connectionString;

  const host = trimText(connection.host || process.env.DB_HOST);
  const user = trimText(connection.user || connection.username || process.env.DB_USER);
  const database = trimText(connection.database || process.env.DB_NAME);

  if (!host && !user && !database) {
    return null;
  }

  return {
    host: host || 'localhost',
    port: normalizePort(connection.port || process.env.DB_PORT, dialect === 'postgres' ? 5432 : 3306),
    user: user || 'root',
    password: trimText(connection.password || process.env.DB_PASSWORD || ''),
    database: database || 'test',
    ssl: isTruthy(connection.ssl || process.env.DB_SSL) ? { rejectUnauthorized: false } : undefined
  };
}

function summarizeRows(rows, limit = 100) {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, limit);
}

function stripTrailingSemicolon(sql) {
  return trimText(sql).replace(/;+\s*$/, '');
}

function hasMultipleStatements(sql) {
  const normalized = stripTrailingSemicolon(sql);
  return normalized.includes(';');
}

function normalizeIdentifier(value) {
  return String(value || '')
    .replace(/[`"'[\]]/g, '')
    .trim();
}

function quoteMysqlIdentifier(value) {
  const identifier = normalizeIdentifier(value).replace(/`/g, '``');
  return `\`${identifier}\``;
}

function isExplainableOperation(operation) {
  return ['SELECT', 'UPDATE', 'DELETE'].includes(operation);
}

async function loadMysqlDriver() {
  try {
    const module = await import('mysql2/promise');
    return module?.default || module;
  } catch {
    return null;
  }
}

async function loadPgClient() {
  try {
    const module = await import('pg');
    return module?.Client || null;
  } catch {
    return null;
  }
}

function buildExecutionSummary(operation, rowCount, dialect) {
  if (operation === 'SELECT') return `Returned ${rowCount} row(s) from the ${dialect} database.`;
  if (operation === 'INSERT') return `Inserted ${rowCount || 0} row(s) into the ${dialect} database.`;
  if (operation === 'UPDATE') return `Updated ${rowCount || 0} row(s) in the ${dialect} database.`;
  if (operation === 'DELETE') return `Deleted ${rowCount || 0} row(s) from the ${dialect} database.`;
  if (operation === 'CREATE') return `Created the requested database object in the ${dialect} database.`;
  if (operation === 'ALTER') return `Applied schema changes in the ${dialect} database.`;
  if (operation === 'DROP') return `Dropped the requested object from the ${dialect} database.`;
  if (operation === 'USE') return `Switched the active database.`;
  return `Executed the ${operation} statement.`;
}

async function buildExplainPlan(dialect, executor, statement) {
  if (!isExplainableOperation(analyzeQuery(statement).operation)) return null;

  try {
    if (dialect === 'postgres') {
      const result = await executor.query(`EXPLAIN (FORMAT JSON) ${statement}`);
      const payload = result.rows?.[0]?.['QUERY PLAN'] || result.rows?.[0]?.query_plan;
      const parsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
      const planRoot = Array.isArray(parsed) ? parsed?.[0]?.Plan : parsed?.Plan || null;
      if (!planRoot) return null;

      return {
        estimatedCost: Number(planRoot['Total Cost'] || planRoot['Startup Cost'] || 0) || null,
        rowsScanned: Number(planRoot['Plan Rows'] || 0) || null,
        executionType: planRoot['Node Type'] || 'unknown'
      };
    }

    // MySQL
    try {
      const [rows] = await executor.query(`EXPLAIN FORMAT=JSON ${statement}`);
      const rawJson = rows?.[0]?.['EXPLAIN'] || rows?.[0]?.explain || null;
      if (rawJson) {
        const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
        return {
          estimatedCost: parsed?.query_block?.cost_info?.query_cost ? Number(parsed.query_block.cost_info.query_cost) : null,
          rowsScanned: parsed?.query_block?.table?.rows_examined_per_scan ? Number(parsed.query_block.table.rows_examined_per_scan) : null,
          executionType: parsed?.query_block?.table?.access_type || 'unknown'
        };
      }
    } catch (error) {
      console.warn('[sql] MySQL JSON explain failed:', error?.message || error);
    }

    // Fallback: classic EXPLAIN
    const [classicRows] = await executor.query(`EXPLAIN ${statement}`);
    const row = classicRows?.[0] || {};
    return {
      estimatedCost: null,
      rowsScanned: Number(row.rows || 0) || null,
      executionType: row.type || row.select_type || 'unknown'
    };
  } catch (error) {
    console.warn('[sql] explain unavailable:', error?.message || error);
    return null;
  }
}

export async function executeSQL(sql, options = {}) {
  const statement = stripTrailingSemicolon(sql);
  const dialect = normalizeDialect(options.dialect || options.databaseType || options.driver || 'mysql');
  const connectionConfig = resolveConnectionConfig(dialect, options.connection || {});
  const analysis = analyzeQuery(statement);
  const startedAt = Date.now();

  if (!statement) {
    throw new Error('SQL is required for execution.');
  }

  if (!connectionConfig) {
    throw new Error('Database connection details are required to execute SQL.');
  }

  if (hasMultipleStatements(statement)) {
    throw new Error('Multiple SQL statements are not allowed.');
  }

  if (['INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP'].includes(analysis.operation) && !options.confirm) {
    throw new Error('Confirm execution before running write or schema-changing statements.');
  }

  if (dialect === 'postgres') {
    const PgClient = await loadPgClient();
    if (!PgClient) {
      throw new Error('PostgreSQL driver is not installed. Run npm install pg in the backend folder.');
    }

    const client = new PgClient(connectionConfig);
    await client.connect();

    try {
      const executionPlan = await buildExplainPlan(dialect, client, statement);
      const result = await client.query(statement);
      const rows = summarizeRows(result.rows || []);
      const columns = (result.fields || []).map((field) => field.name);
      const rowCount = Number.isFinite(result.rowCount) ? result.rowCount : rows.length;

      return {
        success: true,
        dialect,
        operation: analysis.operation,
        rowCount,
        columns,
        rows,
        summary: buildExecutionSummary(analysis.operation, rowCount, dialect),
        executionTimeMs: Date.now() - startedAt,
        executionStatus: 'success',
        activeDatabase: analysis.database || options.connection?.database || null,
        database: analysis.database || options.connection?.database || null,
        executionPlan,
        executionType: executionPlan?.executionType || analysis.operation,
        estimatedCost: executionPlan?.estimatedCost ?? null,
        rowsScanned: executionPlan?.rowsScanned ?? null,
        indexesUsed: []
      };
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  // MySQL
  const mysql = await loadMysqlDriver();
  if (!mysql?.createConnection) {
    throw new Error('MySQL driver is not installed. Run npm install mysql2 in the backend folder.');
  }

  const connection = await mysql.createConnection(connectionConfig);

  try {
    // Handle USE statement
    if (analysis.operation === 'USE') {
      const targetDb = analysis.database || options.connection?.database;
      if (!targetDb) {
        throw new Error('A target database name is required for USE.');
      }
      await connection.query(`USE ${quoteMysqlIdentifier(targetDb)}`);
      const [rows] = await connection.query('SELECT DATABASE() AS database_name');
      const activeDatabase = rows?.[0]?.database_name || targetDb;

      return {
        success: true,
        dialect,
        operation: analysis.operation,
        rowCount: 0,
        columns: [],
        rows: [],
        summary: `Switched the active database to ${activeDatabase}.`,
        executionTimeMs: Date.now() - startedAt,
        executionStatus: 'success',
        activeDatabase,
        database: activeDatabase,
        executionPlan: null,
        executionType: 'CONNECTION_SWITCH',
        estimatedCost: null,
        rowsScanned: null,
        indexesUsed: []
      };
    }

    const executionPlan = await buildExplainPlan(dialect, connection, statement);
    const [rows, fields] = await connection.query(statement);

    if (Array.isArray(rows)) {
      const previewRows = summarizeRows(rows);
      const columns = Array.isArray(fields) ? fields.map((field) => field.name) : Object.keys(previewRows[0] || {});

      return {
        success: true,
        dialect,
        operation: analysis.operation,
        rowCount: rows.length,
        columns,
        rows: previewRows,
        summary: buildExecutionSummary(analysis.operation, rows.length, dialect),
        executionTimeMs: Date.now() - startedAt,
        executionStatus: 'success',
        activeDatabase: analysis.database || options.connection?.database || null,
        database: analysis.database || options.connection?.database || null,
        executionPlan,
        executionType: executionPlan?.executionType || analysis.operation,
        estimatedCost: executionPlan?.estimatedCost ?? null,
        rowsScanned: executionPlan?.rowsScanned ?? null,
        indexesUsed: []
      };
    }

    const rowCount = Number(rows?.affectedRows || rows?.rowCount || 0);

    return {
      success: true,
      dialect,
      operation: analysis.operation,
      rowCount,
      columns: [],
      rows: [],
      summary: buildExecutionSummary(analysis.operation, rowCount, dialect),
      executionTimeMs: Date.now() - startedAt,
      executionStatus: 'success',
      activeDatabase: analysis.database || options.connection?.database || null,
      database: analysis.database || options.connection?.database || null,
      executionPlan,
      executionType: executionPlan?.executionType || analysis.operation,
      estimatedCost: executionPlan?.estimatedCost ?? null,
      rowsScanned: executionPlan?.rowsScanned ?? null,
      indexesUsed: [],
      insertId: rows?.insertId ?? null
    };
  } finally {
    await connection.end().catch(() => undefined);
  }
}