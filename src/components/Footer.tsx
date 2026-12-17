import { Link } from 'react-router-dom';
import { imgProps } from '../api/images';
import { Mail, MapPin, Phone } from 'lucide-react';
import { config, hasContactInfo, whatsappUrl } from '../api/client';
import { WhatsAppIcon } from './WhatsAppButton';
import '../styles/App.css';

export default function Footer() {
  const { phone, whatsapp, email, address } = config.contact;
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <img {...imgProps('logo')} alt="Yadav Bandhu" loading="lazy" />
          <p>Fresh paneer. Order easily as a guest.</p>
        </div>

        <nav aria-label="Footer navigation">
          <h2 className="footer__title">Menu</h2>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/#product">Our paneer</Link></li>
            <li><Link to="/#how">How to order</Link></li>
            <li><Link to="/#story">Our story</Link></li>
            <li><Link to="/#faq">FAQ</Link></li>
            <li><Link to="/checkout">Cart / Checkout</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className="footer__title">Contact</h2>
          {hasContactInfo ? (
            <ul>
              {phone && <li><a href={`tel:${phone}`}><Phone size={16} /> {phone}</a></li>}
              {whatsapp && <li><a href={whatsappUrl() ?? '#'} target="_blank" rel="noreferrer"><WhatsAppIcon size={18} /> WhatsApp</a></li>}
              {email && <li><a href={`mailto:${email}`}><Mail size={16} /> {email}</a></li>}
              {address && <li className="footer__address"><MapPin size={16} /> {address}</li>}
            </ul>
          ) : (
            <p className="footer__muted">Contact details will be available soon.</p>
          )}
        </div>
      </div>

      <div className="container footer__bottom">
        <span>© {new Date().getFullYear()} Yadav Bandhu. All rights reserved.</span>
      </div>
    </footer>
  );
}
