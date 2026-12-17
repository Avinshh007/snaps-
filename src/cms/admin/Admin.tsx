import { ArrowLeft } from 'lucide-react';
import logo from '../../assets/logo.png';
import './admin.css';

export default function Admin() {
  return (
    <main className="cms-maintenance">
      <section className="cms-maintenance__panel" aria-labelledby="management-heading">
        <div className="cms-maintenance__brand">
          <img src={logo} alt="Snap Stories" />
          <span>Management</span>
        </div>
        <h1 id="management-heading">Content editing is paused</h1>
        <p>The management dashboard, sign-in, and media uploads are unavailable while a replacement content system is being selected.</p>
        <a href="/"><ArrowLeft aria-hidden="true" size={18} /> Back to website</a>
      </section>
    </main>
  );
}
