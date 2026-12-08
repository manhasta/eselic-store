'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/components/StoreProvider';
import { ProductImage } from '@/components/ProductImage';
import { loadStripe, Stripe as StripeClient } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { Clock, Lock, Sparkles, CheckCircle2 } from 'lucide-react';

const LOGO_URL = 'https://cdn.bettamax.com/prod/2026-07-29/unknown-9.jpg';

interface CheckoutPricing {
  items: Array<{
    variantId: string;
    title: string;
    variantLabel: string;
    image: string;
    qty: number;
    lineTotalUsdCents: number;
    isOrderBump: boolean;
  }>;
  currencyCode: string;
  subtotalUsdCents: number;
  discountUsdCents: number;
  discountCode: string | null;
  discountDescription: string | null;
  shippingUsdCents: number;
  shippingMethodName: string;
  taxUsdCents: number;
  taxLabel: string | null;
  totalUsdCents: number;
  totalDisplayCents: number;
  stockIssues: string[];
}

function StripeElementForm({
  orderNumber,
  email,
  onSuccess,
}: {
  orderNumber: string;
  email: string;
  onSuccess: (orderNum: string, emailStr: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/order-tracking?order=${orderNumber}&email=${encodeURIComponent(email)}`,
      },
      redirect: 'if_required',
    });

    if (error) {
      setErrorMsg(error.message || 'Payment failed');
      setSubmitting(false);
    } else {
      onSuccess(orderNumber, email);
    }
  };

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      <PaymentElement />
      {errorMsg && <p className="text-sm text-red-600 font-medium">{errorMsg}</p>}
      <button type="submit" disabled={!stripe || submitting} className="checkout-pay-btn">
        {submitting ? 'Processing payment...' : 'Complete Secure Payment'}
      </button>
    </form>
  );
}

export default function CheckoutPage() {
  const { cart, currency, formatPrice, addToCart, removeCartItem, refreshCart, showToast } =
    useStore();

  const [pricing, setPricing] = useState<CheckoutPricing | null>(null);
  const [gateways, setGateways] = useState<{
    stripeEnabled: boolean;
    stripePublishableKey: string | null;
    paypalEnabled: boolean;
    demoModeAvailable: boolean;
  }>({
    stripeEnabled: false,
    stripePublishableKey: null,
    paypalEnabled: false,
    demoModeAvailable: true,
  });

  const [secondsLeft, setSecondsLeft] = useState(599);
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('CA');
  const [zip, setZip] = useState('');
  const [country, setCountry] = useState('US');
  const [phone, setPhone] = useState('+1 ');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<string | null>(null);
  const [discountMsg, setDiscountMsg] = useState<string>(
    'Tip: Try SAVE10 for 10% off or FREESHIP for free shipping.'
  );
  const [discountError, setDiscountError] = useState(false);

  const [paymentChoice, setPaymentChoice] = useState<'CARD' | 'APPLE_PAY' | 'GOOGLE_PAY' | 'PAYPAL'>('CARD');
  const [submitting, setSubmitting] = useState(false);
  const [stripePromise, setStripePromise] = useState<Promise<StripeClient | null> | null>(null);
  const [stripeSecret, setStripeSecret] = useState<string | null>(null);
  const [pendingOrderNumber, setPendingOrderNumber] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    email: string;
    totalFormatted: string;
  } | null>(null);

  const syncSession = useCallback(
    async (overrides?: { countryCode?: string; stateCode?: string; discountCode?: string | null; email?: string }) => {
      const res = await fetch('/api/v1/checkout/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode: overrides?.countryCode ?? country,
          stateCode: overrides?.stateCode ?? stateCode,
          discountCode:
            overrides && 'discountCode' in overrides ? overrides.discountCode : appliedDiscount,
          currencyCode: currency.code,
          ...(overrides?.email ? { email: overrides.email } : {}),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPricing(data.pricing);
        setGateways(data.gateways);
        if (data.gateways.stripeEnabled && data.gateways.stripePublishableKey && !stripePromise) {
          setStripePromise(loadStripe(data.gateways.stripePublishableKey));
        }
      }
    },
    [country, stateCode, appliedDiscount, currency.code, stripePromise]
  );

  useEffect(() => {
    if (cart.itemCount > 0) {
      syncSession();
    }
  }, [cart.itemCount, cart.subtotalUsdCents, currency.code, country, stateCode, syncSession]);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleApplyDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = discountInput.trim().toUpperCase();
    if (!code) return;

    const res = await fetch('/api/v1/discounts/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        subtotalUsdCents: pricing?.subtotalUsdCents || cart.subtotalUsdCents,
      }),
    });
    const data = await res.json();
    if (res.ok && data.valid) {
      setAppliedDiscount(data.code);
      setDiscountMsg(`Code "${data.code}" applied — ${data.description}!`);
      setDiscountError(false);
      await syncSession({ discountCode: data.code });
      showToast(`Promo code ${data.code} applied!`);
    } else {
      setDiscountMsg(data.message || `Code "${code}" is invalid.`);
      setDiscountError(true);
    }
  };

  const handleToggleOrderBump = async () => {
    if (!cart.orderBump) return;
    if (cart.orderBump.alreadyInCart) {
      await removeCartItem(cart.orderBump.variantId);
    } else {
      await addToCart(cart.orderBump.variantId, 1, { openDrawer: false, isOrderBump: true });
    }
    await syncSession();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || !firstName || !lastName || !address1 || !city || !zip) {
      showToast('Please complete all required shipping fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/checkout/stripe-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          phone,
          shippingAddress: {
            firstName,
            lastName,
            address1,
            address2,
            city,
            state: stateCode || 'N/A',
            zip,
            country,
          },
          discountCode: appliedDiscount,
          currencyCode: currency.code,
          paymentMethodChoice: paymentChoice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Checkout error');
        setSubmitting(false);
        return;
      }

      if (data.mode === 'stripe' && data.clientSecret) {
        setStripeSecret(data.clientSecret);
        setPendingOrderNumber(data.orderNumber);
        setSubmitting(false);
        return;
      }

      // Sandbox Demo completed in real PostgreSQL DB
      await refreshCart();
      setConfirmedOrder({
        orderNumber: data.orderNumber,
        email: data.email,
        totalFormatted: formatPrice(pricing?.totalUsdCents || cart.subtotalUsdCents),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  if (cart.itemCount === 0 && !confirmedOrder) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-white">
        <ProductImage src={LOGO_URL} alt="EseLic" className="h-14 mb-6" />
        <h1 className="text-2xl font-bold text-[#1f3a34] mb-2">Your cart is empty</h1>
        <p className="text-sm text-[#4a4a4a] mb-6">Add a fidget keychain before checking out.</p>
        <Link href="/catalog" className="btn-primary max-w-xs">
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="checkout-body min-h-screen">
      <header className="checkout-header">
        <Link href="/" className="checkout-header__logo" aria-label="Return to EseLic Home">
          <ProductImage src={LOGO_URL} alt="EseLic" loading="eager" />
        </Link>
      </header>

      <main className="checkout-layout">
        {/* Left Column */}
        <section className="checkout-left">
          <div className="checkout-left__inner">
            <div className="checkout-urgency">
              <div className="checkout-urgency__icon">
                <Clock size={26} color="#D11D10" />
              </div>
              <div className="checkout-urgency__text">
                <div className="checkout-urgency__title">LIMITED STOCK!</div>
                <div className="checkout-urgency__sub">
                  Your order is reserved for{' '}
                  <strong className="checkout-timer">
                    {mins}:{secs}
                  </strong>
                </div>
              </div>
            </div>

            {/* Express Checkout Bar */}
            <div className="checkout-block">
              <h1 className="checkout-heading-lg">Express checkout</h1>
              <div className="express-grid">
                <button
                  type="button"
                  className={`express-btn express-btn--apple ${paymentChoice === 'APPLE_PAY' ? 'ring-2 ring-[#456824]' : ''}`}
                  onClick={() => {
                    setPaymentChoice('APPLE_PAY');
                    showToast('Apple Pay selected — complete shipping details below');
                  }}
                >
                  <span>Apple Pay</span>
                </button>
                <button
                  type="button"
                  className={`express-btn express-btn--gpay ${paymentChoice === 'GOOGLE_PAY' ? 'ring-2 ring-[#456824]' : ''}`}
                  onClick={() => {
                    setPaymentChoice('GOOGLE_PAY');
                    showToast('Google Pay selected — complete shipping details below');
                  }}
                >
                  <span>Google Pay</span>
                </button>
                <button
                  type="button"
                  className={`express-btn bg-[#FFC439] text-[#003087] font-bold ${paymentChoice === 'PAYPAL' ? 'ring-2 ring-[#456824]' : ''}`}
                  onClick={() => {
                    setPaymentChoice('PAYPAL');
                    showToast('PayPal selected — complete shipping details below');
                  }}
                >
                  <span>PayPal</span>
                </button>
              </div>
              <div className="checkout-divider">
                <span>or continue with details</span>
              </div>
            </div>

            {stripeSecret && stripePromise && pendingOrderNumber ? (
              <div className="p-5 rounded-xl border border-[#d9d9d9] bg-white">
                <h2 className="checkout-heading mb-3">Complete Payment ({pendingOrderNumber})</h2>
                <Elements stripe={stripePromise} options={{ clientSecret: stripeSecret }}>
                  <StripeElementForm
                    orderNumber={pendingOrderNumber}
                    email={email}
                    onSuccess={async (num, em) => {
                      await refreshCart();
                      setConfirmedOrder({
                        orderNumber: num,
                        email: em,
                        totalFormatted: formatPrice(pricing?.totalUsdCents || 0),
                      });
                    }}
                  />
                </Elements>
              </div>
            ) : (
              <form onSubmit={handlePlaceOrder} noValidate>
                {/* Email */}
                <div className="checkout-block">
                  <h2 className="checkout-heading">Contact Email</h2>
                  <div className="float-field">
                    <label htmlFor="chk-email">Email</label>
                    <input
                      id="chk-email"
                      type="email"
                      required
                      placeholder=" "
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => {
                        if (email.includes('@')) syncSession({ email });
                      }}
                    />
                  </div>
                </div>

                {/* Delivery */}
                <div className="checkout-block">
                  <h2 className="checkout-heading">Delivery to</h2>
                  <div className="checkout-stack">
                    <div className="float-field float-field--select">
                      <label htmlFor="chk-country">Country/Region</label>
                      <select
                        id="chk-country"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                      >
                        <option value="US">United States</option>
                        <option value="CA">Canada</option>
                        <option value="GB">United Kingdom</option>
                        <option value="AU">Australia</option>
                        <option value="DE">Germany</option>
                        <option value="FR">France</option>
                        <option value="SE">Sweden</option>
                        <option value="CZ">Czech Republic</option>
                      </select>
                    </div>

                    <div className="checkout-row-2">
                      <div className="float-field">
                        <label htmlFor="chk-fname">First name</label>
                        <input
                          id="chk-fname"
                          required
                          placeholder=" "
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                      </div>
                      <div className="float-field">
                        <label htmlFor="chk-lname">Last name</label>
                        <input
                          id="chk-lname"
                          required
                          placeholder=" "
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="float-field">
                      <label htmlFor="chk-address">Address</label>
                      <input
                        id="chk-address"
                        required
                        placeholder=" "
                        value={address1}
                        onChange={(e) => setAddress1(e.target.value)}
                      />
                    </div>

                    <div className="float-field">
                      <label htmlFor="chk-apt">Apartment, suite, etc. (optional)</label>
                      <input
                        id="chk-apt"
                        placeholder=" "
                        value={address2}
                        onChange={(e) => setAddress2(e.target.value)}
                      />
                    </div>

                    <div className="checkout-row-3">
                      <div className="float-field">
                        <label htmlFor="chk-city">City</label>
                        <input
                          id="chk-city"
                          required
                          placeholder=" "
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        />
                      </div>
                      <div className="float-field float-field--select">
                        <label htmlFor="chk-state">State / Region</label>
                        <select
                          id="chk-state"
                          value={stateCode}
                          onChange={(e) => setStateCode(e.target.value)}
                        >
                          <option value="CA">California</option>
                          <option value="NY">New York</option>
                          <option value="TX">Texas</option>
                          <option value="FL">Florida</option>
                          <option value="WA">Washington</option>
                          <option value="WY">Wyoming</option>
                          <option value="OTHER">Other / Non-US</option>
                        </select>
                      </div>
                      <div className="float-field">
                        <label htmlFor="chk-zip">Zip code</label>
                        <input
                          id="chk-zip"
                          required
                          placeholder=" "
                          value={zip}
                          onChange={(e) => setZip(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="float-field">
                      <label htmlFor="chk-phone">Phone number</label>
                      <input
                        id="chk-phone"
                        type="tel"
                        placeholder=" "
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Checkout Order Bump */}
                {cart.orderBump && (
                  <div className="mb-6 p-4 rounded-xl border-2 border-dashed border-[#456824] bg-[#f4f7f1]">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cart.orderBump.alreadyInCart}
                        onChange={handleToggleOrderBump}
                        className="mt-1 w-4 h-4 accent-[#456824]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-[#1f3a34]">
                          <Sparkles size={15} className="text-[#456824]" />
                          <span>{cart.orderBump.headline}</span>
                        </div>
                        <p className="text-xs text-[#4a4a4a] mt-1">{cart.orderBump.description}</p>
                        <div className="mt-1.5 flex items-center gap-2 text-xs">
                          <span className="line-through text-[#828282]">
                            {formatPrice(cart.orderBump.originalPriceUsdCents)}
                          </span>
                          <span className="font-bold text-[#456824]">
                            Only {formatPrice(cart.orderBump.offerPriceUsdCents)} (Save{' '}
                            {cart.orderBump.discountPercent}%)
                          </span>
                        </div>
                      </div>
                    </label>
                  </div>
                )}

                {/* Payment Method Selector (PCI-DSS SAQ-A Compliant) */}
                <div className="checkout-block">
                  <h2 className="checkout-heading">Payment</h2>
                  <p className="checkout-payment-sub">
                    All transactions are encrypted via Stripe &amp; PayPal (PCI-DSS SAQ-A). Card
                    numbers never touch our servers.
                  </p>

                  <div className="payment-box">
                    <div className="payment-box__header">
                      <span className="payment-box__label">
                        Selected Method:{' '}
                        <strong>
                          {paymentChoice === 'CARD'
                            ? 'Visa / Mastercard / Amex / Debit'
                            : paymentChoice.replace('_', ' ')}
                        </strong>
                      </span>
                      <div className="payment-brands">
                        <span className="card-brand card-brand--visa">VISA</span>
                        <span className="card-brand card-brand--amex">AMEX</span>
                        <span className="card-brand card-brand--jcb">PAYPAL</span>
                      </div>
                    </div>
                    <div className="payment-box__body">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { id: 'CARD', label: 'Credit / Debit' },
                            { id: 'APPLE_PAY', label: 'Apple Pay' },
                            { id: 'GOOGLE_PAY', label: 'Google Pay' },
                            { id: 'PAYPAL', label: 'PayPal' },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentChoice(m.id)}
                            className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition ${
                              paymentChoice === m.id
                                ? 'border-[#456824] bg-[#ecf0e9] text-[#1f3a34]'
                                : 'border-[#d9d9d9] bg-white text-[#4a4a4a]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      {gateways.demoModeAvailable && (
                        <p className="text-xs text-[#4a4a4a] bg-[#f5f1f0] p-3 rounded-lg mt-2">
                          <strong>Local Sandbox Mode:</strong> Add <code>STRIPE_SECRET_KEY</code> /{' '}
                          <code>PAYPAL_CLIENT_SECRET</code> in <code>.env</code> to render hosted
                          Stripe Payment Element &amp; PayPal popups. Clicking{' '}
                          <strong>Pay now</strong> below creates a real paid order in PostgreSQL.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="checkout-secure-row">
                  <Lock size={15} />
                  <span>256-bit SSL Encrypted • 30-Day Money-Back Guarantee</span>
                </div>

                <button type="submit" disabled={submitting} className="checkout-pay-btn">
                  {submitting
                    ? 'Creating secure order...'
                    : `Pay now — ${formatPrice(pricing?.totalUsdCents ?? cart.subtotalUsdCents)}`}
                </button>
              </form>
            )}

            <footer className="checkout-policies">
              <Link href="/policies#privacy">Privacy Policy</Link>
              <Link href="/policies#refund">Refund Policy</Link>
              <Link href="/policies#terms">Term of Service</Link>
              <Link href="/policies#shipping">Shipping Policy</Link>
            </footer>
          </div>
        </section>

        {/* Right Column: Order Summary */}
        <aside className="checkout-right" aria-label="Order summary">
          <div className="checkout-right__inner">
            <div className="checkout-summary-head">
              <h2 className="checkout-heading-lg">Order summary</h2>
              <Link href="/" className="checkout-back-link">
                ← Return to store
              </Link>
            </div>

            <div className="checkout-items">
              {(pricing?.items || cart.items).map((item) => (
                <div key={item.variantId} className="checkout-line">
                  <div className="checkout-line__thumb">
                    <ProductImage src={item.image} alt={item.title} />
                  </div>
                  <div className="checkout-line__meta">
                    <div className="checkout-line__title">{item.title}</div>
                    <div className="checkout-line__variant">{item.variantLabel}</div>
                  </div>
                  <div className="checkout-line__qty">x{item.qty}</div>
                  <div className="checkout-line__price">{formatPrice(item.lineTotalUsdCents)}</div>
                </div>
              ))}
            </div>

            {/* Discount Code */}
            <form className="discount-row" onSubmit={handleApplyDiscount}>
              <div className="float-field" style={{ flex: 1 }}>
                <label htmlFor="chk-discount">Discount code</label>
                <input
                  id="chk-discount"
                  type="text"
                  maxLength={24}
                  placeholder=" "
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                />
              </div>
              <button type="submit" className="discount-apply-btn">
                Apply
              </button>
            </form>
            <p
              className="discount-hint"
              style={{ color: discountError ? '#D11D10' : appliedDiscount ? '#456824' : undefined }}
            >
              {discountMsg}
            </p>

            {/* Totals Breakdown */}
            <div className="checkout-totals">
              <div className="checkout-total-row">
                <span>Subtotal ({cart.itemCount} items)</span>
                <span>{formatPrice(pricing?.subtotalUsdCents ?? cart.subtotalUsdCents)}</span>
              </div>

              {pricing && pricing.discountUsdCents > 0 && (
                <div className="checkout-total-row" style={{ color: '#456824' }}>
                  <span>Discount ({pricing.discountCode})</span>
                  <span>-{formatPrice(pricing.discountUsdCents)}</span>
                </div>
              )}

              <div className="checkout-total-row">
                <span>{pricing?.shippingMethodName || 'Shipping'}</span>
                <span>
                  {pricing && pricing.shippingUsdCents === 0
                    ? 'Free'
                    : formatPrice(pricing?.shippingUsdCents ?? 499)}
                </span>
              </div>

              {pricing && pricing.taxUsdCents > 0 && (
                <div className="checkout-total-row">
                  <span>{pricing.taxLabel || 'Estimated Tax'}</span>
                  <span>{formatPrice(pricing.taxUsdCents)}</span>
                </div>
              )}

              <div className="checkout-total-divider" />
              <div className="checkout-total-row checkout-total-row--grand">
                <span>Total ({currency.code})</span>
                <span>{formatPrice(pricing?.totalUsdCents ?? cart.subtotalUsdCents)}</span>
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Order Confirmation Modal */}
      {confirmedOrder && (
        <>
          <div className="backdrop is-open" />
          <div className="order-modal is-open" role="dialog">
            <div className="order-modal__check flex items-center justify-center mx-auto">
              <CheckCircle2 size={32} />
            </div>
            <h2>Thank you for your order!</h2>
            <p className="order-modal__desc">
              Order <strong>#{confirmedOrder.orderNumber}</strong> ({confirmedOrder.totalFormatted})
              has been confirmed and saved. A receipt has been queued for{' '}
              <strong>{confirmedOrder.email}</strong>.
            </p>
            <div className="order-modal__actions">
              <Link
                href={`/order-tracking?order=${confirmedOrder.orderNumber}&email=${encodeURIComponent(confirmedOrder.email)}`}
                className="btn-primary"
                style={{ borderRadius: 8 }}
              >
                Track Order
              </Link>
              <Link href="/account" className="btn-outline">
                Save Account
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
