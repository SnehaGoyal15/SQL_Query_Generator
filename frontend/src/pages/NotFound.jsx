import { Link } from 'react-router-dom';
import { Card } from '../components/common/Card.jsx';

export default function NotFound() {
  return (
    <div className="container page">
      <Card>
        <span className="pill">404</span>
        <h1>Page not found</h1>
        <p className="muted">The route you requested does not exist in this scaffold yet.</p>
        <Link className="app-button primary" to="/">
          Back home
        </Link>
      </Card>
    </div>
  );
}
