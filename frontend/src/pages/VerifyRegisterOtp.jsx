import { useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { verifyOtp } from '../services/authService.js';
import { useAuth } from '../hooks/useAuth.js';

export default function VerifyRegisterOtp() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [otp, setOtp] = useState('');
  const email = location.state?.email || '';
  const name = location.state?.name || 'New User';

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await verifyOtp({ email, otp });
      login({
        token: response?.data?.token || 'demo-token',
        user: response?.data?.user || { name, email, role: 'USER' }
      });
      toast.success('Registration verified.');
      navigate('/');
    } catch (error) {
      toast.error(error.message || 'OTP verification failed.');
    }
  };

  return (
    <div className="container page">
      <Card>
        <span className="pill">Verify registration</span>
        <h1>Enter your code</h1>
        <p className="muted">We sent a code to {email || 'your email'}.</p>

        <form className="form" onSubmit={handleSubmit}>
          <Input label="OTP" value={otp} onChange={(event) => setOtp(event.target.value)} required />
          <Button type="submit">Verify and continue</Button>
        </form>
      </Card>
    </div>
  );
}
