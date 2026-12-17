import { lazy, Suspense, useEffect } from 'react';
import { Link, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import WhatsAppButton from './components/WhatsAppButton';
import { Loader } from './components/Button';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import Checkout from './pages/Checkout';
import Home from './pages/Home';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Register from './pages/Register';
import ProductDetails from './pages/ProductDetails';
import './styles/App.css';

const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const AdminOrders = lazy(() => import('./admin/Orders'));
const AdminProducts = lazy(() => import('./admin/Products'));
const AdminReferrals = lazy(() => import('./admin/Referrals'));
const AdminProfile = lazy(() => import('./admin/AdminProfile'));

function Layout() {
  const { pathname, hash } = useLocation();

  // New page → top. Hash links (/#product) scroll to their section once the page has rendered.
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 350);
    return () => clearTimeout(t);
  }, [pathname, hash]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to main content</a>
      <Navbar />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          id="main"
          lang={pathname === '/' ? 'mr' : 'en'}
          key={pathname}
          className="shell__main"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.main>
      </AnimatePresence>
      <Footer />
      <WhatsAppButton />
    </div>
  );
}

function NotFound() {
  return (
    <div className="container notfound">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" className="btn btn--primary btn--lg">Back to home</Link>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Loader layout="page" />}>
    <Routes>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="referrals" element={<AdminReferrals />} />
        <Route path="profile" element={<AdminProfile />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="product/:id" element={<ProductDetails />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
