import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, IndianRupee, MapPin, MapPinOff, Phone } from 'lucide-react';
import { getAdminOrders, updateOrderStatus } from '../api/endpoints';
import { Loader } from '../components/Button';
import { formatDate } from '../pages/Profile';
import { formatPrice, formatWeight } from '../models/ProductModel';
import { isDelivered, isPaid, orderStatusLabel, paymentStatusLabel, type Order } from '../models/OrderModel';
import { EmptyState, ErrorState, PageHead, Pagination, SearchBox, useAsync } from './widgets';

import DeliveryRoutes from './DeliveryRoutes';
import { needsDelivery, orderMapUrl, orderPoint } from './orderLocations';

const PAGE = 10;

/** Frontend-only date filter (local calendar days, both ends inclusive) */
const inRange = (iso: string, from: string, to: string): boolean => {
  if (!from && !to) return true;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return true;
  const day = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return (!from || day >= from) && (!to || day <= to);
};
type Filter = 'all' | 'pending' | 'nopin' | 'delivered' | 'paid' | 'unpaid';
const FILTER_VALUES: Filter[] = ['all', 'pending', 'nopin', 'delivered', 'paid', 'unpaid'];

export default function Orders() {
  const { data, setData, loading, error, reload } = useAsync(getAdminOrders);
  const [q, setQ] = useState('');
  const [params] = useSearchParams();
  const initial = params.get('filter') as Filter | null;
  const [filter, setFilter] = useState<Filter>(initial && FILTER_VALUES.includes(initial) ? initial : 'all');
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? [])
      .filter((o) => (filter === 'pending' ? needsDelivery(o) : filter === 'nopin' ? needsDelivery(o) && !orderPoint(o) : filter === 'delivered' ? isDelivered(o) : filter === 'unpaid' ? !isPaid(o) : filter === 'paid' ? isPaid(o) : true))
      .filter((o) => inRange(o.createdAt, from, to))
      .filter((o) => !s || `${o.id} ${o.customerName} ${o.mobile} ${o.address} ${o.productName ?? ''}`.toLowerCase().includes(s))
      .sort((a, b) => b.id - a.id);
  }, [data, q, filter, from, to]);
  const pageRows = rows.slice((page - 1) * PAGE, page * PAGE);

  const apply = async (o: Order, patch: { orderStatus?: string; paymentStatus?: string }, key: string): Promise<boolean> => {
    setBusy(key);
    setMsg(null);
    const next = { orderStatus: patch.orderStatus ?? o.orderStatus, paymentStatus: patch.paymentStatus ?? o.paymentStatus };
    try {
      // API needs both fields
      await updateOrderStatus({ id: o.id, order_status: next.orderStatus, payment_status: next.paymentStatus });
      setData((d) => (d ?? []).map((x) => (x.id === o.id ? { ...x, ...next } : x)));
      setMsg({ ok: true, text: `Order #${o.id} Changes saved.` });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save changes.' });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const renderActions = (o: Order) => (
    <>
      {needsDelivery(o) && (
        <button type="button" className="adm-btn adm-btn--deliver" disabled={busy !== null} onClick={() => apply(o, { orderStatus: 'Delivered' }, `d${o.id}`)}>
          <CheckCircle2 size={16} /> {busy === `d${o.id}` ? '…' : 'Mark as delivered'}
        </button>
      )}
      {!isPaid(o) && (
        <button type="button" className="adm-btn adm-btn--paid" disabled={busy !== null} onClick={() => apply(o, { paymentStatus: 'Paid' }, `p${o.id}`)}>
          <IndianRupee size={16} /> {busy === `p${o.id}` ? '…' : 'Mark as paid'}
        </button>
      )}
      {isDelivered(o) && isPaid(o) && <span className="adm-done">✔ Complete</span>}
    </>
  );

  const productLine = (o: Order) => `${o.productName ?? `#${o.productId}`}${o.productWeight ? ` (${formatWeight(o.productWeight)})` : ''} × ${o.quantity}`;

  const noPinCount = useMemo(() => (data ?? []).filter((o) => needsDelivery(o) && !orderPoint(o)).length, [data]);
  const FILTERS: [Filter, string][] = [['all', 'All'], ['pending', 'Pending'], ['nopin', `No map pin – pending (${noPinCount})`], ['delivered', 'Delivered'], ['paid', 'Paid'], ['unpaid', 'Awaiting payment']];

  return (
    <>
      <PageHead title="Orders" />
      {!loading && !error && data && <DeliveryRoutes orders={data} onUpdate={(o, patch) => apply(o, patch, `m${o.id}`)} onShowUnpinned={() => { setFilter('nopin'); setPage(1); }} />}
      <div className="adm-card">
        <div className="adm-toolbar">
          <SearchBox onSearch={(v) => { setQ(v); setPage(1); }} placeholder="Name, mobile, address, order number" />
          <select className="adm-select" value={filter} onChange={(e) => { setFilter(e.target.value as Filter); setPage(1); }} aria-label="Filter">
            {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <div className="adm-dates">
            <label>From<input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></label>
            <label>To<input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></label>
            {(from || to) && <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { setFrom(''); setTo(''); setPage(1); }}>Clear dates</button>}
          </div>
        </div>
        <div className="adm-legend">
          <span><i style={{ background: '#f2a81d' }} />Pending delivery</span>
          <span><i style={{ background: '#54a56d' }} />Delivered</span>
        </div>
        {msg && <p className={`adm-msg ${msg.ok ? 'adm-msg--ok' : 'adm-msg--err'}`} role="status">{msg.text}</p>}
        {loading && <Loader />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && !error && pageRows.length > 0 && (
          <ul className="ord-list" aria-label="Orders">
            {pageRows.map((o) => {
              const mapUrl = orderMapUrl(o);
              return (
                <li key={o.id} className={`ord-card ${isDelivered(o) ? 'ord-card--delivered' : 'ord-card--pending'}`}>
                  <div className="ord-card__top">
                    <strong className="ord-card__id">#{o.id}</strong>
                    <span className="ord-card__date">{formatDate(o.createdAt)}</span>
                  </div>
                  <div className="ord-card__badges">
                    <span className={`adm-badge ${isDelivered(o) ? 'adm-badge--ok' : 'adm-badge--wait'}`}>Delivery: {orderStatusLabel(o.orderStatus)}</span>
                    <span className={`adm-badge ${isPaid(o) ? 'adm-badge--ok' : 'adm-badge--warn'}`}>Payment: {paymentStatusLabel(o.paymentStatus)}</span>
                    {needsDelivery(o) && !orderPoint(o) && <span className="adm-badge adm-badge--nopin"><MapPinOff size={12} /> No map pin</span>}
                  </div>
                  <div className="ord-card__who">
                    <strong>{o.customerName}</strong>
                    <p>{o.address}</p>
                    {o.referredBy ? <p className="adm-muted">Referral: {String(o.referredBy)}</p> : null}
                    <div className="ord-card__links">
                      <a className="ord-chip" href={`tel:${o.mobile}`}><Phone size={14} /> {o.mobile}</a>
                      {mapUrl && <a className="ord-chip" href={mapUrl} target="_blank" rel="noreferrer"><MapPin size={14} /> {orderPoint(o) ? 'Map' : 'Address on map'}</a>}
                    </div>
                  </div>
                  <div className="ord-card__item">
                    <span>{productLine(o)}</span>
                    <strong>{formatPrice(o.totalAmount)}</strong>
                  </div>
                  <div className="ord-card__actions">{renderActions(o)}</div>
                </li>
              );
            })}
          </ul>
        )}
        {!loading && !error && (pageRows.length === 0 ? <EmptyState title="No orders found" /> : (
          <table className="adm-table ord-table">
            <thead>
              <tr><th>#</th><th>Customer</th><th>Product</th><th>Amount</th><th>Delivery status</th><th>Payment</th><th>Date</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {pageRows.map((o) => {
                const mapUrl = orderMapUrl(o);
                return (
                <tr key={o.id} className={isDelivered(o) ? 'row--delivered' : 'row--pending'}>
                  <td data-label="Order number"><strong>#{o.id}</strong></td>
                  <td data-label="Customer">
                    <div><strong>{o.customerName}</strong><br /><a href={`tel:${o.mobile}`}>{o.mobile}</a><br /><span className="adm-muted">{o.address}</span>{o.referredBy ? <><br /><span className="adm-muted">Referral: {String(o.referredBy)}</span></> : null}</div>
                    {needsDelivery(o) && !orderPoint(o) && <span className="adm-badge adm-badge--nopin"><MapPinOff size={12} /> No map pin</span>}
                    {mapUrl && <a className="adm-order-map" href={mapUrl} target="_blank" rel="noreferrer"><MapPin size={14} /> {orderPoint(o) ? 'View on map' : 'View address on map'}</a>}
                  </td>
                  <td data-label="Product">{o.productName ?? `#${o.productId}`}{o.productWeight ? ` (${formatWeight(o.productWeight)})` : ''} × {o.quantity}</td>
                  <td data-label="Amount">{formatPrice(o.totalAmount)}</td>
                  <td data-label="Delivery status"><span className={`adm-badge ${isDelivered(o) ? 'adm-badge--ok' : 'adm-badge--wait'}`}>{orderStatusLabel(o.orderStatus)}</span></td>
                  <td data-label="Payment"><span className={`adm-badge ${isPaid(o) ? 'adm-badge--ok' : 'adm-badge--warn'}`}>{paymentStatusLabel(o.paymentStatus)}</span></td>
                  <td data-label="Date" className="adm-muted">{formatDate(o.createdAt)}</td>
                  <td className="adm-actions">{renderActions(o)}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        ))}
        <Pagination page={page} pageSize={PAGE} total={rows.length} onChange={setPage} />
      </div>
    </>
  );
}
