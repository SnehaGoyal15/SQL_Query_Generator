import { useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { verifyOtp } from '../services/authService.js';
import { useAuth } from '../hooks/useAuth.js';

export default function VerifyLoginOtp() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [otp, setOtp] = useState('');
  const email = location.state?.email || '';

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await verifyOtp({ email, otp });
      login({
        token: response?.data?.token || 'demo-token',
        user: response?.data?.user || { name: 'Demo User', email, role: 'USER' }
      });
      toast.success('Logged in successfully.');
      navigate('/');
    } catch (error) {
      toast.error(error.message || 'OTP verification failed.');
    }
  };

  return (
    <div className="container page">
      <Card>
        <span className="pill">Verify login</span>
        <h1>Confirm the sign-in code</h1>
        <p className="muted">We sent a code to {email || 'your email'}.</p>

        <form className="form" onSubmit={handleSubmit}>
          <Input label="OTP" value={otp} onChange={(event) => setOtp(event.target.value)} required />
          <Button type="submit">Verify and sign in</Button>
        </form>
      </Card>
    </div>
  );
}
