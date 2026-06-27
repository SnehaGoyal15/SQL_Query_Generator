import { Card } from '../components/common/Card.jsx';
import { rolePermissions } from '../constants/permissions.js';
import { usePermissions } from '../hooks/usePermissions.js';

export default function AdminPanel() {
  const { role } = usePermissions();

  return (
    <div className="stack">
      <Card>
        <span className="pill">Admin</span>
        <h1>Administration controls</h1>
        <p className="muted">Role-based controls are scaffolded here for users with elevated access.</p>
      </Card>

      <Card>
        <h3>Current role</h3>
        <p>{role}</p>
      </Card>

      <Card>
        <h3>Permission map</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Permissions</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(rolePermissions).map(([key, permissions]) => (
              <tr key={key}>
                <td>{key}</td>
                <td>{permissions.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
