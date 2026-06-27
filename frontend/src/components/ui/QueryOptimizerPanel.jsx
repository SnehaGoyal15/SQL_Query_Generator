import { Card } from '../common/Card.jsx';

export function QueryOptimizerPanel({ suggestions = [], className = '' }) {
  return (
    <Card className={className}>
      <h3>Optimization Notes</h3>
      {suggestions.length ? (
        <ul className="stack" style={{ paddingLeft: '1.25rem', marginBottom: 0 }}>
          {suggestions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">No optimization suggestions yet.</p>
      )}
    </Card>
  );
}
