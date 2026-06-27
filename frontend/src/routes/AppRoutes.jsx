import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import { PublicLayout } from '../components/layout/PublicLayout.jsx';
import { PrivateLayout } from '../components/layout/PrivateLayout.jsx';

import Home from '../pages/HomeWorkspace.jsx';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';
import VerifyRegisterOtp from '../pages/VerifyRegisterOtp.jsx';
import VerifyLoginOtp from '../pages/VerifyLoginOtp.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import SqlGenerator from '../pages/SqlGenerator.jsx';
import QueryExplanation from '../pages/QueryExplanation.jsx';
import History from '../pages/History.jsx';
import Profile from '../pages/Profile.jsx';
import AdminPanel from '../pages/AdminPanel.jsx';
import NotFound from '../pages/NotFound.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<PublicLayout><Login /></PublicLayout>} />
      <Route path="/register" element={<PublicLayout><Register /></PublicLayout>} />
      <Route path="/verify-register-otp" element={<PublicLayout><VerifyRegisterOtp /></PublicLayout>} />
      <Route path="/verify-login-otp" element={<PublicLayout><VerifyLoginOtp /></PublicLayout>} />
      
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <PrivateLayout>
              <Dashboard />
            </PrivateLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sql-generator"
        element={
          <ProtectedRoute>
            <PrivateLayout>
              <SqlGenerator />
            </PrivateLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/query-explanation"
        element={
          <ProtectedRoute>
            <PrivateLayout>
              <QueryExplanation />
            </PrivateLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <PrivateLayout>
              <History />
            </PrivateLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <PrivateLayout>
              <Profile />
            </PrivateLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <PrivateLayout>
              <AdminPanel />
            </PrivateLayout>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
    </Routes>
  );
}