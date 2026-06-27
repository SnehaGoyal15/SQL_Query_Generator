import { Card } from '../common/Card.jsx';

export function SecurityAdvisory({ warnings = [] }) {
  return (
    <Card>
      <h3>Security Review</h3>
      {warnings.length ? (
        <ul className="stack" style={{ paddingLeft: '1.25rem', marginBottom: 0 }}>
          {warnings.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">No security warnings detected.</p>
      )}
    </Card>
  );
}

