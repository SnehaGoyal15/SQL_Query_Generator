import { Card } from '../components/common/Card.jsx';
import { useAuth } from '../hooks/useAuth.js';

export default function Profile() {
  const { user } = useAuth();

  return (
    <Card>
      <span className="pill">Profile</span>
      <h1>Your account</h1>
      <p className="muted">This scaffold stores a lightweight session so protected routes stay wired up.</p>

      <div className="split">
        <div>
          <span className="badge">Name</span>
          <p>{user?.name || 'Demo User'}</p>
        </div>
        <div>
          <span className="badge">Email</span>
          <p>{user?.email || 'demo@example.com'}</p>
        </div>
        <div>
          <span className="badge">Role</span>
          <p>{String(user?.role || 'USER').toUpperCase()}</p>
        </div>
      </div>
    </Card>
  );
}
