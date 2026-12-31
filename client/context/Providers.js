'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const LS = 'kashe_cart_v1';

export default function Providers({ children, settings }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const hydrated = useRef(false);

  const toast = useCallback((message, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const loadServerCart = useCallback(async () => {
    const { cart } = await api('/cart');
    setItems(cart.items.map((i) => ({ ...i, key: i._id })));
  }, []);

  // initial: session + local cart
  useEffect(() => {
    (async () => {
      try { setItems(JSON.parse(localStorage.getItem(LS) || '[]')); } catch {}
      hydrated.current = true;
      try {
        const { user } = await api('/auth/me');
        setUser(user);
        const local = JSON.parse(localStorage.getItem(LS) || '[]');
        if (local.length) await api('/cart/merge', { method: 'POST', body: { items: local.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })) } });
        localStorage.removeItem(LS);
        await loadServerCart();
        const w = await api('/wishlist');
        setWishlist(w.products.map((p) => p._id));
      } catch {}
      setReady(true);
    })();
  }, [loadServerCart]);

  // guests: persist cart locally
  useEffect(() => {
    if (hydrated.current && !user) localStorage.setItem(LS, JSON.stringify(items));
  }, [items, user]);

  const afterAuth = useCallback(async (u) => {
    setUser(u);
    const local = JSON.parse(localStorage.getItem(LS) || '[]');
    try {
      if (local.length) await api('/cart/merge', { method: 'POST', body: { items: local.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })) } });
      localStorage.removeItem(LS);
      await loadServerCart();
      const w = await api('/wishlist');
      setWishlist(w.products.map((p) => p._id));
    } catch {}
  }, [loadServerCart]);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    setUser(null); setItems([]); setWishlist([]);
    localStorage.removeItem(LS);
  }, []);

  const addToCart = useCallback(async (product, variant, quantity = 1) => {
    try {
      if (user) {
        const { cart } = await api('/cart', { method: 'POST', body: { productId: product._id, variantId: variant._id, quantity } });
        setItems(cart.items.map((i) => ({ ...i, key: i._id })));
      } else {
        if (!(variant.price > 0)) throw new Error('This product is not available for purchase yet');
        if (variant.stock < 1) throw new Error('Out of stock');
        setItems((prev) => {
          const key = `${product._id}:${variant._id}`;
          const ex = prev.find((i) => i.key === key);
          const qty = Math.min((ex?.quantity || 0) + quantity, Math.min(variant.stock, 20));
          const line = { key, productId: product._id, variantId: variant._id, name: product.name, slug: product.slug, variantName: variant.name, image: product.images?.[0]?.url, price: variant.price, compareAtPrice: variant.compareAtPrice, stock: variant.stock, quantity: qty };
          return ex ? prev.map((i) => (i.key === key ? line : i)) : [...prev, line];
        });
      }
      toast(`${product.name} added to your cart`);
      setCartOpen(false);
    } catch (e) { toast(e.message, 'error'); }
  }, [user, toast]);

  const setQty = useCallback(async (item, quantity) => {
    if (quantity < 1) return removeItem(item);
    try {
      if (user) {
        const { cart } = await api(`/cart/${item._id}`, { method: 'PUT', body: { quantity } });
        setItems(cart.items.map((i) => ({ ...i, key: i._id })));
      } else {
        setItems((prev) => prev.map((i) => (i.key === item.key ? { ...i, quantity: Math.min(quantity, i.stock, 20) } : i)));
      }
    } catch (e) { toast(e.message, 'error'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, toast]);

  const removeItem = useCallback(async (item) => {
    if (user) {
      const { cart } = await api(`/cart/${item._id}`, { method: 'DELETE' });
      setItems(cart.items.map((i) => ({ ...i, key: i._id })));
    } else setItems((prev) => prev.filter((i) => i.key !== item.key));
  }, [user]);

  const clearCart = useCallback(() => { setItems([]); localStorage.removeItem(LS); }, []);

  const toggleWish = useCallback(async (productId) => {
    if (!user) { toast('Please sign in to save favourites', 'error'); return; }
    const has = wishlist.includes(productId);
    setWishlist((w) => (has ? w.filter((x) => x !== productId) : [...w, productId]));
    try { await api(`/wishlist/${productId}`, { method: has ? 'DELETE' : 'POST' }); }
    catch (e) { setWishlist((w) => (has ? [...w, productId] : w.filter((x) => x !== productId))); toast(e.message, 'error'); }
  }, [user, wishlist, toast]);

  const count = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);

  const value = useMemo(() => ({
    settings, user, ready, afterAuth, logout, items, count, subtotal, addToCart, setQty, removeItem, clearCart,
    wishlist, toggleWish, toast, cartOpen, setCartOpen,
  }), [settings, user, ready, afterAuth, logout, items, count, subtotal, addToCart, setQty, removeItem, clearCart, wishlist, toggleWish, toast, cartOpen]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="fixed bottom-24 right-4 z-[100] flex flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`max-w-xs border px-5 py-3 text-sm shadow-lg ${t.type === 'error' ? 'border-red-300 bg-white text-red-800' : 'border-gold bg-espresso text-ivory'}`}>{t.message}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
