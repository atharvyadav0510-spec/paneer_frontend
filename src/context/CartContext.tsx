import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { maxQuantity, type Product } from '../models/ProductModel';

export interface CartItem {
  productId: number;
  name: string;
  image: string;
  weight: string;
  unitPrice: number;
  quantity: number;
  /** stock at the time it was added; the server has the final say */
  maxQty: number;
}

interface CartContextValue {
  /** Saved cart (persisted in localStorage) */
  items: CartItem[];
  /** What checkout shows: the "buy now" item if present, otherwise the cart */
  checkoutItems: CartItem[];
  isBuyNow: boolean;
  count: number;
  checkoutSubtotal: number;
  addItem: (product: Product, quantity: number) => void;
  buyNow: (product: Product, quantity: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  /** Remove specific lines after their orders were confirmed by the API */
  clearOrdered: (productIds: number[]) => void;
}

const CART_KEY = 'yb_cart';
const BUY_NOW_KEY = 'yb_buy_now';

const read = <T,>(storage: Storage, key: string, fallback: T): T => {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (storage: Storage, key: string, value: unknown) => {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable – cart still works in memory */
  }
};

const clamp = (q: number, max: number) => Math.max(1, Math.min(max || 1, q));

const makeItem = (p: Product, quantity: number): CartItem => {
  const max = maxQuantity(p);
  return { productId: p.id, name: p.name, image: p.image, weight: p.weight, unitPrice: p.price, quantity: clamp(quantity, max), maxQty: max };
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => read<CartItem[]>(localStorage, CART_KEY, []));
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(() => read<CartItem | null>(sessionStorage, BUY_NOW_KEY, null));

  useEffect(() => write(localStorage, CART_KEY, items), [items]);
  useEffect(() => write(sessionStorage, BUY_NOW_KEY, buyNowItem), [buyNowItem]);

  const addItem = useCallback((product: Product, quantity: number) => {
    const incoming = makeItem(product, quantity);
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === incoming.productId);
      if (!existing) return [...prev, incoming];
      return prev.map((i) => (i.productId === incoming.productId ? { ...incoming, quantity: clamp(i.quantity + incoming.quantity, incoming.maxQty) } : i));
    });
    setBuyNowItem(null);
  }, []);

  const buyNow = useCallback((product: Product, quantity: number) => setBuyNowItem(makeItem(product, quantity)), []);

  const updateQuantity = useCallback((productId: number, quantity: number) => {
    setBuyNowItem((prev) => (prev && prev.productId === productId ? { ...prev, quantity: clamp(quantity, prev.maxQty) } : prev));
    setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: clamp(quantity, i.maxQty) } : i)));
  }, []);

  const removeItem = useCallback((productId: number) => {
    setBuyNowItem((prev) => (prev && prev.productId === productId ? null : prev));
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearOrdered = useCallback((productIds: number[]) => {
    setBuyNowItem((prev) => (prev && productIds.includes(prev.productId) ? null : prev));
    // a "buy now" order does not touch the saved cart
    setItems((prev) => (buyNowItem ? prev : prev.filter((i) => !productIds.includes(i.productId))));
  }, [buyNowItem]);

  const value = useMemo<CartContextValue>(() => {
    const checkoutItems = buyNowItem ? [buyNowItem] : items;
    return {
      items,
      checkoutItems,
      isBuyNow: Boolean(buyNowItem),
      count: items.reduce((n, i) => n + i.quantity, 0),
      checkoutSubtotal: checkoutItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
      addItem,
      buyNow,
      updateQuantity,
      removeItem,
      clearOrdered,
    };
  }, [items, buyNowItem, addItem, buyNow, updateQuantity, removeItem, clearOrdered]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
