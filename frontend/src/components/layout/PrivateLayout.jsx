import { Navbar } from '../ui/Navbar.jsx';
import { Footer } from '../ui/Footer.jsx';

export function PrivateLayout({ children }) {
  return (
    <div className="shell">
      <Navbar />
      <main>
        <div className="container page">{children}</div>
      </main>
      <Footer />
    </div>
  );
}

