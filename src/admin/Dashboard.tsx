import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Boxes, CheckCircle2, Clock, Gift, IndianRupee, PackageX, ShoppingBag, Truck, Users, Wallet } from 'lucide-react';
import { getDashboard, type DashboardData } from '../api/endpoints';
import { Loader } from '../components/Button';
import { formatPrice } from '../models/ProductModel';
import { ErrorState, PageHead, useAsync } from './widgets';
import '../styles/AdminDashboard.css';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts up from 0 once mounted */
function CountUp({ value, money = false }: { value: number; money?: boolean }) {
  const [v, setV] = useState(reduced() ? value : 0);
  useEffect(() => {
    if (reduced()) { setV(value); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      setV(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{money ? formatPrice(Math.round(v)) : Math.round(v).toLocaleString('en-IN')}</>;
}

type Tone = 'orange' | 'green' | 'amber' | 'red' | 'brown' | 'blue';
interface Kpi { label: string; value: number; to: string; icon: typeof Users; tone: Tone; money?: boolean }

function KpiCard({ k, i }: { k: Kpi; i: number }) {
  const Icon = k.icon;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i, duration: 0.4 }}>
      <Link to={k.to} className={`dash-kpi dash-kpi--${k.tone}`}>
        <span className="dash-kpi__icon"><Icon size={20} /></span>
        <span className="dash-kpi__label">{k.label}</span>
        <strong className="dash-kpi__value"><CountUp value={k.value} money={k.money} /></strong>
      </Link>
    </motion.div>
  );
}

const SEGMENT = ['#d9560b', '#54a56d', '#f2a81d', '#7b5a4c', '#3b82a0'];
const toneFor = (label: string, i: number): string => {
  const l = label.toLowerCase();
  if (l === 'delivered' || l === 'paid') return '#3ea35f';
  if (l === 'pending') return '#f2a81d';
  if (l === 'unpaid') return '#e0533d';
  return SEGMENT[i % SEGMENT.length];
};

/** Animated donut – each legend row links to the filtered list */
function Donut({ title, data, linkFor, centerLabel }: { title: string; data: { label: string; value: number }[]; linkFor: (label: string) => string; centerLabel: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <section className="adm-card dash-card" aria-label={title}>
      <h2>{title}</h2>
      <div className="dash-donut">
        <svg viewBox="0 0 140 140" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`}>
          <circle cx="70" cy="70" r={R} className="dash-donut__track" />
          {total > 0 && data.map((d, i) => {
            const len = (d.value / total) * C;
            const seg = (
              <Link key={d.label} to={linkFor(d.label)} aria-label={`${d.label}: ${d.value}`}>
                <motion.circle
                  cx="70" cy="70" r={R} fill="none" stroke={toneFor(d.label, i)} strokeWidth={18}
                  className="dash-donut__seg"
                  transform="rotate(-90 70 70)"
                  strokeDasharray={`${Math.max(len - 2, 0)} ${C}`}
                  initial={{ strokeDashoffset: -offset + len }}
                  animate={{ strokeDashoffset: -offset }}
                  transition={{ duration: 0.9, delay: 0.15 * i, ease: 'easeOut' }}
                />
              </Link>
            );
            offset += len;
            return seg;
          })}
          <text x="70" y="68" textAnchor="middle" className="dash-donut__num">{total}</text>
          <text x="70" y="86" textAnchor="middle" className="dash-donut__cap">{centerLabel}</text>
        </svg>
        <ul className="dash-legend">
          {data.map((d, i) => (
            <li key={d.label}>
              <Link to={linkFor(d.label)}><i style={{ background: toneFor(d.label, i) }} />{d.label}<strong>{d.value}</strong></Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function MonthlySales({ data }: { data: DashboardData['monthlySales'] }) {
  const max = Math.max(1, ...data.map((m) => m.totalSales));
  return (
    <section className="adm-card dash-card" aria-label="Monthly sales">
      <h2>Monthly sales</h2>
      {data.length === 0 ? <p className="adm-muted">No sales yet.</p> : (
        <div className="dash-bars">
          {data.map((m, i) => (
            <Link key={m.month} to="/admin/orders" className="dash-bar" aria-label={`${m.month}: ${formatPrice(m.totalSales)}, ${m.totalOrders} orders`}>
              <span className="dash-bar__val">{formatPrice(m.totalSales)}</span>
              <span className="dash-bar__track">
                <motion.span className="dash-bar__fill" initial={{ height: 0 }} animate={{ height: `${(m.totalSales / max) * 100}%` }} transition={{ duration: 0.8, delay: 0.1 * i, ease: 'easeOut' }} />
              </span>
              <span className="dash-bar__label">{m.month}</span>
              <span className="dash-bar__sub">{m.totalOrders} orders</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function TopProducts({ data }: { data: DashboardData['topProducts'] }) {
  const max = Math.max(1, ...data.map((p) => p.totalQuantity));
  return (
    <section className="adm-card dash-card" aria-label="Top products">
      <h2>Top products</h2>
      {data.length === 0 ? <p className="adm-muted">No orders yet.</p> : (
        <ul className="dash-hbars">
          {data.map((p, i) => (
            <li key={p.productId}>
              <Link to="/admin/products">
                <span className="dash-hbar__name">{p.productName}</span>
                <span className="dash-hbar__track">
                  <motion.span className="dash-hbar__fill" initial={{ width: 0 }} animate={{ width: `${(p.totalQuantity / max) * 100}%` }} transition={{ duration: 0.8, delay: 0.12 * i, ease: 'easeOut' }} />
                </span>
                <span className="dash-hbar__meta">{p.totalQuantity} sold · {p.totalOrders} orders</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { data, loading, error, reload } = useAsync(getDashboard);
  if (loading) return <Loader />;
  if (error || !data) return <ErrorState message={error || 'Could not load the dashboard.'} onRetry={reload} />;

  const { counts: c, sales: s } = data;
  const kpis: Kpi[] = [
    { label: 'Total orders', value: c.totalOrders, to: '/admin/orders', icon: ShoppingBag, tone: 'orange' },
    { label: 'Pending delivery', value: c.pendingOrders, to: '/admin/orders?filter=pending', icon: Clock, tone: 'amber' },
    { label: 'Delivered', value: c.deliveredOrders, to: '/admin/orders?filter=delivered', icon: Truck, tone: 'green' },
    { label: 'Paid orders', value: c.paidOrders, to: '/admin/orders?filter=paid', icon: CheckCircle2, tone: 'green' },
    { label: 'Unpaid orders', value: c.unpaidOrders, to: '/admin/orders?filter=unpaid', icon: Wallet, tone: 'red' },
    { label: 'Referral orders', value: c.referralOrders, to: '/admin/referrals', icon: Gift, tone: 'brown' },
    { label: 'Customers', value: c.totalCustomers, to: '/admin/referrals', icon: Users, tone: 'blue' },
    { label: 'Products', value: c.totalProducts, to: '/admin/products', icon: Boxes, tone: 'orange' },
  ];
  const sales: Kpi[] = [
    { label: 'Total sales', value: s.totalSales, to: '/admin/orders', icon: IndianRupee, tone: 'orange', money: true },
    { label: 'Collected', value: s.collectedAmount, to: '/admin/orders?filter=paid', icon: CheckCircle2, tone: 'green', money: true },
    { label: 'Pending amount', value: s.pendingAmount, to: '/admin/orders?filter=unpaid', icon: Wallet, tone: 'red', money: true },
  ];
  const orderLink = (l: string) => (l.toLowerCase() === 'delivered' ? '/admin/orders?filter=delivered' : '/admin/orders?filter=pending');
  const payLink = (l: string) => (l.toLowerCase() === 'paid' ? '/admin/orders?filter=paid' : '/admin/orders?filter=unpaid');

  return (
    <>
      <PageHead title="Dashboard" />
      <div className="dash-sales">{sales.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}</div>
      <div className="dash-kpis">{kpis.map((k, i) => <KpiCard key={k.label} k={k} i={i + 3} />)}</div>

      {(c.outOfStock > 0 || c.inactiveProducts > 0) && (
        <Link to="/admin/products" className="dash-alert"><PackageX size={18} /> {c.outOfStock} out of stock · {c.inactiveProducts} inactive products — review products →</Link>
      )}

      <div className="dash-grid">
        <MonthlySales data={data.monthlySales} />
        <TopProducts data={data.topProducts} />
        <Donut title="Delivery status" data={data.orderStatus} linkFor={orderLink} centerLabel="orders" />
        <Donut title="Payment status" data={data.paymentStatus} linkFor={payLink} centerLabel="orders" />
      </div>
    </>
  );
}
