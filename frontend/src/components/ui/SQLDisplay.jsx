import { Card } from '../common/Card.jsx';
import { formatOperationLabel } from '../../utils/formatters.js';

export function SQLDisplay({ result }) {
  if (!result) {
    return (
      <Card>
        <p className="muted">Generated SQL will appear here.</p>
      </Card>
    );
  }

  const generatedSQL = result.generatedSQL || result.sql || '';
  const explanation = result.explanation || '';
  const operation = formatOperationLabel(result.operation || result.operationType || 'SELECT');
  const sourceLabel = [result.provider ? String(result.provider).toUpperCase() : '', result.model].filter(Boolean).join(' / ');
  const tables = Array.isArray(result.tables) ? result.tables : [];
  const columns = Array.isArray(result.columns) ? result.columns : [];
  const hints = Array.isArray(result.executionHints) ? result.executionHints : [];
  const impact = result.impact || null;
  const optimizationSuggestions = Array.isArray(result.optimization?.suggestions)
    ? result.optimization.suggestions
    : [];
  const expectedResult = result.expectedResult || '';
  const executionSummary = result.executionSummary || '';
  const refused = Boolean(result.refused);
  const refusalReason = result.refusalReason || result.explanation || 'The selected role cannot generate this request.';
  const policy = result.policy || null;

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <strong>{operation}</strong>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {sourceLabel ? <span className="badge">{sourceLabel}</span> : null}
          {result.database ? <span className="badge">{result.database}</span> : null}
          {impact?.riskLevel ? <span className="badge">{String(impact.riskLevel).toUpperCase()} RISK</span> : null}
          <span className="badge">Preview</span>
        </div>
      </div>

      {refused ? (
        <div className="impact-strip" style={{ marginTop: '1rem' }}>
          <strong>Policy refusal</strong>
          <p className="muted" style={{ margin: '0.4rem 0 0' }}>
            {refusalReason}
          </p>
          {policy ? (
            <div className="result-details-grid" style={{ marginTop: '0.85rem' }}>
              <DetailList label="Allowed operations" items={policy.allowedOperations || []} />
              <DetailList label="Forbidden operations" items={policy.forbiddenOperations || []} />
              <DetailList label="Allowed tables" items={policy.allowedTables || []} />
              <DetailList label="Forbidden tables" items={policy.forbiddenTables || []} />
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <pre style={{ margin: '1rem 0 0', whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
            <code>{generatedSQL}</code>
          </pre>
          {explanation ? <p className="muted">{explanation}</p> : null}
          {expectedResult || executionSummary ? (
            <div className="impact-strip" style={{ marginTop: '1rem' }}>
              <strong>Result Explanation</strong>
              <p className="muted" style={{ margin: '0.35rem 0 0' }}>
                {executionSummary || expectedResult}
              </p>
            </div>
          ) : null}
        </>
      )}

      {tables.length || columns.length ? (
        <div className="result-details-grid">
          <DetailList label="Tables" items={tables.map((table) => table.name || table)} />
          <DetailList label="Attributes" items={columns} />
        </div>
      ) : null}
      {impact ? (
        <div className="impact-strip">
          <strong>Impact</strong>
          <p className="muted" style={{ margin: '0.35rem 0 0' }}>
            {impact.summary || 'No impact summary available.'}
          </p>
        </div>
      ) : null}
      {optimizationSuggestions.length ? (
        <div className="hints-strip">
          <strong>Optimization Notes</strong>
          <ul className="stack" style={{ paddingLeft: '1.25rem', margin: '0.5rem 0 0' }}>
            {optimizationSuggestions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {hints.length ? (
        <div className="hints-strip">
          <strong>Execution hints</strong>
          <ul className="stack" style={{ paddingLeft: '1.25rem', margin: '0.5rem 0 0' }}>
            {hints.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

function DetailList({ label, items = [] }) {
  if (!items.length) {
    return null;
  }

  return (
    <div>
      <div className="mini-label" style={{ marginBottom: '0.55rem' }}>
        {label}
      </div>
      <div className="chip-cloud">
        {items.map((item) => (
          <span key={item} className="chip">
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
