'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CurrencyInfo,
  DEFAULT_CURRENCIES,
  formatMoneyFromUsdCents,
  getCurrencyByCode,
} from '@/lib/currency';

export interface CartItemView {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  title: string;
  variantLabel: string;
  image: string;
  qty: number;
  unitPriceUsdCents: number;
  compareAtUsdCents: number;
  lineTotalUsdCents: number;
  isOrderBump: boolean;
}

export interface OrderBumpView {
  id: string;
  headline: string;
  description: string | null;
  discountPercent: number;
  variantId: string;
  title: string;
  image: string;
  originalPriceUsdCents: number;
  offerPriceUsdCents: number;
  alreadyInCart: boolean;
}

export interface CartStateView {
  cartId: string | null;
  currencyCode: string;
  discountCode: string | null;
  itemCount: number;
  items: CartItemView[];
  subtotalUsdCents: number;
  shippingUsdCents: number;
  freeShippingThresholdUsdCents: number | null;
  orderBump: OrderBumpView | null;
}

export interface AuthUserView {
  id: string;
  email: string;
  name: string | null;
  role: string;
}

interface ToastItem {
  id: string;
  message: string;
}

interface StoreContextValue {
  currencies: CurrencyInfo[];
  currency: CurrencyInfo;
  setCurrencyCode: (code: string) => Promise<void>;
  formatPrice: (usdCents: number) => string;
  cart: CartStateView;
  cartLoading: boolean;
  refreshCart: () => Promise<void>;
  addToCart: (
    variantId: string,
    qty?: number,
    options?: { openDrawer?: boolean; isOrderBump?: boolean }
  ) => Promise<void>;
  updateCartQty: (variantId: string, qty: number) => Promise<void>;
  removeCartItem: (variantId: string) => Promise<void>;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  isMobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  user: AuthUserView | null;
  refreshUser: () => Promise<void>;
  showToast: (message: string) => void;
}

const emptyCart: CartStateView = {
  cartId: null,
  currencyCode: 'USD',
  discountCode: null,
  itemCount: 0,
  items: [],
  subtotalUsdCents: 0,
  shippingUsdCents: 499,
  freeShippingThresholdUsdCents: 3500,
  orderBump: null,
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [currencies, setCurrencies] = useState<CurrencyInfo[]>(DEFAULT_CURRENCIES);
  const [currencyCode, setCurrencyCodeState] = useState<string>('USD');
  const [cart, setCart] = useState<CartStateView>(emptyCart);
  const [cartLoading, setCartLoading] = useState(false);
  const [isCartOpen, setCartOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);
  const [user, setUser] = useState<AuthUserView | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const hydrateCartResponse = useCallback((data: Record<string, unknown>) => {
    const pricing = (data.pricing || {}) as Record<string, unknown>;
    setCart({
      cartId: (data.cartId as string) || null,
      currencyCode: (data.currencyCode as string) || 'USD',
      discountCode: (data.discountCode as string) || null,
      itemCount: Number(data.itemCount || 0),
      items: (pricing.items as CartItemView[]) || [],
      subtotalUsdCents: Number(pricing.subtotalUsdCents || 0),
      shippingUsdCents: Number(pricing.shippingUsdCents ?? 499),
      freeShippingThresholdUsdCents:
        pricing.freeShippingThresholdUsdCents !== undefined
          ? Number(pricing.freeShippingThresholdUsdCents)
          : 3500,
      orderBump: (data.orderBump as OrderBumpView) || null,
    });
    if (typeof data.currencyCode === 'string') {
      setCurrencyCodeState(data.currencyCode);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/cart', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        hydrateCartResponse(data);
      }
    } catch {
      // ignore initial offline error
    }
  }, [hydrateCartResponse]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshCart();
    refreshUser();
    fetch('/api/v1/currencies')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.currencies?.length) setCurrencies(d.currencies);
      })
      .catch(() => {});
  }, [refreshCart, refreshUser]);

  const setCurrencyCode = useCallback(
    async (code: string) => {
      setCurrencyCodeState(code);
      try {
        const res = await fetch('/api/v1/cart', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currencyCode: code }),
        });
        if (res.ok) {
          hydrateCartResponse(await res.json());
        }
      } catch {
        // ignore
      }
      showToast(`Currency updated to ${code}`);
    },
    [hydrateCartResponse, showToast]
  );

  const addToCart = useCallback(
    async (
      variantId: string,
      qty = 1,
      options?: { openDrawer?: boolean; isOrderBump?: boolean }
    ) => {
      setCartLoading(true);
      try {
        const res = await fetch('/api/v1/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variantId, qty, isOrderBump: options?.isOrderBump }),
        });
        if (res.ok) {
          hydrateCartResponse(await res.json());
          if (options?.openDrawer !== false) {
            setCartOpen(true);
          }
          showToast('Added product to cart successfully');
        }
      } finally {
        setCartLoading(false);
      }
    },
    [hydrateCartResponse, showToast]
  );

  const updateCartQty = useCallback(
    async (variantId: string, qty: number) => {
      setCartLoading(true);
      try {
        const res = await fetch('/api/v1/cart', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variantId, qty }),
        });
        if (res.ok) {
          hydrateCartResponse(await res.json());
        }
      } finally {
        setCartLoading(false);
      }
    },
    [hydrateCartResponse]
  );

  const removeCartItem = useCallback(
    async (variantId: string) => {
      setCartLoading(true);
      try {
        const res = await fetch(`/api/v1/cart?variantId=${encodeURIComponent(variantId)}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          hydrateCartResponse(await res.json());
        }
      } finally {
        setCartLoading(false);
      }
    },
    [hydrateCartResponse]
  );

  const currency = getCurrencyByCode(currencyCode, currencies);
  const formatPrice = useCallback(
    (usdCents: number) => formatMoneyFromUsdCents(usdCents, currency),
    [currency]
  );

  return (
    <StoreContext.Provider
      value={{
        currencies,
        currency,
        setCurrencyCode,
        formatPrice,
        cart,
        cartLoading,
        refreshCart,
        addToCart,
        updateCartQty,
        removeCartItem,
        isCartOpen,
        setCartOpen,
        isSearchOpen,
        setSearchOpen,
        isMobileNavOpen,
        setMobileNavOpen,
        user,
        refreshUser,
        showToast,
      }}
    >
      {children}
      <div className="toast-container" id="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span className="toast__dot" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
