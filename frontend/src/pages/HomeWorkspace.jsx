import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Cpu,
  Database,
  History,
  Layers3,
  LogIn,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Zap
} from 'lucide-react';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Input } from '../components/common/Input.jsx';
import { Select } from '../components/common/Select.jsx';
import { SQLDisplay } from '../components/ui/SQLDisplay.jsx';
import { SecurityAdvisory } from '../components/ui/SecurityAdvisory.jsx';
import { QueryOptimizerPanel } from '../components/ui/QueryOptimizerPanel.jsx';
import { HistoryItem } from '../components/ui/HistoryItem.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { fetchHistory, saveHistoryEntry, updateHistoryEntry } from '../services/historyService.js';
import { executeSql, generateSql } from '../services/sqlService.js';
import { GUEST_QUERY_LIMIT, addGuestQuery, readGuestWorkspace } from '../utils/guestWorkspace.js';
import { parseSchemaPreview } from '../utils/schemaPreview.js';

const EXAMPLE_PROMPTS = [
  'Show all employees whose salary is greater than 50000.',
  'Find the top 5 students with the highest CGPA.',
  'Increase salary of all employees in the IT department by 10%.',
  'Create a table for projects with id, name, owner_id, status, and created_at.',
  'List customers and the number of orders they have placed.'
];

const DEFAULT_CONNECTION = {
  connectionString: '',
  host: '',
  port: '',
  database: '',
  user: '',
  password: '',
  ssl: false
};

function createId() {
  return globalThis.crypto?.randomUUID?.() || `query-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeRole(role) {
  const normalized = String(role || '').trim().toLowerCase();

  if (!normalized) return 'GUEST';
  if (normalized.includes('super')) return 'SUPER_ADMIN';
  if (normalized.includes('admin')) return 'ADMIN';
  if (normalized.includes('manager') || normalized.includes('analyst')) return 'MANAGER';
  if (normalized.includes('employee')) return 'EMPLOYEE';
  if (normalized.includes('student')) return 'STUDENT';
  if (normalized.includes('user')) return 'USER';
  if (normalized.includes('guest')) return 'GUEST';
  return normalized.toUpperCase().replace(/\s+/g, '_');
}

function normalizeTableItems(items, fallback = []) {
  const source = Array.isArray(items) && items.length ? items : fallback;

  return source
    .map((item) => {
      if (!item) {
        return null;
      }

      if (typeof item === 'string') {
        return {
          name: item,
          columns: []
        };
      }

      if (typeof item === 'object') {
        return {
          name: String(item.name || item.table || item.label || '').trim(),
          columns: Array.isArray(item.columns)
            ? item.columns.map((column) => String(column || '').trim()).filter(Boolean)
            : []
        };
      }

      return null;
    })
    .filter((item) => item?.name);
}

function normalizeGeneratedResponse(data, fallbackSchema = []) {
  const generatedSQL = String(data?.generatedSQL || data?.sql || '').trim();
  const activeDatabase = String(data?.activeDatabase || data?.database || '').trim();
  const alternatives = data?.refused
    ? []
    : Array.isArray(data?.alternatives) && data.alternatives.length
    ? data.alternatives
    : [{
        label: 'Primary draft',
        operation: String(data?.operation || generatedSQL.split(/\s+/)[0] || 'SELECT').toUpperCase(),
        sql: generatedSQL
      }];

  return {
    prompt: String(data?.prompt || '').trim(),
    generatedSQL,
    operation: String(data?.operation || generatedSQL.split(/\s+/)[0] || 'SELECT').toUpperCase(),
    explanation: String(data?.explanation || '').trim(),
    alternatives: alternatives.map((item, index) => ({
      label: String(item?.label || (index === 0 ? 'Primary draft' : `Alternative ${index + 1}`)).trim(),
      operation: String(item?.operation || 'SELECT').toUpperCase(),
      sql: String(item?.sql || item?.generatedSQL || generatedSQL).trim()
    })),
    validation: data?.validation || { valid: true, warnings: [], issues: [] },
    optimization: data?.optimization || { suggestions: [] },
    security: data?.security || { promptWarnings: [], sqlWarnings: [] },
    refused: Boolean(data?.refused),
    refusalReason: String(data?.refusalReason || '').trim(),
    policy: data?.policy || null,
    provider: data?.provider || null,
    model: data?.model || null,
    analysis: data?.analysis || null,
    impact: data?.impact || null,
    executionHints: Array.isArray(data?.executionHints) ? data.executionHints : [],
    tables: normalizeTableItems(data?.tables, fallbackSchema),
    columns: Array.isArray(data?.columns) ? data.columns.map((column) => String(column || '').trim()).filter(Boolean) : [],
    estimatedRows: Number.isFinite(Number(data?.estimatedRows)) ? Number(data.estimatedRows) : Number.isFinite(Number(data?.impact?.estimatedRows)) ? Number(data.impact.estimatedRows) : null,
    estimatedColumns: Number.isFinite(Number(data?.estimatedColumns)) ? Number(data.estimatedColumns) : null,
    expectedResult: String(data?.expectedResult || data?.executionSummary || data?.impact?.summary || '').trim(),
    executionSummary: String(data?.executionSummary || data?.expectedResult || data?.impact?.summary || '').trim(),
    database: activeDatabase,
    activeDatabase,
    relationships: Array.isArray(data?.relationships) ? data.relationships : [],
    schemaCatalog: normalizeTableItems(data?.schemaCatalog, fallbackSchema)
  };
}

function getRoleLabel(role) {
  const labels = {
    'GUEST': 'Guest',
    'USER': 'User',
    'EMPLOYEE': 'Employee',
    'STUDENT': 'Student',
    'MANAGER': 'Manager',
    'ADMIN': 'Admin',
    'SUPER_ADMIN': 'Super Admin'
  };
  return labels[role] || 'Guest';
}

function getRoleDescription(role) {
  const descriptions = {
    'GUEST': 'Limited preview mode.',
    'USER': 'Balanced defaults for standard query drafting.',
    'EMPLOYEE': 'Own data access for account-level work.',
    'STUDENT': 'Read-only query drafting for SELECT queries.',
    'MANAGER': 'Department operations and team workflows.',
    'ADMIN': 'Broader simulated context for administrative tasks.',
    'SUPER_ADMIN': 'Expanded context for advanced scenarios.'
  };
  return descriptions[role] || 'Preview mode.';
}

function buildConnectionPayload(connection, databaseName) {
  return {
    connectionString: String(connection.connectionString || '').trim(),
    host: String(connection.host || '').trim(),
    port: String(connection.port || '').trim(),
    database: String(connection.database || databaseName || '').trim(),
    user: String(connection.user || '').trim(),
    password: String(connection.password || '').trim(),
    ssl: Boolean(connection.ssl)
  };
}

function formatExecutionRows(rows, limit = 5) {
  if (!Array.isArray(rows) || !rows.length) {
    return [];
  }

  return rows.slice(0, limit);
}

function isWriteOperation(operation) {
  return ['INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP'].includes(String(operation || '').toUpperCase());
}

export default function HomeWorkspace() {
  const { isAuthenticated, user, logout } = useAuth();

  const [guestWorkspace, setGuestWorkspace] = useState(() => readGuestWorkspace());
  const [databaseName, setDatabaseName] = useState('');
  const [currentDatabase, setCurrentDatabase] = useState('');
  const [dialect, setDialect] = useState('mysql');
  const [schemaText, setSchemaText] = useState('');
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0]);
  const [loading, setLoading] = useState(false);
  const [executionLoading, setExecutionLoading] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);
  const [selectedAlternativeIndex, setSelectedAlternativeIndex] = useState(0);
  const [historyItems, setHistoryItems] = useState([]);
  const [copied, setCopied] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [confirmWrite, setConfirmWrite] = useState(false);
  const [connection, setConnection] = useState(DEFAULT_CONNECTION);
  const [currentHistoryId, setCurrentHistoryId] = useState(null);

  const schemaPreview = useMemo(() => parseSchemaPreview(schemaText), [schemaText]);
  const activeSchemaCatalog = useMemo(() => {
    const seen = new Set();
    return [...(currentResult?.schemaCatalog || []), ...schemaPreview].filter((table) => {
      const key = String(table?.name || '').toLowerCase();
      if (!key || seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
  }, [currentResult, schemaPreview]);
  const currentRole = isAuthenticated ? normalizeRole(user?.role) : 'GUEST';
  const roleLabel = getRoleLabel(currentRole);
  const roleDescription = getRoleDescription(currentRole);
  const guestRemaining = Math.max(0, GUEST_QUERY_LIMIT - guestWorkspace.count);
  const guestLocked = !isAuthenticated && guestWorkspace.count >= GUEST_QUERY_LIMIT;
  const effectiveHistory = isAuthenticated ? historyItems : guestWorkspace.history;
  const selectedAlternative = currentResult?.alternatives?.[selectedAlternativeIndex] || currentResult?.alternatives?.[0];
  const selectedSql = selectedAlternative?.sql || currentResult?.generatedSQL || '';
  const selectedOperation = String(selectedAlternative?.operation || currentResult?.operation || 'SELECT').toUpperCase();
  const currentDatabaseLabel = executionResult?.activeDatabase || currentResult?.activeDatabase || currentResult?.database || currentDatabase || connection.database || databaseName || 'Not selected';
  const currentRiskLabel = String(executionResult?.riskLevel || currentResult?.impact?.riskLevel || 'low').toUpperCase();
  const currentRiskClass = String(currentRiskLabel).toLowerCase();
  const queryEfficiency = useMemo(() => {
    if (!currentResult) {
      return 0;
    }

    const riskScore = currentResult.impact?.riskLevel === 'high' ? 35 : currentResult.impact?.riskLevel === 'medium' ? 65 : 88;
    const validationBonus = currentResult.validation?.valid ? 5 : -10;
    const hintPenalty = Math.min(12, (currentResult.executionHints?.length || 0) * 2);

    return Math.max(10, Math.min(100, riskScore + validationBonus - hintPenalty));
  }, [currentResult]);

  const securityWarnings = [
    `Current role: ${roleLabel}`,
    `Guest generations remaining: ${isAuthenticated ? 'Unlimited' : guestRemaining}`,
    ...(currentResult?.security?.promptWarnings || []),
    ...(currentResult?.security?.sqlWarnings || []),
    ...(currentResult?.refused && currentResult?.refusalReason ? [currentResult.refusalReason] : []),
    ...(currentResult?.validation?.issues || [])
  ];

  useEffect(() => {
    if (isAuthenticated) {
      setCurrentHistoryId(null);
      fetchHistory()
        .then((response) => {
          setHistoryItems(Array.isArray(response.data) ? response.data : []);
        })
        .catch((error) => {
          toast.error(error.message || 'Unable to load history.');
          setHistoryItems([]);
        });
      return;
    }

    const stored = readGuestWorkspace();
    setGuestWorkspace(stored);
    setHistoryItems(stored.history);
    setCurrentHistoryId(null);
    setCurrentDatabase('');
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (!isAuthenticated) {
      setHistoryItems(guestWorkspace.history);
    }
  }, [guestWorkspace, isAuthenticated]);

  const handleGenerate = async () => {
    const trimmedPrompt = prompt.trim();
    const trimmedSchema = schemaText.trim();
    const trimmedDatabase = String(currentDatabase || databaseName || connection.database || '').trim();

    if (!trimmedPrompt) {
      toast.error('Please enter a prompt first.');
      return;
    }

    if (!isAuthenticated && guestLocked) {
      toast.error('Please login to continue more generations.');
      return;
    }

    setLoading(true);
    try {
      const response = await generateSql({
        prompt: trimmedPrompt,
        schema: trimmedSchema,
        tables: schemaPreview,
        database: trimmedDatabase,
        dialect
      });

      const normalized = normalizeGeneratedResponse(response?.data, activeSchemaCatalog);
      const resolvedDatabase = normalized.activeDatabase || normalized.database || currentDatabase || databaseName || connection.database || trimmedDatabase;
      setCurrentResult({
        ...normalized,
        database: resolvedDatabase || normalized.database,
        activeDatabase: resolvedDatabase || normalized.activeDatabase
      });
      setSelectedAlternativeIndex(0);
      setExecutionResult(null);
      setConfirmWrite(false);
      setCopied(false);
      setCurrentDatabase(resolvedDatabase);
      setDatabaseName(resolvedDatabase);
      setConnection((current) => ({ ...current, database: resolvedDatabase }));
      setCurrentHistoryId(null);

      // Build history entry - allow empty generatedSQL for refused queries
      const historyEntry = {
        id: createId(),
        prompt: trimmedPrompt,
        generatedSQL: normalized.generatedSQL || '',  // Allow empty for refused
        explanation: normalized.explanation || '',
        createdAt: new Date().toISOString(),
        role: currentRole,
        database: trimmedDatabase || 'User database',
        operationType: normalized.operation || 'REJECTED',
        executedSQL: '',
        executionStatus: normalized.refused ? 'refused' : 'draft',
        executionTimeMs: null,
        executionSummary: normalized.refused ? (normalized.refusalReason || 'Request refused.') : (normalized.explanation || ''),
        refused: normalized.refused || false,
        refusalReason: normalized.refusalReason || '',
        metadata: {
          dialect,
          schema: trimmedSchema,
          tables: normalized.tables || [],
          columns: normalized.columns || [],
          impact: normalized.impact || null,
          executionHints: normalized.executionHints || [],
          refused: normalized.refused || false,
          refusalReason: normalized.refusalReason || '',
          policy: normalized.policy || null
        }
      };

      if (isAuthenticated) {
        try {
          const saved = await saveHistoryEntry(historyEntry);
          const savedEntry = saved?.data || historyEntry;
          setCurrentHistoryId(savedEntry.id);
          setHistoryItems((current) => [savedEntry, ...current.filter((item) => item.id !== savedEntry.id)].slice(0, 10));
        } catch (error) {
          // Don't show error for history save failure - it's not critical
          console.warn('History save failed:', error);
        }
      } else {
        const nextWorkspace = addGuestQuery(historyEntry);
        setGuestWorkspace(nextWorkspace);
        setHistoryItems(nextWorkspace.history);
      }

      if (normalized.refused) {
        toast.error(normalized.refusalReason || 'That request is not allowed for the selected role.');
      } else {
        toast.success('SQL draft generated.');
      }
    } catch (error) {
      toast.error(error.message || 'Unable to generate SQL.');
    } finally {
      setLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!isAuthenticated) {
      toast.error('Login required to execute queries.');
      return;
    }

    if (!selectedSql) {
      toast.error('Generate a query first.');
      return;
    }

    if (isWriteOperation(selectedOperation) && !confirmWrite) {
      toast.error('Confirm the write statement before execution.');
      return;
    }

    const activeDatabaseValue = currentDatabase || connection.database || databaseName;
    setExecutionLoading(true);
    try {
      const response = await executeSql({
        sql: selectedSql,
        dialect,
        confirm: !isWriteOperation(selectedOperation) || confirmWrite,
        connection: buildConnectionPayload(connection, activeDatabaseValue)
      });

      const executionData = response?.data || null;
      setExecutionResult(executionData);

      const resolvedDatabase = executionData?.activeDatabase || executionData?.database || activeDatabaseValue || '';

      if (resolvedDatabase) {
        setCurrentDatabase(resolvedDatabase);
        setDatabaseName(resolvedDatabase);
        setConnection((current) => ({ ...current, database: resolvedDatabase }));
      }

      setCurrentResult((current) => {
        if (!current) {
          return current;
        }

        const updatedSchemaCatalog = normalizeTableItems(executionData?.schemaCatalog, current.schemaCatalog);

        return {
          ...current,
          database: resolvedDatabase || current.database,
          activeDatabase: resolvedDatabase || current.activeDatabase,
          schemaCatalog: updatedSchemaCatalog.length ? updatedSchemaCatalog : current.schemaCatalog,
          executionSummary: executionData?.summary || current.executionSummary || current.expectedResult || '',
          expectedResult: current.expectedResult || current.explanation || ''
        };
      });

      if (isAuthenticated && currentHistoryId) {
        try {
          const updatedHistory = await updateHistoryEntry(currentHistoryId, {
            executedSQL: selectedSql,
            executionStatus: executionData?.executionStatus || 'success',
            executionTimeMs: executionData?.executionTimeMs ?? null,
            executionSummary: executionData?.summary || '',
            database: resolvedDatabase,
            dialect,
            status: executionData?.executionStatus || 'success',
            metadata: {
              executionPlan: executionData?.executionPlan || executionData?.plan || null,
              estimatedCost: executionData?.estimatedCost ?? null,
              rowsScanned: executionData?.rowsScanned ?? null,
              indexesUsed: executionData?.indexesUsed || [],
              rowCount: executionData?.rowCount ?? null,
              riskLevel: currentResult?.impact?.riskLevel || null
            }
          });

          const updatedEntry = updatedHistory?.data || null;

          if (updatedEntry) {
            setHistoryItems((current) => [updatedEntry, ...current.filter((item) => item.id !== updatedEntry.id)].slice(0, 10));
          }
        } catch (error) {
          toast.error(error.message || 'Query executed, but history could not be updated.');
        }
      }

      toast.success(executionData?.summary || 'Query executed.');
    } catch (error) {
      if (isAuthenticated && currentHistoryId) {
        try {
          const failedHistory = await updateHistoryEntry(currentHistoryId, {
            executedSQL: selectedSql,
            executionStatus: 'failed',
            executionTimeMs: null,
            executionSummary: error.message || 'Execution failed.',
            database: currentDatabase || connection.database || databaseName,
            dialect,
            status: 'failed',
            metadata: {
              error: error.message || 'Execution failed.',
              riskLevel: currentResult?.impact?.riskLevel || null
            }
          });

          const updatedEntry = failedHistory?.data || null;

          if (updatedEntry) {
            setHistoryItems((current) => [updatedEntry, ...current.filter((item) => item.id !== updatedEntry.id)].slice(0, 10));
          }
        } catch (historyError) {
          toast.error(historyError.message || 'Execution failed, and history could not be updated.');
        }
      }

      toast.error(error.message || 'Unable to execute SQL.');
    } finally {
      setExecutionLoading(false);
    }
  };

  const handleCopySql = async () => {
    if (!selectedSql) {
      return;
    }

    try {
      await navigator.clipboard.writeText(selectedSql);
      setCopied(true);
      toast.success('SQL copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Copy failed.');
    }
  };

  const handleResetWorkspace = () => {
    setPrompt(EXAMPLE_PROMPTS[0]);
    setSchemaText('');
    setDatabaseName('');
    setCurrentDatabase('');
    setCurrentResult(null);
    setSelectedAlternativeIndex(0);
    setExecutionResult(null);
    setConfirmWrite(false);
    setConnection(DEFAULT_CONNECTION);
    setCopied(false);
    setCurrentHistoryId(null);
    toast('Workspace reset.');
  };

  const currentModeLabel = isAuthenticated ? `Signed in as ${user?.name || 'User'}` : `Guest ${guestWorkspace.count}/${GUEST_QUERY_LIMIT}`;
  const canExecute = Boolean(isAuthenticated && selectedSql);

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div>
          <div className="workspace-brand">
            <div className="workspace-brand-mark">S</div>
            <div>
              <h1>SQLGen AI</h1>
              <p>User-driven SQL studio</p>
            </div>
          </div>

          <Card className="sidebar-metrics">
            <div className="section-kicker">Metrics Console</div>
            <div className="metrics-grid">
              <MetricCard label="Total queries" value={isAuthenticated ? historyItems.length : guestWorkspace.count} accent="indigo" />
              <MetricCard label={isAuthenticated ? 'Unlimited' : 'Free left'} value={isAuthenticated ? 'Unlimited' : guestRemaining} accent="emerald" />
            </div>
          </Card>

          <nav className="workspace-nav">
            <div className="section-kicker">Workspace Tools</div>
            <NavButton icon={<Cpu size={18} />} active onClick={() => scrollToSection('generator-section')}>
              Generator
            </NavButton>
            <NavButton icon={<Layers3 size={18} />} onClick={() => scrollToSection('schema-section')}>
              Schema Preview
            </NavButton>
            <NavButton icon={<Play size={18} />} onClick={() => scrollToSection('execution-section')}>
              Execution
            </NavButton>
            <NavButton icon={<History size={18} />} onClick={() => scrollToSection('history-section')}>
              History
            </NavButton>
            <NavButton icon={<ShieldAlert size={18} />} onClick={() => scrollToSection('security-section')}>
              Security
            </NavButton>
          </nav>
        </div>

        <div className="workspace-usercard">
          <div className="workspace-user">
            <div className="workspace-avatar">{(user?.name || 'Guest').split(' ').map((part) => part[0]).join('').slice(0, 2)}</div>
            <div>
              <div className="workspace-username">{user?.name || 'Guest Visitor'}</div>
              <div className="workspace-userrole">{roleLabel}</div>
            </div>
          </div>

          <div className="stack" style={{ marginTop: '0.75rem' }}>
            <div>
              <span className="badge">Assigned role</span>
              <p style={{ margin: '0.5rem 0 0', fontWeight: 700 }}>{roleLabel}</p>
            </div>
            <p className="muted" style={{ margin: 0 }}>
              {roleDescription} This is assigned by your account and shown here read only.
            </p>
          </div>

          <Link className="app-button secondary" to="/register">
            <UserPlus size={16} />
            Create Custom Account
          </Link>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <div className="workspace-database-select">
            <div className="section-kicker">Current Database:</div>
            <div className="status-chip status-chip-wide">
              <Database size={14} />
              <span>Current Database: {currentDatabaseLabel}</span>
            </div>
          </div>

          <div className="workspace-top-actions">
            <span className="status-chip">
              <span className="status-dot" />
              {isAuthenticated ? 'Authenticated' : `${guestRemaining} guest runs left`}
            </span>

            <span className="status-chip">
              <span className="status-dot" />
              Role: {roleLabel}
            </span>

            <span className={`status-chip risk-${currentRiskClass}`}>
              <span className="status-dot" />
              Risk: {currentRiskLabel}
            </span>

            <Button type="button" variant="secondary" onClick={handleResetWorkspace}>
              <RefreshCw size={16} />
              Reset Workspace
            </Button>

            {isAuthenticated ? (
              <Button type="button" variant="secondary" onClick={logout}>
                <LogIn size={16} />
                Sign out
              </Button>
            ) : (
              <>
                <Link className="app-button secondary" to="/login">
                  <LogIn size={16} />
                  Login
                </Link>
                <Link className="app-button primary" to="/register">
                  <Plus size={16} />
                  Register
                </Link>
              </>
            )}
          </div>
        </header>

        <div className="workspace-grid">
          <section className="workspace-center">
            <Card className="generator-card" id="generator-section">
              <div className="card-head">
                <div>
                  <div className="section-kicker">Natural Language Prompt</div>
                  <h2>Describe the query and the assistant will draft SQL</h2>
                </div>
                <span className="context-pill">{roleLabel} Context</span>
              </div>

              {guestLocked && !isAuthenticated ? (
                <div className="login-gate">
                  <div>
                    <strong>You've used your 5 free generations.</strong>
                    <p>Log in to continue generating, save history, and execute queries against your own database.</p>
                  </div>
                  <div className="login-gate-actions">
                    <Link className="app-button primary" to="/login">
                      <LogIn size={16} />
                      Login to continue
                    </Link>
                    <Link className="app-button secondary" to="/register">
                      <UserPlus size={16} />
                      Create account
                    </Link>
                  </div>
                </div>
              ) : null}

              <label className="stack">
                <span className="badge">Prompt</span>
                <textarea
                  className="app-textarea workspace-textarea"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder="Describe the SQL you want in plain language"
                />
              </label>

              <div className="workspace-split">
                <Input
                  label="Database name"
                  value={databaseName}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDatabaseName(value);
                    setCurrentDatabase(value.trim());
                  }}
                  hint="Optional context for generation, history, and execution."
                  placeholder="e.g. company_db"
                />
                <Select
                  label="Target dialect"
                  value={dialect}
                  onChange={(event) => setDialect(event.target.value)}
                  hint="Used for SQL style and execution."
                >
                  <option value="mysql">MySQL</option>
                  <option value="postgres">PostgreSQL</option>
                </Select>
              </div>

              <label className="stack" style={{ marginTop: '1rem' }}>
                <span className="badge">Schema / CREATE TABLE SQL</span>
                <textarea
                  className="app-textarea workspace-textarea workspace-schema-textarea"
                  value={schemaText}
                  onChange={(event) => setSchemaText(event.target.value)}
                  placeholder="Paste CREATE TABLE statements or a JSON schema here. The assistant will extract tables and columns from it."
                />
                <small className="muted">No preset databases are bundled. The schema comes entirely from your input.</small>
              </label>

              <div className="example-row">
                <span className="example-label">Quick examples:</span>
                <div className="example-chips">
                  {EXAMPLE_PROMPTS.map((example) => (
                    <button
                      key={example}
                      type="button"
                      className="example-chip"
                      onClick={() => setPrompt(example)}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>

              <div className="prompt-footer">
                <p className="muted">
                  Paste your schema once, then generate SELECT, INSERT, UPDATE, DELETE, or CREATE statements from the same prompt area.
                </p>
                <div className="prompt-actions">
                  <Button type="button" variant="secondary" onClick={handleResetWorkspace}>
                    <RefreshCw size={16} />
                    Clear
                  </Button>
                  <Button
                    type="button"
                    className="generate-button"
                    onClick={handleGenerate}
                    disabled={loading || guestLocked}
                  >
                    <Zap size={18} />
                    {loading ? 'Generating...' : guestLocked ? 'Login to continue' : 'Generate SQL'}
                  </Button>
                </div>
              </div>
            </Card>

            <section className="result-stack">
              <div className="result-actions-bar">
                <div>
                  <div className="section-kicker">Generated Queries</div>
                  <h3>{currentResult ? 'Pick the best option and review its impact' : 'No query generated yet'}</h3>
                </div>
                <Button type="button" variant="secondary" onClick={handleCopySql} disabled={!selectedSql}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy SQL'}
                </Button>
              </div>

              {currentResult ? (
                <>
                  {currentResult.alternatives.length ? (
                    <div className="alternative-row">
                      {currentResult.alternatives.map((alternative, index) => (
                        <button
                          key={`${alternative.label}-${index}`}
                          type="button"
                          className={`alt-chip ${index === selectedAlternativeIndex ? 'is-active' : ''}`}
                          onClick={() => setSelectedAlternativeIndex(index)}
                        >
                          <span>{alternative.label}</span>
                          <small>{alternative.operation}</small>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <SQLDisplay
                    result={{
                      operation: selectedOperation,
                      generatedSQL: selectedSql,
                      explanation: currentResult.explanation,
                      expectedResult: currentResult.expectedResult,
                      executionSummary: currentResult.executionSummary,
                      provider: currentResult.provider,
                      model: currentResult.model,
                      tables: currentResult.tables,
                      columns: currentResult.columns,
                      impact: currentResult.impact,
                      executionHints: currentResult.executionHints,
                      optimization: currentResult.optimization,
                      refused: currentResult.refused,
                      refusalReason: currentResult.refusalReason,
                      policy: currentResult.policy,
                      database: currentDatabaseLabel,
                      activeDatabase: currentDatabaseLabel
                    }}
                  />

                  <div className="result-meta-grid">
                    <Card className="mini-card">
                      <div className="mini-label">Validation</div>
                      <strong>{currentResult.validation?.valid ? 'Passed' : 'Needs attention'}</strong>
                      <p className="muted">
                        {currentResult.validation?.issues?.length
                          ? currentResult.validation.issues.join(', ')
                          : 'Syntax and pattern checks look good for this draft.'}
                      </p>
                    </Card>
                    <QueryOptimizerPanel
                      className="mini-card"
                      suggestions={currentResult.optimization?.suggestions || []}
                    />
                  </div>

                  <div className="result-meta-grid">
                    <Card className="mini-card">
                      <div className="mini-label">Query impact</div>
                      <strong>{currentResult.impact?.riskLevel || 'low'} risk</strong>
                      <p className="muted">{currentResult.impact?.summary || 'Impact will appear here after generation.'}</p>
                    </Card>
                    <Card className="mini-card">
                      <div className="mini-label">Efficiency score</div>
                      <strong>{queryEfficiency}%</strong>
                      <p className="muted">
                        {currentResult.executionHints?.length
                          ? `${currentResult.executionHints.length} execution hint(s) available.`
                          : 'The query looks reasonably efficient.'}
                      </p>
                    </Card>
                  </div>
                </>
              ) : (
                <Card className="empty-state">
                  <p className="muted">
                    Your generated query, explanation, alternatives, impact analysis, and optimization hints will appear here.
                  </p>
                </Card>
              )}
            </section>

            <section className="execution-section" id="execution-section">
              <Card>
                <div className="card-head">
                  <div>
                    <div className="section-kicker">Execution</div>
                    <h3>Run the selected SQL against your own database</h3>
                  </div>
                  <span className="context-pill">
                    <Play size={14} />
                    {selectedOperation}
                  </span>
                </div>

                {!isAuthenticated ? (
                  <div className="login-gate">
                    <div>
                      <strong>Login required for execution.</strong>
                      <p>Generation stays open for five guest prompts, but execution is reserved for authenticated users.</p>
                    </div>
                    <div className="login-gate-actions">
                      <Link className="app-button primary" to="/login">
                        <LogIn size={16} />
                        Login
                      </Link>
                    </div>
                  </div>
                ) : null}

                <div className="workspace-split">
                  <Input
                    label="Connection string"
                    value={connection.connectionString}
                    onChange={(event) => setConnection((current) => ({ ...current, connectionString: event.target.value }))}
                    hint="Optional. Example: postgres://user:pass@host:5432/db."
                    placeholder="Optional connection string"
                  />
                  <Input
                    label="Host"
                    value={connection.host}
                    onChange={(event) => setConnection((current) => ({ ...current, host: event.target.value }))}
                    hint="Used when no connection string is provided."
                    placeholder="localhost"
                  />
                </div>

                <div className="workspace-split">
                  <Input
                    label="Port"
                    type="number"
                    value={connection.port}
                    onChange={(event) => setConnection((current) => ({ ...current, port: event.target.value }))}
                    placeholder={dialect === 'postgres' ? '5432' : '3306'}
                  />
                  <Input
                    label="Database"
                    value={connection.database}
                    onChange={(event) => {
                      const value = event.target.value;
                      setConnection((current) => ({ ...current, database: value }));
                      setCurrentDatabase(value.trim());
                    }}
                    placeholder={databaseName || 'database_name'}
                  />
                </div>

                <div className="workspace-split">
                  <Input
                    label="User"
                    value={connection.user}
                    onChange={(event) => setConnection((current) => ({ ...current, user: event.target.value }))}
                    placeholder="database user"
                  />
                  <Input
                    label="Password"
                    type="password"
                    value={connection.password}
                    onChange={(event) => setConnection((current) => ({ ...current, password: event.target.value }))}
                    placeholder="database password"
                  />
                </div>

                <label className="connection-toggle">
                  <input
                    type="checkbox"
                    checked={connection.ssl}
                    onChange={(event) => setConnection((current) => ({ ...current, ssl: event.target.checked }))}
                  />
                  <span>Use SSL / secure connection</span>
                </label>

                {isWriteOperation(selectedOperation) ? (
                  <label className="connection-toggle danger-toggle">
                    <input
                      type="checkbox"
                      checked={confirmWrite}
                      onChange={(event) => setConfirmWrite(event.target.checked)}
                    />
                    <span>I understand this statement may modify data or schema.</span>
                  </label>
                ) : null}

                <div className="prompt-actions" style={{ marginTop: '1rem' }}>
                  <Button
                    type="button"
                    className="generate-button"
                    onClick={handleExecute}
                    disabled={!canExecute || executionLoading || (isWriteOperation(selectedOperation) && !confirmWrite)}
                  >
                    <Play size={16} />
                    {executionLoading ? 'Executing...' : isAuthenticated ? 'Execute selected SQL' : 'Login to execute'}
                  </Button>
                </div>

                {executionResult ? (
                  <ExecutionPreview
                    result={executionResult}
                    estimatedRows={currentResult?.impact?.estimatedRows ?? null}
                    resultExplanation={currentResult?.expectedResult || currentResult?.explanation || ''}
                  />
                ) : (
                  <p className="muted" style={{ marginTop: '1rem' }}>
                    Execution results will appear here after you connect to your database and run the chosen SQL.
                  </p>
                )}
              </Card>
            </section>

            <Card className="history-card" id="history-section">
              <div className="card-head">
                <div>
                  <div className="section-kicker">Saved Queries</div>
                  <h3>{isAuthenticated ? 'Synced history' : 'Guest session history'}</h3>
                </div>
                <span className="context-pill">
                  <History size={14} />
                  {effectiveHistory.length} items
                </span>
              </div>

              {effectiveHistory.length ? (
                <div className="stack">
                  {effectiveHistory.slice(0, 5).map((item) => (
                    <HistoryItem key={item.id} item={item} />
                  ))}
                </div>
              ) : (
                <p className="muted">Your generated queries will appear here.</p>
              )}
            </Card>
          </section>

          <aside className="workspace-right">
            <section id="security-section">
              <SecurityAdvisory warnings={securityWarnings} />
            </section>

            <Card id="schema-section">
              <div className="card-head">
                <div>
                  <div className="section-kicker">Schema Preview</div>
                  <h3>{schemaPreview.length ? 'Tables and attributes extracted from your input' : 'Paste a schema to preview tables and attributes'}</h3>
                </div>
                <Database size={18} />
              </div>

              {activeSchemaCatalog.length ? (
                <div className="schema-tables">
                  {activeSchemaCatalog.map((table) => (
                    <div key={table.name} className="schema-table-card">
                      <div className="schema-table-row">
                        <span>{table.name}</span>
                        <span className="schema-pill">user input</span>
                      </div>
                      {table.columns?.length ? (
                        <div className="chip-cloud" style={{ marginTop: '0.75rem' }}>
                          {table.columns.map((column) => (
                            <span key={`${table.name}-${column}`} className="chip">
                              {column}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="muted" style={{ margin: '0.75rem 0 0' }}>
                          Columns will appear after you paste a CREATE TABLE definition.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">No schema preview available yet. Paste CREATE TABLE statements into the schema box to begin.</p>
              )}
            </Card>

            <Card>
              <div className="card-head">
                <div>
                  <div className="section-kicker">Query Insights</div>
                  <h3>AI performance and safety</h3>
                </div>
                <Sparkles size={18} />
              </div>

              <div className="insight-metric">
                <div className="insight-metric-head">
                  <span>Query efficiency meter</span>
                  <strong>{queryEfficiency}%</strong>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${queryEfficiency}%` }} />
                </div>
              </div>

              <div className="insight-grid">
                <div className="insight-box">
                  <span>Total runs</span>
                  <strong>{isAuthenticated ? historyItems.length : guestWorkspace.count}</strong>
                </div>
                <div className="insight-box">
                  <span>Guest limit</span>
                  <strong>{isAuthenticated ? 'Unlimited' : `${guestWorkspace.count}/5`}</strong>
                </div>
                <div className="insight-box">
                  <span>Dialect</span>
                  <strong>{dialect.toUpperCase()}</strong>
                </div>
                <div className="insight-box">
                  <span>Mode</span>
                  <strong>{roleLabel}</strong>
                </div>
              </div>

              <div className="insight-note">
                <BarChart3 size={16} />
                <span>
                  The assistant now works from your pasted schema and the selected prompt instead of a preset database list.
                </span>
              </div>
            </Card>

            <Card>
              <div className="card-head">
                <div>
                  <div className="section-kicker">Connection Tips</div>
                  <h3>Use your own MySQL or PostgreSQL database</h3>
                </div>
                <AlertTriangle size={18} />
              </div>

              <ul className="stack" style={{ paddingLeft: '1.25rem', marginBottom: 0 }}>
                <li>Paste CREATE TABLE SQL or a JSON schema in the generator.</li>
                <li>Generate multiple drafts when the prompt is ambiguous.</li>
                <li>Log in to keep generating after the 5 free guest drafts.</li>
                <li>Provide connection details in the execution card to run the selected SQL.</li>
              </ul>
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
}

function ExecutionPreview({ result, estimatedRows = null, resultExplanation = '' }) {
  const rows = Array.isArray(result?.rows) ? result.rows : [];
  const previewRows = formatExecutionRows(rows);
  const columns = Array.isArray(result?.columns) && result.columns.length
    ? result.columns
    : Object.keys(previewRows[0] || {});
  const plan = result?.executionPlan || result?.plan || null;
  const indexesUsed = Array.isArray(result?.indexesUsed) && result.indexesUsed.length
    ? result.indexesUsed
    : Array.isArray(plan?.indexesUsed)
      ? plan.indexesUsed
      : [];
  const actualRows = Number.isFinite(Number(result?.rowCount)) ? Number(result.rowCount) : previewRows.length;
  const estimatedRowCount = Number.isFinite(Number(estimatedRows))
    ? Number(estimatedRows)
    : Number.isFinite(Number(plan?.rowsScanned))
      ? Number(plan.rowsScanned)
      : null;
  const executionType = String(result?.executionType || plan?.executionType || result?.operation || 'UNKNOWN').toUpperCase();
  const summaryText = result?.summary || resultExplanation || 'Execution completed.';
  const planCost = result?.estimatedCost ?? plan?.estimatedCost ?? null;

  return (
    <Card className="execution-result-card">
      <div className="card-head">
        <div>
          <div className="section-kicker">Execution Result</div>
          <h3>{summaryText}</h3>
        </div>
        <span className="context-pill">{String(result.dialect || '').toUpperCase()}</span>
      </div>

      <div className="insight-grid">
        <div className="insight-box">
          <span>Actual rows</span>
          <strong>{actualRows}</strong>
        </div>
        <div className="insight-box">
          <span>Estimated rows</span>
          <strong>{estimatedRowCount != null ? estimatedRowCount : 'n/a'}</strong>
        </div>
        <div className="insight-box">
          <span>Execution time</span>
          <strong>{Number.isFinite(result.executionTimeMs) ? `${result.executionTimeMs} ms` : 'n/a'}</strong>
        </div>
        <div className="insight-box">
          <span>Columns returned</span>
          <strong>{columns.length}</strong>
        </div>
      </div>

      <div className="impact-strip">
        <strong>Result Explanation</strong>
        <p className="muted" style={{ margin: '0.35rem 0 0' }}>
          {resultExplanation || summaryText}
        </p>
      </div>

      <div className="hints-strip">
        <strong>Execution Plan</strong>
        <div className="result-details-grid" style={{ marginTop: '0.85rem' }}>
          <DetailList label="Type" items={[executionType]} />
          <DetailList label="Indexes used" items={indexesUsed} />
        </div>
        <div className="insight-grid" style={{ marginTop: '0.85rem' }}>
          <div className="insight-box">
            <span>Estimated cost</span>
            <strong>{planCost != null ? planCost : 'n/a'}</strong>
          </div>
          <div className="insight-box">
            <span>Rows scanned</span>
            <strong>{plan?.rowsScanned != null ? plan.rowsScanned : result?.rowsScanned != null ? result.rowsScanned : 'n/a'}</strong>
          </div>
        </div>
      </div>

      {columns.length ? (
        <div className="chip-cloud" style={{ marginTop: '1rem' }}>
          {columns.map((column) => (
            <span key={column} className="chip">
              {column}
            </span>
          ))}
        </div>
      ) : null}

      {previewRows.length ? (
        <div className="execution-table-wrap">
          <table className="table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previewRows.map((row, rowIndex) => (
                <tr key={`${rowIndex}-${JSON.stringify(row)}`}>
                  {columns.map((column) => (
                    <td key={`${rowIndex}-${column}`}>{formatCellValue(row[column])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted" style={{ marginTop: '1rem' }}>No row preview was returned for this statement.</p>
      )}
    </Card>
  );
}

function formatCellValue(value) {
  if (value == null) {
    return '';
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

function MetricCard({ label, value, accent = 'indigo' }) {
  return (
    <div className={`metric-card metric-${accent}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function NavButton({ icon, children, active = false, onClick }) {
  return (
    <button type="button" className={`nav-button ${active ? 'is-active' : ''}`} onClick={onClick}>
      {icon}
      <span>{children}</span>
    </button>
  );
}

function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function DetailList({ label, items = [] }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="mini-label" style={{ marginBottom: '0.55rem' }}>{label}</div>
      <div className="chip-cloud">
        {items.map((item) => (
          <span key={item} className="chip">{item}</span>
        ))}
      </div>
    </div>
  );
}