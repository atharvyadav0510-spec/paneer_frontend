import { useMemo, useState } from 'react';
import { Truck } from 'lucide-react';
import { getReferredUsers, markFreeDeliveryGiven } from '../api/endpoints';
import { Loader } from '../components/Button';
import FreeDeliveryChips from '../components/FreeDeliveryChips';
import { formatPrice } from '../models/ProductModel';
import type { ReferralOwner } from '../models/OrderModel';
import { EmptyState, ErrorState, PageHead, Pagination, SearchBox, useAsync } from './widgets';

const PAGE = 10;
const rowClass = (r: ReferralOwner) => (r.freeDelivery ? 'row--due' : r.freeDeliveryEligible && !r.freeDeliveryGiven ? 'row--eligible' : r.freeDeliveryGiven ? 'row--given' : '');
// rows needing delivery first, then eligible, then the rest
const rank = (r: ReferralOwner) => (r.freeDelivery ? 0 : r.freeDeliveryEligible && !r.freeDeliveryGiven ? 1 : r.freeDeliveryGiven ? 3 : 2);

export default function Referrals() {
  const { data, loading, error, reload } = useAsync(getReferredUsers);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((r) => !s || `${r.name} ${r.phoneNumber} ${r.referralCode}`.toLowerCase().includes(s)).sort((a, b) => rank(a) - rank(b));
  }, [data, q]);

  const give = async (r: ReferralOwner) => {
    setBusy(r.userId);
    setMsg(null);
    try {
      await markFreeDeliveryGiven(r.userId);
      setMsg({ ok: true, text: `${r.name} — free delivery recorded.` });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save the record.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHead title="Referrals and free delivery" />
      <div className="adm-card">
        <div className="adm-toolbar">
          <SearchBox onSearch={(v) => { setQ(v); setPage(1); }} placeholder="Name, mobile, referral code" />
        </div>
        <div className="adm-legend">
          <span><i style={{ background: '#d9341b' }} />Free delivery due</span>
          <span><i style={{ background: '#f2a81d' }} />Eligible</span>
          <span><i style={{ background: '#54a56d' }} />Given</span>
        </div>
        {msg && <p className={`adm-msg ${msg.ok ? 'adm-msg--ok' : 'adm-msg--err'}`} role="status">{msg.text}</p>}
        {loading && <Loader />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && !error && (rows.length === 0 ? <EmptyState title="No referral users" /> : (
          <table className="adm-table">
            <thead><tr><th>User</th><th>Code</th><th>Orders</th><th>Total amount</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.slice((page - 1) * PAGE, page * PAGE).map((r) => (
                <tr key={r.userId} className={rowClass(r)}>
                  <td data-label="User"><strong>{r.name}</strong><br /><a href={`tel:${r.phoneNumber}`}>{r.phoneNumber}</a></td>
                  <td data-label="Code" className="adm-mono">{r.referralCode}</td>
                  <td data-label="Orders">{r.totalOrders}</td>
                  <td data-label="Total amount">{formatPrice(r.totalOrderAmount)}</td>
                  <td data-label="Status"><FreeDeliveryChips compact eligible={r.freeDeliveryEligible} given={r.freeDeliveryGiven} due={r.freeDelivery} /></td>
                  <td className="adm-actions">
                    {r.freeDelivery ? (
                      <button type="button" className="adm-btn adm-btn--deliver" disabled={busy !== null} onClick={() => give(r)}>
                        <Truck size={16} /> {busy === r.userId ? '…' : 'Mark as given'}
                      </button>
                    ) : <span className="adm-muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        <Pagination page={page} pageSize={PAGE} total={rows.length} onChange={setPage} />
      </div>
    </>
  );
}
