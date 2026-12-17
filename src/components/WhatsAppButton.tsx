import { useLocation } from 'react-router-dom';
import { whatsappUrl } from '../api/client';

/** Speech-bubble + handset glyph (WhatsApp style) */
export function WhatsAppIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.9L2.3 21.7l4.7-1.2A9.8 9.8 0 1 0 12 2.2z" />
      <g transform="translate(6.4 6.4) scale(0.45)">
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </g>
    </svg>
  );
}

/** Floating "contact us" button – opens WhatsApp with the Marathi order message. Hidden until VITE_CONTACT_WHATSAPP is set. */
export default function WhatsAppButton() {
  const { pathname } = useLocation();
  const href = whatsappUrl();
  if (!href || pathname === '/login' || pathname === '/register') return null;
  return (
    <a className="wa-fab" href={href} target="_blank" rel="noreferrer" aria-label="Contact us on WhatsApp">
      <WhatsAppIcon size={30} />
      <span className="wa-fab__label">Contact us</span>
    </a>
  );
}
