/** Raw product from GET /product/product/list/ */
export interface ApiProduct {
  id: number;
  is_active: boolean;
  name: string;
  description: string;
  image: string;
  weight: string;
  price: string;
  stock_quantity: number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  /** Final, ready-to-use URL (see resolveMediaUrl in api/client.ts) */
  image: string;
  /** As sent by the API, e.g. "500g" */
  weight: string;
  price: number;
  stockQuantity: number;
  isActive: boolean;
}

export const MAX_ORDER_QTY = 20;

/** Highest quantity a customer may choose */
export const maxQuantity = (p: Pick<Product, 'stockQuantity'>): number =>
  Math.max(0, Math.min(MAX_ORDER_QTY, p.stockQuantity));

export const formatPrice = (amount: number): string =>
  `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** "500g" → "500 g", "1kg" → "1 kg" (anything else is shown as received) */
export const formatWeight = (weight: string, language: 'en' | 'mr' = 'en'): string => {
  const m = weight.trim().match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|gms)$/i);
  if (!m) return weight;
  const kg = m[2].toLowerCase() === 'kg';
  const unit = language === 'mr' ? (kg ? 'कि.ग्रॅ.' : 'ग्रॅ.') : (kg ? 'kg' : 'g');
  return `${m[1]} ${unit}`;
};
