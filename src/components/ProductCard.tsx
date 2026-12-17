import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import { onImageError } from '../api/client';
import { useCart } from '../context/CartContext';
import { formatPrice, formatWeight, maxQuantity, type Product } from '../models/ProductModel';
import Button from './Button';

export default function ProductCard({ product }: { product: Product }) {
  const [quantity, setQuantity] = useState(1);
  const { buyNow } = useCart();
  const navigate = useNavigate();
  const max = maxQuantity(product);
  const soldOut = max === 0;

  const order = () => {
    buyNow(product, quantity);
    navigate('/checkout');
  };

  return (
    <article className="pcard">
      <Link to={`/product/${product.id}`} className="pcard__media" aria-label={`${product.name} – details`}>
        <motion.img
          src={product.image}
          alt={product.name}
          width={1200}
          height={820}
          loading="lazy"
          decoding="async"
          onError={onImageError}
          whileHover={{ scale: 1.04 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
        <span className="pcard__tag">{formatWeight(product.weight, 'mr')}</span>
      </Link>

      <div className="pcard__body">
        <h3 className="pcard__name">{product.name}</h3>
        <p className="pcard__desc">{product.description}</p>

        <div className="pcard__price">
          <strong>{formatPrice(product.price)}</strong>
          <span>/ {formatWeight(product.weight, 'mr')}</span>
        </div>

        <p className={`pcard__stock ${soldOut ? 'is-out' : ''}`}>
          {soldOut ? 'सध्या उपलब्ध नाही' : `उपलब्ध साठा: ${product.stockQuantity}`}
        </p>

        {!soldOut && (
          <div className="pcard__qty">
            <span className="field__label" id={`q-${product.id}`}>प्रमाण</span>
            <div className="qty" role="group" aria-labelledby={`q-${product.id}`}>
              <button type="button" className="qty__btn" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="कमी करा"><Minus size={18} /></button>
              <span className="qty__value" aria-live="polite">{quantity}</span>
              <button type="button" className="qty__btn" onClick={() => setQuantity((q) => Math.min(max, q + 1))} disabled={quantity >= max} aria-label="वाढवा"><Plus size={18} /></button>
            </div>
            <strong className="pcard__total">{formatPrice(product.price * quantity)}</strong>
          </div>
        )}

        <div className="pcard__actions">
          <Button size="lg" block onClick={order} disabled={soldOut}>
            Order now <ArrowRight size={20} />
          </Button>
          <Button variant="secondary" size="lg" block to={`/product/${product.id}`}>
            View details
          </Button>
        </div>
      </div>
    </article>
  );
}
