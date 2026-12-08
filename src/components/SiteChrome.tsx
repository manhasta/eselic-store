'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';
import { ProductImage } from './ProductImage';
import { Menu, Search, ShoppingBag, Trash2, User, ShieldCheck, X } from 'lucide-react';

const LOGO_URL = 'https://cdn.bettamax.com/prod/2026-07-29/unknown-9.jpg';

interface SearchProduct {
  slug: string;
  title: string;
  media: Array<{ url: string }>;
  variants: Array<{ priceUsdCents: number }>;
}

export function SiteChrome({
  children,
  announcementText = 'Welcome to our store — Free Worldwide Shipping on orders $35+',
}: {
  children: React.ReactNode;
  announcementText?: string;
}) {
  const pathname = usePathname();
  const {
    currencies,
    currency,
    setCurrencyCode,
    formatPrice,
    cart,
    updateCartQty,
    removeCartItem,
    isCartOpen,
    setCartOpen,
    isSearchOpen,
    setSearchOpen,
    isMobileNavOpen,
    setMobileNavOpen,
    user,
    showToast,
  } = useStore();

  const [curOpen, setCurOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchProduct[]>([]);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCartOpen(false);
        setSearchOpen(false);
        setMobileNavOpen(false);
        setCurOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCartOpen, setSearchOpen, setMobileNavOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const timer = setTimeout(() => {
      fetch(`/api/v1/products?limit=8${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : '&bestSellers=true'}`)
        .then((r) => (r.ok ? r.json() : { products: [] }))
        .then((d) => setSearchResults(d.products || []))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [isSearchOpen, searchQuery]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    const res = await fetch('/api/v1/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newsletterEmail, source: 'FOOTER' }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message || 'Subscribed to EseLic updates!');
      setNewsletterEmail('');
    } else {
      showToast(data.error || 'Subscription failed');
    }
  };

  const freeThreshold = cart.freeShippingThresholdUsdCents ?? 3500;
  const remainingForFreeShip = Math.max(0, freeThreshold - cart.subtotalUsdCents);
  const freeShipPct = Math.min(100, Math.round((cart.subtotalUsdCents / freeThreshold) * 100));

  const anyOverlayOpen = isCartOpen || isSearchOpen || isMobileNavOpen;

  return (
    <div className="btm-storefront-root">
      {/* Announcement Bar */}
      <div className="announcement-bar" id="section-6">
        <div className="announcement-bar__inner">
          <span>{announcementText}</span>
        </div>
      </div>

      {/* Site Header */}
      <header className="site-header">
        <div className="site-header__inner">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            <nav className="header-nav" aria-label="Main">
              <Link href="/" className={`header-nav__link ${pathname === '/' ? 'is-active' : ''}`}>
                Home
              </Link>
              <Link
                href="/catalog"
                className={`header-nav__link ${pathname.startsWith('/catalog') ? 'is-active' : ''}`}
              >
                Catalog
              </Link>
              <Link
                href="/contact"
                className={`header-nav__link ${pathname.startsWith('/contact') ? 'is-active' : ''}`}
              >
                Contact
              </Link>
            </nav>
          </div>

          <Link href="/" className="header-logo" aria-label="EseLic Home">
            <ProductImage src={LOGO_URL} alt="EseLic" loading="eager" />
          </Link>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
            >
              <Search size={22} />
            </button>

            <div className={`currency-dropdown ${curOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className="currency-trigger"
                onClick={() => setCurOpen((o) => !o)}
              >
                <span>{currency.label}</span>
              </button>
              <div className="currency-menu" role="listbox">
                {currencies.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    className={`currency-option ${c.code === currency.code ? 'is-selected' : ''}`}
                    onClick={() => {
                      setCurrencyCode(c.code);
                      setCurOpen(false);
                    }}
                  >
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <Link
              href={user && user.role !== 'CUSTOMER' ? '/admin' : '/account'}
              className="icon-btn"
              aria-label="Account"
              title={user ? `${user.email} (${user.role})` : 'Sign In / Orders'}
            >
              {user && user.role !== 'CUSTOMER' ? <ShieldCheck size={22} /> : <User size={22} />}
            </Link>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setCartOpen(true)}
              aria-label="Cart"
            >
              <ShoppingBag size={22} />
              <span className="cart-badge">{cart.itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main>{children}</main>

      {/* Site Footer */}
      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <Link href="/" className="footer-brand__logo" aria-label="EseLic">
              <ProductImage src={LOGO_URL} alt="EseLic" />
            </Link>
            <ul className="footer-brand__info">
              <li>support@beejuns.com</li>
              <li>Betta Ecom</li>
              <li>30 N Gould St Ste R, Sheridan, WY, 82801, US</li>
              <li>+17373390742</li>
            </ul>
          </div>

          <div>
            <h6 className="footer-col__title">Support</h6>
            <ul className="footer-links">
              <li>
                <Link href="/order-tracking">Order Tracking</Link>
              </li>
              <li>
                <Link href="/contact">Contact Us</Link>
              </li>
              <li>
                <Link href="/account">My Account</Link>
              </li>
              <li>
                <Link href="/admin">Admin Portal</Link>
              </li>
            </ul>
          </div>

          <div>
            <h6 className="footer-col__title">Policy</h6>
            <ul className="footer-links">
              <li>
                <Link href="/policies#refund">Return &amp; Refund Policy</Link>
              </li>
              <li>
                <Link href="/policies#privacy">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/policies#shipping">Shipping Policy</Link>
              </li>
              <li>
                <Link href="/policies#terms">Term Of Service</Link>
              </li>
            </ul>
          </div>

          <div>
            <h6 className="footer-col__title">Subscribe to our emails</h6>
            <p className="footer-newsletter__sub">
              Join our email list for exclusive offers and the latest news
            </p>
            <form className="footer-newsletter__form" onSubmit={handleNewsletter}>
              <input
                type="email"
                className="footer-newsletter__input"
                placeholder="name@example.com"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                required
              />
              <button type="submit" className="footer-newsletter__btn">
                Sign up
              </button>
            </form>
          </div>
        </div>
      </footer>

      {/* Global Backdrop */}
      <div
        className={`backdrop ${anyOverlayOpen ? 'is-open' : ''}`}
        onClick={() => {
          setCartOpen(false);
          setSearchOpen(false);
          setMobileNavOpen(false);
        }}
      />

      {/* Search Modal */}
      <div className={`search-modal ${isSearchOpen ? 'is-open' : ''}`} role="dialog">
        <div className="search-modal__inner">
          <div className="search-modal__bar">
            <div className="search-modal__input-wrap">
              <Search size={18} />
              <input
                type="search"
                className="search-modal__input"
                placeholder="Search fidget keychains, bundles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus={isSearchOpen}
              />
            </div>
            <button
              type="button"
              className="search-modal__close"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
            >
              <X size={22} />
            </button>
          </div>
          <div className="search-results">
            {searchResults.length === 0 ? (
              <p style={{ padding: 16, textAlign: 'center', color: '#828282', fontSize: 14 }}>
                No products found for &quot;{searchQuery}&quot;.
              </p>
            ) : (
              searchResults.map((p) => (
                <Link
                  key={p.slug}
                  href={`/products/${p.slug}`}
                  className="search-result-item"
                  onClick={() => setSearchOpen(false)}
                >
                  <ProductImage src={p.media[0]?.url || ''} alt={p.title} />
                  <div>
                    <div className="search-result-item__title">{p.title}</div>
                    <div className="search-result-item__price">
                      {formatPrice(p.variants[0]?.priceUsdCents || 0)}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Cart Drawer with Free Shipping Progress Bar */}
      <aside className={`cart-drawer ${isCartOpen ? 'is-open' : ''}`} role="dialog">
        <div className="cart-drawer__header">
          <h3 className="cart-drawer__title">Your shopping cart ({cart.itemCount})</h3>
          <button
            type="button"
            className="cart-drawer__close"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
          >
            &times;
          </button>
        </div>

        {cart.items.length > 0 && (
          <div className="bg-[#f4f7f1] px-5 py-3 border-b border-[#e5ebe0]">
            <p className="text-xs font-medium text-[#1f3a34] mb-1.5">
              {remainingForFreeShip > 0
                ? `Add ${formatPrice(remainingForFreeShip)} more to unlock FREE Worldwide Shipping!`
                : 'Congrats! You unlocked FREE Worldwide Shipping!'}
            </p>
            <div className="w-full h-2 bg-[#dae1d3] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#456824] transition-all duration-300"
                style={{ width: `${freeShipPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="cart-drawer__body">
          {cart.items.length === 0 ? (
            <div className="cart-empty">
              <h3>Your cart is empty</h3>
              <p>Add your favorite mechanical clicker to get started.</p>
              <button
                type="button"
                className="btn-black"
                onClick={() => setCartOpen(false)}
              >
                Continue shopping
              </button>
            </div>
          ) : (
            <div className="cart-items">
              {cart.items.map((item) => (
                <div key={item.variantId} className="cart-item cart-item--eselic">
                  <div className="cart-item__thumb-wrap">
                    <ProductImage src={item.image} alt={item.title} />
                    <span className="cart-item__qty-pill">{item.qty}</span>
                  </div>
                  <div className="cart-item__info">
                    <Link
                      href={`/products/${item.slug}`}
                      className="cart-item__title"
                      onClick={() => setCartOpen(false)}
                    >
                      {item.title}
                    </Link>
                    <div className="cart-item__variant">
                      {item.variantLabel} {item.isOrderBump ? '• Special Offer' : ''}
                    </div>
                    <div className="cart-item__qty">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variantId, item.qty - 1)}
                        disabled={item.qty <= 1}
                      >
                        −
                      </button>
                      <span>{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variantId, item.qty + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-item__right">
                    <div className="cart-item__prices">
                      {item.compareAtUsdCents > item.unitPriceUsdCents && (
                        <span className="cart-item__compare">
                          {formatPrice(item.compareAtUsdCents * item.qty)}
                        </span>
                      )}
                      <span className="cart-item__price">
                        {formatPrice(item.lineTotalUsdCents)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="cart-item__trash"
                      onClick={() => removeCartItem(item.variantId)}
                      aria-label="Remove item"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="cart-drawer__footer">
            <div className="cart-summary-row">
              <span>Subtotal ({cart.itemCount} item(s))</span>
              <span style={{ fontWeight: 500 }}>{formatPrice(cart.subtotalUsdCents)}</span>
            </div>
            <p className="cart-summary-note">Shipping and taxes calculated at checkout.</p>
            <div className="cart-summary-total">
              <span>Estimated Total</span>
              <span>{formatPrice(cart.subtotalUsdCents)}</span>
            </div>
            <Link
              href="/checkout"
              className="cart-checkout-cta"
              onClick={() => setCartOpen(false)}
            >
              Proceed to Checkout
            </Link>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      <aside className={`mobile-drawer ${isMobileNavOpen ? 'is-open' : ''}`} role="dialog">
        <div className="mobile-drawer__header">
          <Link href="/" className="header-logo" style={{ height: 40 }} onClick={() => setMobileNavOpen(false)}>
            <ProductImage src={LOGO_URL} alt="EseLic" />
          </Link>
          <button
            type="button"
            className="cart-drawer__close"
            onClick={() => setMobileNavOpen(false)}
          >
            &times;
          </button>
        </div>
        <nav className="mobile-drawer__nav">
          <Link href="/" className="mobile-drawer__link" onClick={() => setMobileNavOpen(false)}>
            Home
          </Link>
          <Link href="/catalog" className="mobile-drawer__link" onClick={() => setMobileNavOpen(false)}>
            Catalog
          </Link>
          <Link href="/contact" className="mobile-drawer__link" onClick={() => setMobileNavOpen(false)}>
            Contact
          </Link>
          <Link href="/order-tracking" className="mobile-drawer__link" onClick={() => setMobileNavOpen(false)}>
            Order Tracking
          </Link>
          <Link href="/account" className="mobile-drawer__link" onClick={() => setMobileNavOpen(false)}>
            My Account
          </Link>
          <Link href="/admin" className="mobile-drawer__link" onClick={() => setMobileNavOpen(false)}>
            Admin Dashboard
          </Link>
        </nav>
      </aside>
    </div>
  );
}
