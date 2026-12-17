import { useState, type FormEvent } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { createProduct, getProducts, updateProduct } from '../api/endpoints';
import { onImageError } from '../api/client';
import { Loader } from '../components/Button';
import { formatPrice, formatWeight, type Product } from '../models/ProductModel';
import { EmptyState, ErrorState, PageHead, useAsync } from './widgets';

const EMPTY = { name: '', description: '', weight: '', price: '', stockQuantity: '' };

export default function Products() {
  const { data, setData, loading, error, reload } = useAsync(() => getProducts(true));
  
  // Form State
  const [f, setF] = useState(EMPTY);
  const [image, setImage] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  
  // Edit State
  const [editingId, setEditingId] = useState<number | null>(null);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => 
    setF((v) => ({ ...v, [k]: e.target.value }));

  const resetForm = () => {
    setF(EMPTY);
    setImage(null);
    setFileKey((k) => k + 1);
    setEditingId(null);
    setMsg(null);
  };

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setF({
      name: p.name,
      description: p.description,
      weight: p.weight,
      price: String(p.price),
      stockQuantity: String(p.stockQuantity),
    });
    setImage(null);
    setFileKey((k) => k + 1);
    setMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.price || !f.weight.trim() || !f.stockQuantity) {
      setMsg({ ok: false, text: 'Name, weight, price and stock are required.' });
      return;
    }
    
    setSaving(true);
    setMsg(null);
    
    try {
      if (editingId) {
        // --- UPDATE MODE ---
        const updated = await updateProduct({
          id: editingId,
          ...f,
          name: f.name.trim(),
          weight: f.weight.trim(),
          image
        });
        
        // Optimistically update the table
        setData((d) => d ? d.map((p) => p.id === updated.id ? updated : p) : [updated]);
        setMsg({ ok: true, text: 'Product updated.' });
        resetForm();
      } else {
        // --- CREATE MODE ---
        await createProduct({ ...f, name: f.name.trim(), weight: f.weight.trim(), image });
        setMsg({ ok: true, text: 'Product created.' });
        resetForm();
        reload();
      }
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Something went wrong.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead title="Products" />
      
      <div className="adm-card adm-section" style={{ borderColor: editingId ? 'var(--adm-accent)' : undefined }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem', borderBottom: '1px solid var(--adm-line)' }}>
          <h2 style={{ margin: 0 }}>{editingId ? 'Edit product' : 'Add a new product'}</h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="adm-btn adm-btn--ghost" style={{ padding: '0.4rem' }}>
              <X size={16} /> Cancel
            </button>
          )}
        </div>
        
        <form className="adm-form" onSubmit={submit}>
          <label>Name<input value={f.name} onChange={set('name')} placeholder="e.g. Fresh paneer" /></label>
          <label>Description<textarea rows={3} value={f.description} onChange={set('description')} /></label>
          <div className="adm-form__row">
            <label>Weight<input value={f.weight} onChange={set('weight')} placeholder="500g" /></label>
            <label>Price (₹)<input type="number" min="0" step="0.01" inputMode="decimal" value={f.price} onChange={set('price')} /></label>
            <label>Stock<input type="number" min="0" inputMode="numeric" value={f.stockQuantity} onChange={set('stockQuantity')} /></label>
          </div>
          <label>
            Photo {editingId && <span className="adm-muted">(Leave blank to keep the current photo)</span>}
            <input key={fileKey} type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
          </label>
          
          {msg && <p className={`adm-msg ${msg.ok ? 'adm-msg--ok' : 'adm-msg--err'}`} role="status">{msg.text}</p>}
          
          <div style={{ display: 'flex', gap: '0.8rem' }}>
            <button type="submit" className="adm-btn" disabled={saving}>
              {editingId ? <Save size={16} /> : <Plus size={16} />} 
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </form>
      </div>

      <div className="adm-card">
        <h2 style={{ padding: '0.9rem' }}>All products</h2>
        {loading && <Loader />}
        {error && <ErrorState message={error} onRetry={reload} />}
        
        {!loading && !error && (!data?.length ? <EmptyState title="No products" /> : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Photo</th>
                <th>Name</th>
                <th>Weight</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className={editingId === p.id ? 'row--eligible' : ''}>
                  <td data-label="Photo"><img className="adm-thumb" src={p.image} alt="" onError={onImageError} /></td>
                  <td data-label="Name"><strong>{p.name}</strong></td>
                  <td data-label="Weight">{formatWeight(p.weight)}</td>
                  <td data-label="Price">{formatPrice(p.price)}</td>
                  <td data-label="Stock">{p.stockQuantity}</td>
                  <td data-label="Status"><span className={`adm-badge ${p.isActive ? 'adm-badge--ok' : 'adm-badge--warn'}`}>{p.isActive ? 'Active' : 'Inactive'}</span></td>
                  <td className="adm-actions">
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={() => startEdit(p)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </>
  );
}
