import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { RoleSelector } from '../components/ui/RoleSelector.jsx';
import { register } from '../services/authService.js';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'USER' // Default to USER
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleRoleChange = (role) => {
    setForm((current) => ({ ...current, role }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      await register(form);
      toast.success('Verification code sent to your email.');
      navigate('/verify-register-otp', {
        state: {
          email: form.email,
          name: form.name,
          role: form.role
        }
      });
    } catch (error) {
      toast.error(error.message || 'Unable to start registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container page split">
      <Card>
        <span className="pill">Create account</span>
        <h1>Join the workspace</h1>
        <p className="muted">
          Create your account and choose your initial role.
        </p>

        <form className="form" onSubmit={handleSubmit}>
          <Input
            label="Full Name"
            value={form.name}
            onChange={handleChange('name')}
            placeholder="Enter your full name"
            required
          />
          <Input
            label="Email Address"
            type="email"
            value={form.email}
            onChange={handleChange('email')}
            placeholder="you@example.com"
            required
          />
          <Input
            label="Password"
            type="password"
            value={form.password}
            onChange={handleChange('password')}
            placeholder="Min 6 characters"
            required
          />

          <RoleSelector
            mode="registration"
            value={form.role}
            onChange={handleRoleChange}
            label="Select your role"
          />

          <Button type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="muted" style={{ marginTop: '1rem', fontSize: '0.85rem' }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </Card>

      <Card>
        <h3>Role-Based Access Control</h3>
        <p className="muted">
          This application uses role-based access control to manage permissions.
        </p>

        <div className="stack" style={{ marginTop: '1rem' }}>
          <span className="badge">Registration Roles:</span>
          <ul className="stack" style={{ paddingLeft: '1.25rem', marginBottom: 0 }}>
            <li>
              <strong>User</strong> - Standard access: SELECT, INSERT, UPDATE
              <br />
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                Ideal for regular users who need to query and modify data.
              </span>
            </li>
            <li>
              <strong>Admin</strong> - Elevated access: Full CRUD + schema management
              <br />
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                Can manage users, roles, and database schema.
              </span>
            </li>
          </ul>

          <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(15, 118, 110, 0.08)', borderRadius: '0.75rem' }}>
            <span className="badge" style={{ background: 'rgba(15, 118, 110, 0.12)', color: '#0f766e' }}>
              💡 How it works
            </span>
            <p className="muted" style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
              After registration, Admins can assign other roles (Student, Employee, Manager, Super Admin) through the Admin Panel.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

// Import Link for the "Sign in" link
import { Link } from 'react-router-dom';