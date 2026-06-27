import { Navbar } from '../ui/Navbar.jsx';
import { Footer } from '../ui/Footer.jsx';

export function PublicLayout({ children }) {
  return (
    <div className="shell">
      <Navbar />
      <main>{children}</main>
      <Footer />
    </div>
  );
}

