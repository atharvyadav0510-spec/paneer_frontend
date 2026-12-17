import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, PackageSearch, Phone, Plus, Tag, Trash2 } from 'lucide-react';
import { ApiError, config, hasContactInfo, onImageError } from '../api/client';
import { createOrder } from '../api/endpoints';
import Button from '../components/Button';
import DeliveryMap from '../components/DeliveryMap';
import { useAuth } from '../context/AuthContext';
import { useCart, type CartItem } from '../context/CartContext';
import { useReferral } from '../context/ReferralContext';
import { type DeliveryCoordinates, type Order } from '../models/OrderModel';
import { formatPrice, formatWeight } from '../models/ProductModel';

import '../styles/Checkout.css';

interface FormState {
  customerName: string;
  mobile: string;
  address: string;
  area: string;
  pincode: string;
}
type Errors = Partial<Record<keyof FormState, string>>;
interface Placed { order: Order; item: CartItem }

const FIELD_ORDER: (keyof FormState)[] = ['customerName', 'mobile', 'address', 'area', 'pincode'];

const validate = (f: FormState): Errors => {
  const e: Errors = {};
  if (f.customerName.trim().length < 2) e.customerName = 'Enter your name.';
  if (!/^[6-9]\d{9}$/.test(f.mobile)) e.mobile = 'Enter a valid 10-digit mobile number.';
  if (f.address.trim().length < 6) e.address = 'Enter your full address.';
  if (f.area.trim().length < 2) e.area = 'Enter your town or locality.';
  if (!/^\d{6}$/.test(f.pincode)) e.pincode = 'Enter a 6-digit PIN code.';
  return e;
};

/** The API has a single `address` field, so the form parts are combined into one line. */
const joinAddress = (f: FormState) => `${f.address.trim()}, ${f.area.trim()} - ${f.pincode}`;

export default function Checkout() {
  const { user } = useAuth();
  const { referralCode } = useReferral();
  const { checkoutItems, checkoutSubtotal, isBuyNow, updateQuantity, removeItem, clearOrdered } = useCart();

  const [form, setForm] = useState<FormState>({ customerName: '', mobile: '', address: '', area: '', pincode: '' });
  const [coordinates, setCoordinates] = useState<DeliveryCoordinates | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [placed, setPlaced] = useState<Placed[] | null>(null);

  // Logged-in customers get name / mobile prefilled; guests simply type them.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, customerName: f.customerName || user.name, mobile: f.mobile || user.phoneNumber }));
  }, [user]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (submitting || !checkoutItems.length) return;
    const found = validate(form);
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((k) => found[k]);
    if (firstInvalid) {
      document.getElementById(`co-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    const done: Placed[] = [];
    try {
      // The API takes one product per order, so every cart line becomes one order.
      for (const item of checkoutItems) {
        const order = await createOrder(
          { customer_name: form.customerName.trim(), mobile: form.mobile, address: joinAddress(form), product: item.productId, quantity: item.quantity, ...coordinates },
          referralCode, // → POST /order/order/create/?ref=CODE
        );
        done.push({ order, item });
      }
      setPlaced(done);
      clearOrdered(done.map((d) => d.item.productId));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (done.length) {
        // some lines were confirmed by the API – show those, and tell about the rest
        setPlaced(done);
        clearOrdered(done.map((d) => d.item.productId));
        setSubmitError(`Some orders were placed. The next order could not be placed: ${err instanceof Error ? err.message : ''}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        if (err instanceof ApiError && err.fieldErrors) {
          const map: Errors = {};
          if (err.fieldErrors.customer_name) map.customerName = err.fieldErrors.customer_name;
          if (err.fieldErrors.mobile) map.mobile = err.fieldErrors.mobile;
          if (err.fieldErrors.address) map.address = err.fieldErrors.address;
          setErrors(map);
        }
        setSubmitError(err instanceof Error ? err.message : 'Could not place your order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------------------------------------- success */
  if (placed) {
    const { phone, whatsapp } = config.contact;
    const total = placed.reduce((s, p) => s + p.order.totalAmount, 0);
    return (
      <motion.div className="container co-success" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <svg className="co-tick" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="Order confirmed">
          <circle className="co-tick__ring" cx="60" cy="60" r="52" />
          <circle className="co-tick__fill" cx="60" cy="60" r="52" />
          <path className="co-tick__check" d="M36 62 L53 79 L85 44" />
        </svg>
        <h1 className="co-success__title">Your order is confirmed!</h1>
        <p className="co-success__lead">Thank you, {placed[0].order.customerName}. We have received your order and will contact you shortly to arrange delivery.</p>
        {submitError && <p className="form-error" role="alert">{submitError}</p>}

        {placed.map(({ order, item }) => (
          <div key={order.id} className="co-card co-success__card">
            <ul className="co-lines">
              <li><span>{order.quantity} × {item.name} ({formatWeight(item.weight)})</span><span>{formatPrice(order.price * order.quantity)}</span></li>
            </ul>
            <div className="co-rows"><div className="co-rows__total"><span>Total</span><strong>{formatPrice(order.totalAmount)}</strong></div></div>
            <dl className="co-success__meta">
              <div><dt>Address</dt><dd>{order.address}</dd></div>
              <div><dt>Mobile</dt><dd>{order.mobile}</dd></div>
              {order.referredBy && <div><dt>Referral</dt><dd>{String(order.referredBy)}</dd></div>}
            </dl>
          </div>
        ))}
        {placed.length > 1 && <p><strong>Total: {formatPrice(total)}</strong></p>}

        {hasContactInfo && (phone || whatsapp) && (
          <p className="co-success__contact"><Phone size={18} /> Questions? Call us: <a href={`tel:${phone || whatsapp}`}>{phone || whatsapp}</a></p>
        )}
        <Button size="lg" to="/">Back to home</Button>
      </motion.div>
    );
  }

  /* --------------------------------------------------------------- empty */
  if (!checkoutItems.length) {
    return (
      <div className="container co-empty">
        <PackageSearch size={56} strokeWidth={1.4} />
        <h1>Your cart is empty</h1>
        <p>Choose paneer to start your order.</p>
        <Button size="lg" to="/#product">Browse paneer</Button>
      </div>
    );
  }

  const field = (id: keyof FormState, label: string, input: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactElement) => (
    <div className={`field ${errors[id] ? 'field--invalid' : ''}`}>
      <label className="field__label" htmlFor={`co-${id}`}>{label}</label>
      {input({ id: `co-${id}`, 'aria-invalid': Boolean(errors[id]), 'aria-describedby': errors[id] ? `co-${id}-err` : undefined })}
      {errors[id] && <span className="field__error" id={`co-${id}-err`} role="alert">{errors[id]}</span>}
    </div>
  );

  const submitLabel = `Place order • ${formatPrice(checkoutSubtotal)}`;

  return (
    <div className="container checkout">
      <h1 className="checkout__title">Order paneer</h1>
      {!user && (
        <p className="checkout__guest">
          You can order as a guest. <Link to="/login" state={{ from: '/checkout' }}>Sign in</Link> (Optional)
        </p>
      )}
      {referralCode && (
        <p className="checkout__ref"><Tag size={16} /> Referral code <strong>{referralCode}</strong> will be applied to your order.</p>
      )}
      {isBuyNow && <p className="price-note checkout__note">Buy now orders this item separately from your cart.</p>}

      <form id="checkout-form" className="checkout__grid" onSubmit={handleSubmit} noValidate>
        <div className="checkout__main">
          <section className="co-card" aria-labelledby="co-items">
            <h2 id="co-items" className="co-card__title">Your order</h2>
            <ul className="co-items">
              <AnimatePresence initial={false}>
                {checkoutItems.map((i) => (
                  <motion.li key={i.productId} className="co-item" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}>
                    <img src={i.image} alt="" width={88} height={88} onError={onImageError} />
                    <div className="co-item__body">
                      <div className="co-item__head">
                        <strong>{i.name} <span className="co-item__weight">({formatWeight(i.weight)})</span></strong>
                        <button type="button" className="co-item__remove" onClick={() => removeItem(i.productId)} aria-label={`Remove ${i.name}`}><Trash2 size={19} /></button>
                      </div>
                      <div className="co-item__row">
                        <div className="qty" role="group" aria-label="Quantity">
                          <button type="button" className="qty__btn" onClick={() => updateQuantity(i.productId, i.quantity - 1)} disabled={i.quantity <= 1} aria-label="Decrease quantity"><Minus size={16} /></button>
                          <span className="qty__value">{i.quantity}</span>
                          <button type="button" className="qty__btn" onClick={() => updateQuantity(i.productId, i.quantity + 1)} disabled={i.quantity >= i.maxQty} aria-label="Increase quantity"><Plus size={16} /></button>
                        </div>
                        <strong className="co-item__price">{formatPrice(i.unitPrice * i.quantity)}</strong>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>

          <section className="co-card" aria-labelledby="co-delivery">
            <h2 id="co-delivery" className="co-card__title">Delivery details</h2>
            <div className="co-fields">
              {field('customerName', 'Your name', (p) => (
                <input {...p} className="field__input" value={form.customerName} onChange={(e) => set('customerName', e.target.value)} autoComplete="name" placeholder="Full name" />
              ))}
              {field('mobile', 'Mobile number', (p) => (
                <input {...p} className="field__input" type="tel" inputMode="numeric" maxLength={10} value={form.mobile} onChange={(e) => set('mobile', e.target.value.replace(/\D/g, ''))} autoComplete="tel-national" placeholder="10-digit number" />
              ))}
              <div className="co-fields__wide">
                {field('address', 'Full address', (p) => (
                  <textarea {...p} className="field__input" rows={3} value={form.address} onChange={(e) => set('address', e.target.value)} autoComplete="street-address" placeholder="House or flat number, building, street" />
                ))}
              </div>
              {field('area', 'Town / Locality', (p) => (
                <input {...p} className="field__input" value={form.area} onChange={(e) => set('area', e.target.value)} autoComplete="address-level2" placeholder="e.g. Satara" />
              ))}
              {field('pincode', 'PIN code', (p) => (
                <input {...p} className="field__input" inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} autoComplete="postal-code" placeholder="6-digit PIN code" />
              ))}
            </div>
            <DeliveryMap value={coordinates} onChange={setCoordinates} disabled={submitting} />
          </section>
        </div>

        <aside className="co-card checkout__summary" aria-labelledby="co-summary">
          <h2 id="co-summary" className="co-card__title">Price details</h2>
          <div className="co-rows">
            <div className="co-rows__total"><span>Total amount</span><strong>{formatPrice(checkoutSubtotal)}</strong></div>
          </div>
          <p className="price-note">The final total is calculated when you place your order.</p>
          {submitError && <p className="form-error" role="alert">{submitError}</p>}
          <Button type="submit" size="lg" block loading={submitting} className="checkout__submit-desktop">Place order</Button>
        </aside>
      </form>

      <div className="checkout__bar">
        {submitError && <p className="form-error" role="alert">{submitError}</p>}
        <Button type="submit" form="checkout-form" size="lg" block loading={submitting}>{submitLabel}</Button>
      </div>
    </div>
  );
}
