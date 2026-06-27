import { useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '../components/common/Card.jsx';
import { Input } from '../components/common/Input.jsx';
import { Button } from '../components/common/Button.jsx';
import { verifyOtp } from '../services/authService.js';
import { useAuth } from '../hooks/useAuth.js';
import { RoleBadge } from '../components/ui/RoleBadge.jsx';

export default function VerifyRegisterOtp() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const email = location.state?.email || '';
  const name = location.state?.name || 'New User';
  const selectedRole = location.state?.role || 'USER';

  // If no email, redirect to registration
  if (!email) {
    navigate('/register');
    return null;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await verifyOtp({ email, otp });

      // Use the role from registration, or fallback to what the backend returns
      const userRole = selectedRole || response?.data?.user?.role || 'USER';

      login({
        token: response?.data?.token || 'demo-token',
        user: response?.data?.user || {
          name,
          email,
          role: userRole
        }
      });

      toast.success('Registration verified successfully!');
      navigate('/');
    } catch (error) {
      toast.error(error.message || 'OTP verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      // Call the register endpoint again to resend OTP
      await register({ email, name, role: selectedRole });
      toast.success('New OTP sent to your email.');
    } catch (error) {
      toast.error(error.message || 'Unable to resend OTP.');
    }
  };

  return (
    <div className="container page">
      <Card>
        <span className="pill">Verify registration</span>
        <h1>Enter your verification code</h1>

        <div className="stack" style={{ marginTop: '1rem' }}>
          <p className="muted">
            We sent a 6-digit code to <strong>{email}</strong>
          </p>
          <div className="chip-cloud">
            <span className="badge">Name: {name}</span>
            <span className="badge">
              Role: <RoleBadge role={selectedRole} />
            </span>
          </div>
        </div>

        <form className="form" onSubmit={handleSubmit}>
          <Input
            label="OTP Code"
            value={otp}
            onChange={(event) => setOtp(event.target.value)}
            placeholder="Enter 6-digit code"
            required
            maxLength={6}
          />
          <Button type="submit" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify and continue'}
          </Button>
        </form>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            onClick={handleResendOtp}
            className="app-button secondary"
            style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
          >
            Resend OTP
          </button>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Didn't receive the code? Check your spam folder.
          </span>
        </div>
      </Card>
    </div>
  );
}

// Import register for resend functionality
import { register } from '../services/authService.js';