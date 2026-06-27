import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Cpu,
  Copy,
  Database,
  History,
  Info,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Zap,
  Check,
  LogIn,
  UserPlus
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
import { fetchHistory, saveHistoryEntry } from '../services/historyService.js';
import { generateSql } from '../services/sqlService.js';
import { GUEST_QUERY_LIMIT, addGuestQuery, readGuestWorkspace } from '../utils/guestWorkspace.js';

const DATABASES = [
  {
    id: 'company_db',
    label: 'CompanyDB',
    subtitle: 'Corporate Management',
    tables: ['Employees', 'Departments', 'Projects', 'Payroll'],
    defaultPrompt: 'Show all employees combined with department name whose salary is greater than 50000 ordered by higher salary first',
    examples: ['IT high earners', 'Department wise payroll', 'Check PII sensitive columns']
  },
  {
    id: 'ecommerce_db',
    label: 'EcommerceDB',
    subtitle: 'Retail Orders',
    tables: ['Customers', 'Orders', 'Products', 'Payments'],
    defaultPrompt: 'Find top 3 customers who spent more than 4000 total across all completed orders',
    examples: ['Top customers by revenue', 'Repeat purchase trends', 'Product stock alert']
  },
  {
    id: 'university_db',
    label: 'UniversityDB',
    subtitle: 'Academic Records',
    tables: ['Students', 'Courses', 'Enrollments', 'Results'],
    defaultPrompt: 'Find the top 5 students with the highest CGPA',
    examples: ['Top CGPA students', 'Course enrollment report', 'Results by semester']
  }
];

const ROLE_OPTIONS = [
  { value: 'GUEST', label: 'Guest', description: 'Limited preview mode for first-time visitors.' },
  { value: 'USER', label: 'User', description: 'Safe default mode for basic query drafts.' },
  { value: 'EMPLOYEE', label: 'Employee', description: 'Own data access for account-level work.' },
  { value: 'STUDENT', label: 'Student', description: 'Read-only query drafting for SELECT queries.' },
  { value: 'MANAGER', label: 'Manager', description: 'Department operations and team workflows.' },
  { value: 'ADMIN', label: 'Admin', description: 'Broader simulated database access.' },
  { value: 'SUPER_ADMIN', label: 'Super Admin', description: 'Unrestricted simulation context.' }
];

function createId() {
  return globalThis.crypto?.randomUUID?.() || `query-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getRoleFromSession(role) {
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

function getAllowedTables(database, role) {
  if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MANAGER') {
    return database.tables;
  }

  if (role === 'USER' || role === 'EMPLOYEE') {
    return database.tables.slice(0, Math.min(3, database.tables.length));
  }

  return database.tables.slice(0, Math.min(2, database.tables.length));
}

function getRoleDescription(role) {
  return ROLE_OPTIONS.find((item) => item.value === role)?.description || 'Preview mode.';
}

function normalizeGeneratedResponse(data) {
  const generatedSQL = data?.generatedSQL || data?.sql || 'SELECT 1;';
  const operation = data?.operation || generatedSQL.split(/\s+/)[0]?.toUpperCase() || 'SELECT';
  const alternatives = Array.isArray(data?.alternatives) && data.alternatives.length
    ? data.alternatives
    : [{ label: 'Primary draft', operation, sql: generatedSQL }];

  return {
    prompt: data?.prompt || '',
    generatedSQL,
    operation,
    explanation: data?.explanation || 'Generated query draft.',
    alternatives,
    validation: data?.validation || { valid: true, warnings: [], issues: [] },
    optimization: data?.optimization || { suggestions: [] },
    security: data?.security || { promptWarnings: [], sqlWarnings: [] },
    provider: data?.provider || null,
    model: data?.model || null
  };
}

export default function Home() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();

  const [guestWorkspace, setGuestWorkspace] = useState(() => readGuestWorkspace());
  const [databaseId, setDatabaseId] = useState('company_db');
  const [prompt, setPrompt] = useState(DATABASES[0].defaultPrompt);
  const [tablesScope, setTablesScope] = useState(DATABASES[0].tables.join(', '));
  const [loading, setLoading] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);
  const [selectedAlternativeIndex, setSelectedAlternativeIndex] = useState(0);
  const [historyItems, setHistoryItems] = useState([]);
  const [copied, setCopied] = useState(false);

  const activeDatabase = useMemo(
    () => DATABASES.find((item) => item.id === databaseId) || DATABASES[0],
    [databaseId]
  );

  const currentRole = useMemo(() => (isAuthenticated ? getRoleFromSession(user?.role) : 'GUEST'), [isAuthenticated, user?.role]);
  const roleLabel = useMemo(
    () => ROLE_OPTIONS.find((item) => item.value === currentRole)?.label || 'Guest',
    [currentRole]
  );
  const roleDescription = useMemo(() => getRoleDescription(currentRole), [currentRole]);
  const allowedTables = useMemo(() => getAllowedTables(activeDatabase, currentRole), [activeDatabase, currentRole]);
  const guestRemaining = Math.max(0, GUEST_QUERY_LIMIT - guestWorkspace.count);
  const guestLocked = !isAuthenticated && guestWorkspace.count >= GUEST_QUERY_LIMIT;
  const effectiveHistory = isAuthenticated ? historyItems : guestWorkspace.history;
  const selectedAlternative = currentResult?.alternatives?.[selectedAlternativeIndex] || currentResult?.alternatives?.[0];
  const selectedSql = selectedAlternative?.sql || currentResult?.generatedSQL || '';
  const securityWarnings = [
    `Current role: ${roleLabel}`,
    `Allowed tables: ${allowedTables.join(', ') || 'None'}`,
    ...(currentResult?.security?.promptWarnings || []),
    ...(currentResult?.security?.sqlWarnings || [])
  ];

  useEffect(() => {
    setPrompt(activeDatabase.defaultPrompt);
    setTablesScope(activeDatabase.tables.join(', '));
    setCurrentResult(null);
    setSelectedAlternativeIndex(0);
    setCopied(false);
  }, [activeDatabase]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchHistory()
        .then((response) => {
          setHistoryItems(Array.isArray(response.data) ? response.data : []);
        })
        .catch(() => {
          setHistoryItems([]);
        });
      return;
    }

    const stored = readGuestWorkspace();
    setGuestWorkspace(stored);
    setHistoryItems(stored.history);
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (!isAuthenticated) {
      setHistoryItems(guestWorkspace.history);
    }
  }, [guestWorkspace, isAuthenticated]);

  const handleGenerate = async () => {
    const trimmedPrompt = prompt.trim();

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
        schema: activeDatabase.id,
        database: activeDatabase.label,
        tables: tablesScope.split(',').map((item) => item.trim()).filter(Boolean)
      });

      const normalized = normalizeGeneratedResponse(response?.data);
      setCurrentResult(normalized);
      setSelectedAlternativeIndex(0);
      setCopied(false);

      const historyEntry = {
        id: createId(),
        prompt: trimmedPrompt,
        generatedSQL: normalized.generatedSQL,
        explanation: normalized.explanation,
        createdAt: new Date().toISOString(),
        role: currentRole,
        database: activeDatabase.label
      };

      if (isAuthenticated) {
        const saved = await saveHistoryEntry(historyEntry);
        const savedEntry = saved?.data || historyEntry;
        setHistoryItems((current) => [savedEntry, ...current.filter((item) => item.id !== savedEntry.id)].slice(0, 10));
      } else {
        const nextWorkspace = addGuestQuery(historyEntry);
        setGuestWorkspace(nextWorkspace);
        setHistoryItems(nextWorkspace.history);
      }

      toast.success('SQL draft generated.');
    } catch (error) {
      toast.error(error.message || 'Unable to generate SQL.');
    } finally {
      setLoading(false);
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
    setPrompt(activeDatabase.defaultPrompt);
    setTablesScope(activeDatabase.tables.join(', '));
    setCurrentResult(null);
    setSelectedAlternativeIndex(0);
    setCopied(false);
    toast('Workspace reset.');
  };

  const handleClearWorkspace = () => {
    handleResetWorkspace();
  };

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const totalQueries = isAuthenticated ? historyItems.length : guestWorkspace.count;
  const efficiencyScore = currentResult ? Math.max(56, 96 - Math.min(30, trimmedPromptLength(prompt) / 2)) : 0;
  const currentModeLabel = isAuthenticated ? `Signed in as ${user?.name || 'User'}` : `Guest ${guestWorkspace.count}/${GUEST_QUERY_LIMIT}`;

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div>
          <div className="workspace-brand">
            <div className="workspace-brand-mark">S</div>
            <div>
              <h1>SQLGen AI</h1>
              <p>Guest-first query workspace</p>
            </div>
          </div>

          <Card className="sidebar-metrics">
            <div className="section-kicker">Metrics Console</div>
            <div className="metrics-grid">
              <MetricCard label="Total queries" value={totalQueries} accent="indigo" />
              <MetricCard label={isAuthenticated ? 'Unlimited' : 'Free left'} value={isAuthenticated ? 'Unlimited' : guestRemaining} accent="emerald" />
            </div>
          </Card>

          <nav className="workspace-nav">
            <div className="section-kicker">Workspace Tools</div>
            <NavButton icon={<Cpu size={18} />} active onClick={() => scrollToSection('generator-section')}>
              SQL Generator
            </NavButton>
            <NavButton icon={<Database size={18} />} onClick={() => scrollToSection('schema-section')}>
              Schema Catalogs
            </NavButton>
            <NavButton icon={<History size={18} />} onClick={() => scrollToSection('history-section')}>
              Saved Queries
            </NavButton>
            <NavButton icon={<ShieldAlert size={18} />} onClick={() => scrollToSection('security-section')}>
              Security Advisory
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

          <Button type="button" variant="secondary" onClick={() => navigate('/register')}>
            <UserPlus size={16} />
            Create Custom Account
          </Button>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <div className="workspace-database-select">
            <div className="section-kicker">Active Database</div>
            <Select value={databaseId} onChange={(event) => setDatabaseId(event.target.value)}>
              {DATABASES.map((database) => (
                <option key={database.id} value={database.id}>
                  {database.label} ({database.subtitle})
                </option>
              ))}
            </Select>
          </div>

          <div className="workspace-top-actions">
            <span className="status-chip">
              <span className="status-dot" />
              {currentModeLabel}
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
                  <h2>Tell the assistant what query you need</h2>
                </div>
                <span className="context-pill">{roleLabel} Context</span>
              </div>

              {guestLocked && !isAuthenticated ? (
                <div className="login-gate">
                  <div>
                    <strong>You've used your 5 free generations.</strong>
                    <p>Log in to keep generating, save history, and unlock your account-aware workspace.</p>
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

              <label className="prompt-field stack">
                <span className="badge">Prompt</span>
                <textarea
                  className="app-textarea workspace-textarea"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  disabled={guestLocked && !isAuthenticated}
                  placeholder="Describe the query in plain language"
                />
              </label>

              <div className="workspace-split">
                <Input
                  label="Tables in scope"
                  value={tablesScope}
                  onChange={(event) => setTablesScope(event.target.value)}
                  hint="Comma-separated tables used to guide generation."
                  disabled={guestLocked && !isAuthenticated}
                />
                <div className="stack" style={{ alignSelf: 'stretch', justifyContent: 'center', padding: '0.75rem 1rem', border: '1px solid rgba(148, 163, 184, 0.2)', borderRadius: '1rem', background: 'rgba(15, 23, 42, 0.2)' }}>
                  <span className="badge">Assigned role</span>
                  <strong>{roleLabel}</strong>
                  <p className="muted" style={{ margin: 0 }}>
                    {roleDescription} Read only.
                  </p>
                </div>
              </div>

              <div className="example-row">
                <span className="example-label">Quick examples:</span>
                <div className="example-chips">
                  {activeDatabase.examples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      className="example-chip"
                      onClick={() => setPrompt(example)}
                      disabled={guestLocked && !isAuthenticated}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>

              <div className="prompt-footer">
                <p className="muted">
                  Generating against preset tables listed in <strong>Schema Catalogs</strong>.
                </p>
                <div className="prompt-actions">
                  <Button type="button" variant="secondary" onClick={handleClearWorkspace}>
                    <Trash2 size={16} />
                    Clear
                  </Button>
                  <Button
                    type="button"
                    className="generate-button"
                    onClick={handleGenerate}
                    disabled={loading || (guestLocked && !isAuthenticated)}
                  >
                    <Zap size={18} />
                    {loading ? 'Generating...' : isAuthenticated ? 'Generate SQL Draft' : 'Generate Free SQL'}
                  </Button>
                </div>
              </div>
            </Card>

            <section className="result-stack">
              <div className="result-actions-bar">
                <div>
                  <div className="section-kicker">Generated Queries</div>
                  <h3>{currentResult ? 'Pick the most suitable query variant' : 'No query generated yet'}</h3>
                </div>
                <Button type="button" variant="secondary" onClick={handleCopySql} disabled={!selectedSql}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy SQL'}
                </Button>
              </div>

              {currentResult ? (
                <>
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

                  <SQLDisplay
                    result={{
                      operation: selectedAlternative?.operation || currentResult.operation,
                      generatedSQL: selectedSql,
                      explanation: currentResult.explanation,
                      provider: currentResult.provider,
                      model: currentResult.model
                    }}
                  />

                  <div className="result-meta-grid">
                    <Card className="mini-card">
                      <div className="mini-label">Validation</div>
                      <strong>{currentResult.validation?.valid ? 'Passed' : 'Needs attention'}</strong>
                      <p className="muted">
                        {currentResult.validation?.issues?.length
                          ? currentResult.validation.issues.join(', ')
                          : 'Schema and syntax checks look clean for this draft.'}
                      </p>
                    </Card>
                    <QueryOptimizerPanel
                      className="mini-card"
                      suggestions={currentResult.optimization?.suggestions || []}
                    />
                  </div>
                </>
              ) : (
                <Card className="empty-state">
                  <p className="muted">
                    Your generated query, explanation, and alternatives will appear here. Guest users can generate up to 5 queries before login.
                  </p>
                </Card>
              )}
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
                  <div className="section-kicker">Schema Catalogs</div>
                  <h3>{activeDatabase.label} structure</h3>
                </div>
                <Database size={18} />
              </div>

              <div className="schema-tables">
                {activeDatabase.tables.map((table) => (
                  <div key={table} className="schema-table-row">
                    <span>{table}</span>
                    <span className="schema-pill">allowed</span>
                  </div>
                ))}
              </div>

              <div className="schema-meta">
                <div>
                  <small className="muted">Allowed tables</small>
                  <strong>{allowedTables.join(', ')}</strong>
                </div>
                <div>
                  <small className="muted">Role note</small>
                  <strong>{roleDescription}</strong>
                </div>
              </div>
            </Card>

            <Card>
              <div className="card-head">
                <div>
                  <div className="section-kicker">Query Insights</div>
                  <h3>AI Performance and Efficiency Score</h3>
                </div>
                <Sparkles size={18} />
              </div>

              <div className="insight-metric">
                <div className="insight-metric-head">
                  <span>Query Efficiency Meter</span>
                  <strong>{efficiencyScore}%</strong>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${efficiencyScore}%` }} />
                </div>
              </div>

              <div className="insight-grid">
                <div className="insight-box">
                  <span>Total runs</span>
                  <strong>{totalQueries}</strong>
                </div>
                <div className="insight-box">
                  <span>Guest limit</span>
                  <strong>{isAuthenticated ? 'Unlimited' : `${guestWorkspace.count}/5`}</strong>
                </div>
                <div className="insight-box">
                  <span>Database</span>
                  <strong>{activeDatabase.label}</strong>
                </div>
                <div className="insight-box">
                  <span>Mode</span>
                  <strong>{roleLabel}</strong>
                </div>
              </div>

              <div className="insight-note">
                <Info size={16} />
                <span>
                  Guest users can generate up to <strong>5</strong> SQL drafts before the login gate appears.
                </span>
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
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

function trimmedPromptLength(value) {
  return String(value || '').trim().length;
}
