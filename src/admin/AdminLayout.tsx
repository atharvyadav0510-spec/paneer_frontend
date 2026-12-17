import { useEffect, useState } from 'react';
import { imgProps } from '../api/images';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ClipboardList, ExternalLink, Gift, LayoutDashboard, LogOut, Menu, Package, ShieldAlert, UserRound, X } from 'lucide-react';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import '../styles/Admin.css';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/referrals', label: 'Referrals', icon: Gift },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/profile', label: 'My profile', icon: UserRound },
];

export default function AdminLayout() {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!isAdmin) {
    return (
      <div className="adm-denied">
        <ShieldAlert size={48} />
        <h1>Access denied</h1>
        <p>This page requires admin access.</p>
        <Button to="/">Back to home</Button>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <>
      <Link to="/admin" className="adm-brand">
        <img {...imgProps('logo')} alt="Yadav Bandhu" />
        <span>Admin</span>
      </Link>
      <nav className="adm-nav" aria-label="Admin menu">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `adm-nav__link ${isActive ? 'is-active' : ''}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="adm-side__foot">
        <Link to="/" className="adm-nav__link"><ExternalLink size={20} /> View storefront</Link>
        <button type="button" className="adm-nav__link" onClick={handleLogout}><LogOut size={20} /> Sign out</button>
      </div>
    </>
  );

  return (
    <div className="adm">
      <aside className="adm-side">{sidebar}</aside>
      <div className="adm-topbar">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={24} /></button>
        <Link to="/admin" className="adm-topbar__brand" aria-label="Admin dashboard">
          <img {...imgProps('logo')} alt="Yadav Bandhu" />
          <span>Admin</span>
        </Link>
        <Link to="/admin/profile" className="adm-topbar__me" aria-label="My profile">{user.name.trim().charAt(0).toUpperCase() || '?'}</Link>
      </div>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="adm-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="adm-drawer" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.25 }}>
              <button type="button" className="adm-drawer__close" onClick={() => setOpen(false)} aria-label="Close"><X size={22} /></button>
              {sidebar}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <main className="adm-main">
        <Outlet />
      </main>
    </div>
  );
}
