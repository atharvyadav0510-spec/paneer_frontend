import { useEffect, useState, type ReactNode } from 'react';
import { imgProps } from '../api/images';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, ChevronRight, Home, LogIn, LogOut, Menu, Phone, ShoppingBag, ShoppingCart, ListChecks, UserPlus, UserRound, X, LayoutDashboard } from 'lucide-react';
import { config } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import '../styles/Navbar.css';

const adminIsExternal = /^https?:\/\//i.test(config.adminUrl);

/** Dashboard link – full URL (separate admin app) or in-app path */
function AdminLink({ className, children }: { className: string; children: ReactNode }) {
  return adminIsExternal ? <a href={config.adminUrl} className={className}>{children}</a> : <Link to={config.adminUrl} className={className}>{children}</Link>;
}

const LINKS = [
  { to: '/', hash: '', label: 'Home', icon: Home },
  { to: '/#product', hash: '#product', label: 'Our paneer', icon: ShoppingBag },
  { to: '/#how', hash: '#how', label: 'How to order', icon: ListChecks },
  { to: '/#story', hash: '#story', label: 'Our story', icon: BookOpen },
  { to: '/#contact', hash: '#contact', label: 'Contact', icon: Phone },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  const isActive = (hash: string) => location.pathname === '/' && location.hash === hash;

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar__bar container">
        <button
          type="button"
          className="navbar__icon navbar__menu"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>

        <Link to="/" className="navbar__logo" aria-label="Yadav Bandhu – Home">
          <img {...imgProps('logo')} alt="Yadav Bandhu" />
        </Link>

        <nav className="navbar__links" aria-label="Main navigation">
          {LINKS.map((l) => (
            <Link key={l.label} to={l.to} className={`navbar__link ${isActive(l.hash) ? 'is-active' : ''}`}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="navbar__actions">
          {user ? (
            <>
              {isAdmin && (
                <AdminLink className="navbar__link navbar__account">
                  <LayoutDashboard size={18} /> <span className="navbar__text">Admin</span>
                </AdminLink>
              )}
              <Link to="/profile" className="navbar__profile" aria-label="My profile">
                <span className="navbar__avatar">{user.name.trim().charAt(0).toUpperCase() || '?'}</span>
                <span className="navbar__profile-name">{user.name.trim().split(' ')[0]}</span>
              </Link>
            </>
          ) : (
            <Link to="/login" className="navbar__link navbar__account" aria-label="Sign in">
              <UserRound size={18} /> <span className="navbar__text">Sign in</span>
            </Link>
          )}

          <Link to="/#product" className="btn btn--primary btn--sm navbar__cta">
            <ShoppingBag size={18} /> Order paneer
          </Link>

          <Link to="/checkout" className="navbar__icon navbar__cart" aria-label={`Cart, ${count} items`}>
            <ShoppingCart size={25} />
            <span className={`navbar__badge ${count ? 'is-filled' : ''}`}>{count}</span>
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="navbar__backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.nav
              id="mobile-menu"
              className="navbar__panel"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <div className="navbar__panel-list">
                {LINKS.map((l) => (
                  <Link key={l.label} to={l.to} className={`navbar__panel-link ${isActive(l.hash) ? 'is-active' : ''}`}>
                    <span className="navbar__panel-icon"><l.icon size={18} /></span>
                    {l.label}
                    <ChevronRight size={18} className="navbar__panel-chev" />
                  </Link>
                ))}
              </div>
              <Link to="/#product" className="btn btn--primary btn--lg btn--block navbar__panel-cta">
                <ShoppingBag size={20} /> Order paneer
              </Link>
              <div className="navbar__panel-account">
                {user ? (
                  <>
                    <div className="navbar__panel-user">
                      <span className="navbar__avatar">{user.name.trim().charAt(0).toUpperCase() || '?'}</span>
                      <span>Hello, {user.name}</span>
                    </div>
                    <div className="navbar__panel-row">
                      <Link to="/profile" className="navbar__panel-chip"><UserRound size={16} /> My profile</Link>
                      {isAdmin && <AdminLink className="navbar__panel-chip"><LayoutDashboard size={16} /> Admin</AdminLink>}
                      <button type="button" className="navbar__panel-chip navbar__panel-chip--out" onClick={handleLogout}><LogOut size={16} /> Sign out</button>
                    </div>
                  </>
                ) : (
                  <div className="navbar__panel-row">
                    <Link to="/login" className="navbar__panel-chip"><LogIn size={16} /> Sign in</Link>
                    <Link to="/register" className="navbar__panel-chip"><UserPlus size={16} /> Register</Link>
                  </div>
                )}
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
