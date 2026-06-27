import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { login } from '../services/authService.js';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      await login({ email });
      toast.success('Login code prepared.');
      navigate('/verify-login-otp', { state: { email } });
    } catch (error) {
      toast.error(error.message || 'Unable to start login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container page split">
      <Card>
        <span className="pill">Sign in</span>
        <h1>Welcome back</h1>
        <p className="muted">Request a login code and continue into the protected workspace.</p>

        <form className="form" onSubmit={handleSubmit}>
          <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <Button type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Send login code'}
          </Button>
        </form>
      </Card>

      <Card>
        <h3>What happens next?</h3>
        <ul className="stack" style={{ paddingLeft: '1.25rem' }}>
          <li>The API sends or simulates an OTP.</li>
          <li>You confirm the code on the verification screen.</li>
          <li>The session is stored for the protected routes.</li>
        </ul>
      </Card>
    </div>
  );
}

