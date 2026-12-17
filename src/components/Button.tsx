import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Variant = 'primary' | 'secondary' | 'light' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
  /** When set, renders a router <Link> styled as a button. */
  to?: string;
  children: ReactNode;
}

export default function Button({ variant = 'primary', size = 'md', loading = false, block = false, to, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  const classes = ['btn', `btn--${variant}`, size !== 'md' ? `btn--${size}` : '', block ? 'btn--block' : '', className].filter(Boolean).join(' ');

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <span className="btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Small loading indicator used by pages */
export function Loader({ label = 'Loading…', layout = 'block' }: { label?: string; layout?: 'block' | 'page' }) {
  return (
    <div className={layout === 'page' ? 'loader--page' : 'loader--block'} role="status" aria-live="polite">
      <div className="loader">
        <span className="loader__ring" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}
