import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { RoleBadge } from '../components/ui/RoleBadge.jsx';
import { RoleSelector } from '../components/ui/RoleSelector.jsx';
import { usePermissions } from '../hooks/usePermissions.js';
import { fetchUsers, updateUserRole } from '../services/adminService.js';
import { formatDate } from '../utils/formatters.js';

export default function AdminPanel() {
  const { role, can } = usePermissions();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);

  // Check if user has admin permissions
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';

  useEffect(() => {
    if (!isAdmin) {
      toast.error('You do not have permission to access the admin panel.');
      return;
    }
    loadUsers();
  }, [isAdmin]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await fetchUsers();
      setUsers(response.data || []);
    } catch (error) {
      toast.error(error.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    setUpdating(userId);
    try {
      await updateUserRole(userId, { role: newRole });
      // Update local state
      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId ? { ...user, role: newRole } : user
        )
      );
      toast.success('Role updated successfully.');
    } catch (error) {
      toast.error(error.message || 'Unable to update role.');
    } finally {
      setUpdating(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="container page">
        <Card>
          <h1>Access Denied</h1>
          <p className="muted">You do not have permission to access the admin panel.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="stack">
      <Card>
        <div className="card-head">
          <div>
            <span className="pill">Admin Panel</span>
            <h1>User Role Management</h1>
            <p className="muted">
              As an Admin, you can manage roles for all users. 
              {role === 'SUPER_ADMIN' ? ' You have full access to all roles.' : ''}
            </p>
          </div>
          <Button variant="secondary" onClick={loadUsers} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </Button>
        </div>
      </Card>

      <Card>
        <div className="card-head">
          <div>
            <h3>All Users</h3>
            <p className="muted">{users.length} users found</p>
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="muted">No users found.</p>
        ) : (
          <div className="table-responsive" style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Current Role</th>
                  <th>Change Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <RoleBadge role={user.role} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <RoleSelector
                          mode="admin"
                          value={user.role || 'USER'}
                          onChange={(newRole) => handleRoleChange(user.id, newRole)}
                          disabled={updating === user.id || user.id === 'current-user'}
                          label=""
                        />
                        {updating === user.id && (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            Updating...
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>
                      {user.isVerified ? (
                        <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#047857' }}>
                          Verified
                        </span>
                      ) : (
                        <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#b45309' }}>
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h3>Role Permissions Overview</h3>
        <div className="table-responsive" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Role</th>
                <th>SELECT</th>
                <th>INSERT</th>
                <th>UPDATE</th>
                <th>DELETE</th>
                <th>CREATE</th>
                <th>ALTER</th>
                <th>DROP</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><RoleBadge role="GUEST" /></td>
                <td>✅</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
              </tr>
              <tr>
                <td><RoleBadge role="USER" /></td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
              </tr>
              <tr>
                <td><RoleBadge role="STUDENT" /></td>
                <td>✅</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
              </tr>
              <tr>
                <td><RoleBadge role="EMPLOYEE" /></td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
              </tr>
              <tr>
                <td><RoleBadge role="MANAGER" /></td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>❌</td>
                <td>❌</td>
                <td>❌</td>
              </tr>
              <tr>
                <td><RoleBadge role="ADMIN" /></td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>❌</td>
              </tr>
              <tr>
                <td><RoleBadge role="SUPER_ADMIN" /></td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
                <td>✅</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginTop: '1rem', fontSize: '0.85rem' }}>
          ✅ Allowed | ❌ Not Allowed
        </p>
      </Card>
    </div>
  );
}