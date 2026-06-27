import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { Button } from '../common/Button.jsx';

const publicLinks = [
  { to: '/', label: 'Home' },
  { to: '/login', label: 'Login' },
  { to: '/register', label: 'Register' }
];

const privateLinks = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/sql-generator', label: 'Generator' },
  { to: '/query-explanation', label: 'Explain' },
  { to: '/history', label: 'History' },
  { to: '/profile', label: 'Profile' },
  { to: '/admin', label: 'Admin' }
];

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const links = isAuthenticated ? [...publicLinks, ...privateLinks] : publicLinks;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-title">
            <span>AI SQL Generator</span>
            <span>Natural language to query workflow</span>
          </span>
        </Link>

        <nav className="navlinks" aria-label="Primary">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {isAuthenticated ? (
            <>
              <span className="pill">{user?.name || 'Signed in'}</span>
              <Button variant="secondary" onClick={handleLogout}>Sign out</Button>
            </>
          ) : (
            <>
              <Link className="app-button secondary" to="/login">Sign in</Link>
              <Link className="app-button primary" to="/register">Get started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
