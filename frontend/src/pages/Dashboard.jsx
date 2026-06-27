import { Card } from '../components/common/Card.jsx';
import { useAuth } from '../hooks/useAuth.js';

export default function Dashboard() {
  const { user } = useAuth();

  const cards = [
    { label: 'Role', value: String(user?.role || 'USER').toUpperCase() },
    { label: 'Workspace', value: 'Split frontend/backend' },
    { label: 'Mode', value: 'Scaffold ready' }
  ];

  return (
    <div className="stack">
      <Card>
        <span className="pill">Dashboard</span>
        <h1>Good to see you{user?.name ? `, ${user.name}` : ''}</h1>
        <p className="muted">This is the protected hub for query generation, review, and history.</p>
      </Card>

      <div className="card-grid">
        {cards.map((card) => (
          <Card key={card.label}>
            <span className="badge">{card.label}</span>
            <h3>{card.value}</h3>
          </Card>
        ))}
      </div>
    </div>
  );
}
