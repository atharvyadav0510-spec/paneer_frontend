import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Minus, Plus, ShoppingCart, Zap } from 'lucide-react';
import { onImageError } from '../api/client';
import { getProducts } from '../api/endpoints';
import Button, { Loader } from '../components/Button';
import { useCart } from '../context/CartContext';
import { formatPrice, formatWeight, maxQuantity, type Product } from '../models/ProductModel';
import '../styles/ProductDetails.css';

export default function ProductDetails() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { addItem, buyNow } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  // The API provides a list endpoint only, so the product is looked up in that list.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getProducts()
      .then((list) => {
        if (!active) return;
        const found = list.find((p) => String(p.id) === id);
        if (found) setProduct(found);
        else setError('This product is unavailable.');
      })
      .catch((e: Error) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <Loader layout="page" />;
  if (error || !product) {
    return (
      <div className="container pd__state">
        <h1>Product not found</h1>
        <p>{error}</p>
        <Button to="/">Back to home</Button>
      </div>
    );
  }

  const max = maxQuantity(product);
  const soldOut = max === 0;
  const total = product.price * quantity;

  const handleAdd = () => {
    addItem(product, quantity);
    setAdded(true);
  };
  const handleBuyNow = () => {
    buyNow(product, quantity);
    navigate('/checkout');
  };

  return (
    <div className="pd container">
      <Link to="/" className="pd__back"><ArrowLeft size={18} /> Back</Link>

      <div className="pd__grid">
        <motion.div className="pd__main" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
          <img src={product.image} alt={product.name} width={1200} height={820} onError={onImageError} />
        </motion.div>

        <motion.div className="pd__info" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}>
          <h1 className="pd__title">{product.name}</h1>
          <p className="pd__desc">{product.description}</p>

          <div className="pd__price">
            <strong>{formatPrice(product.price)}</strong>
            <span>/ {formatWeight(product.weight)}</span>
          </div>
          <p className={`pd__stock ${soldOut ? 'is-out' : ''}`}>{soldOut ? 'Out of stock' : `In stock: ${product.stockQuantity}`}</p>

          {!soldOut && (
            <>
              <div className="pd__block">
                <span className="field__label" id="qty-label">Quantity</span>
                <div className="qty" role="group" aria-labelledby="qty-label">
                  <button type="button" className="qty__btn" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus size={18} /></button>
                  <span className="qty__value" aria-live="polite">{quantity}</span>
                  <button type="button" className="qty__btn" onClick={() => setQuantity((q) => Math.min(max, q + 1))} disabled={quantity >= max} aria-label="Increase quantity"><Plus size={18} /></button>
                </div>
              </div>

              <div className="pd__total">Total <strong>{formatPrice(total)}</strong></div>

              {added && (
                <p className="pd__added" role="status">
                  <span><Check size={16} strokeWidth={3} /></span> Added to cart. <Link to="/checkout">Go to checkout →</Link>
                </p>
              )}

              <div className="pd__actions">
                <Button variant="secondary" size="lg" block onClick={handleAdd}><ShoppingCart size={20} /> Add to cart</Button>
                <Button size="lg" block onClick={handleBuyNow}><Zap size={20} /> Buy now</Button>
              </div>
            </>
          )}
        </motion.div>
      </div>

      {!soldOut && (
        <div className="pd__bar">
          <div><small>Total</small><strong>{formatPrice(total)}</strong></div>
          <Button onClick={handleBuyNow}>Buy now</Button>
        </div>
      )}
    </div>
  );
}
