import { Card } from '../common/Card.jsx';
import { formatDate, truncate } from '../../utils/formatters.js';

export function HistoryItem({ item }) {
  const metadata = item.metadata || {};
  const executionStatus = String(item.executionStatus || metadata.executionStatus || 'draft').toUpperCase();
  const generatedSql = item.generatedSQL || 'No SQL generated for this entry.';

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
        <strong>{truncate(item.prompt, 42)}</strong>
        <span className="badge">{formatDate(item.createdAt)}</span>
      </div>
      <div className="chip-cloud" style={{ marginTop: '0.85rem' }}>
        {item.operationType ? <span className="chip">{item.operationType}</span> : null}
        {item.role ? <span className="chip">{String(item.role).toUpperCase()}</span> : null}
        {item.database ? <span className="chip">{item.database}</span> : null}
        {executionStatus ? <span className="chip">{executionStatus}</span> : null}
        {item.executionTimeMs != null && Number.isFinite(Number(item.executionTimeMs)) ? <span className="chip">{`${item.executionTimeMs} ms`}</span> : null}
        {metadata?.impact?.riskLevel ? <span className="chip">{metadata.impact.riskLevel} risk</span> : null}
      </div>
      <pre style={{ margin: '1rem 0 0', whiteSpace: 'pre-wrap' }}>
        <code>{generatedSql}</code>
      </pre>
      {item.executedSQL ? (
        <div style={{ marginTop: '0.85rem' }}>
          <div className="mini-label" style={{ marginBottom: '0.45rem' }}>Executed SQL</div>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            <code>{item.executedSQL}</code>
          </pre>
        </div>
      ) : null}
      {item.executionSummary ? <p className="muted">{item.executionSummary}</p> : null}
      {item.explanation ? <p className="muted">{item.explanation}</p> : null}
    </Card>
  );
}
