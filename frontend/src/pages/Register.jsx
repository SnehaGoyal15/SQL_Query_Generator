import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { register } from '../services/authService.js';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleChange = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      await register(form);
      toast.success('Verification code prepared.');
      navigate('/verify-register-otp', { state: { email: form.email, name: form.name } });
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
        <p className="muted">Create a starter account and move straight into the OTP verification step.</p>

        <form className="form" onSubmit={handleSubmit}>
          <Input label="Name" value={form.name} onChange={handleChange('name')} required />
          <Input label="Email" type="email" value={form.email} onChange={handleChange('email')} required />
          <Input label="Password" type="password" value={form.password} onChange={handleChange('password')} required />
          <Button type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Create account'}
          </Button>
        </form>
      </Card>

      <Card>
        <h3>Architecture aligned</h3>
        <p className="muted">
          This project keeps authentication, SQL generation, history, and admin concerns in separate layers as the
          document described.
        </p>
      </Card>
    </div>
  );
}
