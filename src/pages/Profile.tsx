import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, Copy, LayoutDashboard, LogOut, Mail, Phone, Share2, UserRound } from 'lucide-react';
import { ApiError, config } from '../api/client';
import { getMyReferralOrders } from '../api/endpoints';
import Button, { Loader } from '../components/Button';
import FreeDeliveryChips from '../components/FreeDeliveryChips';
import { WhatsAppIcon } from '../components/WhatsAppButton';
import { useAuth } from '../context/AuthContext';
import type { MyReferrals } from '../models/OrderModel';
import '../styles/Profile.css';

export const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/** Protected profile – used by customers (/profile) and admins (/admin/profile). */
export default function Profile({ embedded = false }: { embedded?: boolean }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState<MyReferrals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getMyReferralOrders());
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Could not load referral details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;

  const code = data?.referralCode || user.referralCode || '';
  const link = user.referralLink || (code ? `${window.location.origin}/?ref=${code}` : '');
  const shareText = `Yadav Bandhu Fresh Paneer\n\n${link}`;

  const copy = async (what: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'code' ? code : link);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Yadav Bandhu', text: shareText, url: link });
      } catch {
        /* cancelled */
      }
    } else void copy('link');
  };
  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const initial = user.name.trim().charAt(0).toUpperCase() || '?';
  const wa = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className={`profile ${embedded ? 'profile--embedded' : ''}`}>
      <div className="profile__wrap">
        <motion.section className="profile__hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <span className="profile__avatar" aria-hidden="true">{initial}</span>
          <div className="profile__id">
            <h1>{user.name}</h1>
            <p>@{user.username}</p>
            <span className={`profile__role ${isAdmin ? 'profile__role--admin' : ''}`}>{isAdmin ? 'Admin' : 'Customer'}</span>
          </div>
          <Button variant="light" className="profile__logout" onClick={handleLogout}>
            <LogOut size={18} /> Sign out
          </Button>
        </motion.section>

        <section className="profile__card" aria-labelledby="pf-details">
          <h2 id="pf-details"><UserRound size={20} /> My details</h2>
          <dl className="profile__details">
            <div><dt><Phone size={16} /> Mobile</dt><dd>{user.phoneNumber || '—'}</dd></div>
            <div><dt><Mail size={16} /> Email</dt><dd>{user.email || '—'}</dd></div>
          </dl>
          {isAdmin && !embedded && (
            <Link to={config.adminUrl} className="btn btn--secondary btn--sm"><LayoutDashboard size={16} /> Open admin panel</Link>
          )}
        </section>

        <section className="profile__card profile__ref" aria-labelledby="pf-ref">
          <h2 id="pf-ref"><Share2 size={20} /> My referral link</h2>
          {code ? (
            <>
              <p className="profile__hint">Share this link to see referral orders here.</p>
              <div className="profile__code">
                <div><small>Referral code</small><strong>{code}</strong></div>
                <button type="button" onClick={() => copy('code')} aria-label="Copy code">{copied === 'code' ? <Check size={18} /> : <Copy size={18} />}</button>
              </div>
              <div className="profile__linkbox">
                <span>{link}</span>
                <button type="button" onClick={() => copy('link')} aria-label="Copy link">{copied === 'link' ? <Check size={18} /> : <Copy size={18} />}</button>
              </div>
              <div className="profile__share">
                <Button size="sm" onClick={share}><Share2 size={16} /> Share</Button>
                <a className="btn btn--sm profile__wa" href={wa} target="_blank" rel="noreferrer"><WhatsAppIcon size={18} /> WhatsApp</a>
              </div>
              <p className="profile__copied" role="status">{copied ? (copied === 'code' ? 'Code copied.' : 'Link copied.') : ''}</p>
            </>
          ) : (
            <p className="profile__hint">Loading referral code…</p>
          )}
        </section>

        <section className="profile__card" aria-labelledby="pf-orders">
          <h2 id="pf-orders">My referral orders</h2>
          {loading && <Loader />}
          {!loading && error && (
            <div className="profile__error" role="alert">
              <p>{error}</p>
              <Button size="sm" variant="secondary" onClick={load}>Try again</Button>
            </div>
          )}
          {!loading && data && (
            <>
              {data.freeDelivery && (
                <div className="fd-banner fd-banner--due" role="status">
                  <AlertTriangle size={22} aria-hidden="true" />
                  <div><strong>Your free delivery is ready!</strong><span>Our team will contact you soon.</span></div>
                </div>
              )}
              {!data.freeDelivery && data.freeDeliveryGiven && (
                <div className="fd-banner fd-banner--given" role="status">
                  <Check size={22} aria-hidden="true" />
                  <div><strong>Free delivery has been given.</strong></div>
                </div>
              )}
              <div className="profile__stats">
                <div><strong>{data.totalOrders}</strong><span>Total orders</span></div>
              </div>
              <FreeDeliveryChips eligible={data.freeDeliveryEligible} given={data.freeDeliveryGiven} due={data.freeDelivery} />

              {data.orders.length === 0 ? (
                <p className="profile__empty">No orders through your link yet. Share it to get started!</p>
              ) : (
                <ul className="profile__orders">
                  {data.orders.map((o) => (
                    <li key={o.orderId} className="profile__order">
                      <div className="profile__order-top">
                        <strong>#{o.orderId} · {o.product}</strong>
                        <span>{o.quantity} items</span>
                      </div>
                      <p>{o.customerName} · {o.mobile}</p>
                      <p className="profile__muted">{o.address}</p>
                      <div className="profile__order-foot">
                        <time className="profile__muted">{formatDate(o.createdAt)}</time>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
