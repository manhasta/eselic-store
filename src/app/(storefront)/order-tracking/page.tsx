'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ProductImage } from '@/components/ProductImage';
import { PackageCheck, Truck, MapPin } from 'lucide-react';

interface TrackingResult {
  orderNumber: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  destination: string;
  items: Array<{ title: string; variant: string; qty: number; image: string | null }>;
  shipments: Array<{
    carrierCode: string;
    trackingNumber: string;
    trackingUrl: string | null;
    status: string;
    estimatedDeliveryAt: string | null;
    events: Array<{ id: string; status: string; location: string | null; description: string; occurredAt: string }>;
  }>;
}

function OrderTrackingInner() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get('email') || '');
  const [orderNumber, setOrderNumber] = useState(params.get('order') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackingResult | null>(null);

  const performLookup = async (eStr: string, oStr: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/tracking/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: eStr, orderNumber: oStr || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error || 'Order not found');
      } else {
        setResult(data.order);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const qEmail = params.get('email');
    const qOrder = params.get('order');
    if (qEmail) {
      performLookup(qEmail, qOrder || '');
    }
  }, [params]);

  return (
    <section className="form-page">
      <h1 className="page-title">Order Tracking</h1>
      <form
        className="form-card"
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(email, orderNumber);
        }}
      >
        <p className="text-xs text-[#4a4a4a] mb-4 bg-[#f5f1f0] p-3 rounded-lg">
          Demo lookup: email <strong>olivia@example.com</strong> &amp; order{' '}
          <strong>ESL-202688</strong>
        </p>

        <div className="form-group">
          <label className="form-label" htmlFor="track-email">
            Email
          </label>
          <input
            id="track-email"
            type="email"
            className="form-control"
            placeholder="Note your placed-order email.."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="track-order">
            Order ID (Optional)
          </label>
          <input
            id="track-order"
            type="text"
            className="form-control"
            placeholder="e.g. ESL-202688"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
          />
        </div>

        <button type="submit" disabled={loading} className="btn-dark-submit">
          {loading ? 'SEARCHING...' : 'TRACK NOW'}
        </button>

        {error && <p className="mt-4 text-sm text-red-600 font-medium">{error}</p>}

        {result && (
          <div className="mt-6 p-5 rounded-xl bg-[#f4f7f1] border border-[#c7d2bd] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dae1d3] pb-3">
              <div>
                <div className="text-sm font-bold text-[#1f3a34]">Order #{result.orderNumber}</div>
                <div className="text-xs text-[#4a4a4a] flex items-center gap-1 mt-0.5">
                  <MapPin size={13} /> Destination: {result.destination || 'International'}
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#456824] text-white">
                {result.fulfillmentStatus.replace('_', ' ')}
              </span>
            </div>

            <div className="space-y-2">
              {result.items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-[#e6e6e6]">
                  <ProductImage src={item.image || ''} alt={item.title} className="w-12 h-12 rounded object-cover" />
                  <div className="text-xs flex-1">
                    <div className="font-semibold text-[#1d1d1d]">{item.title}</div>
                    <div className="text-[#828282]">
                      {item.variant} × {item.qty}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {result.shipments.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-[#1f3a34]">
                <PackageCheck size={18} className="text-[#456824]" />
                <span>Order confirmed and being prepared at our fulfillment hub (1-3 business days).</span>
              </div>
            ) : (
              result.shipments.map((s) => (
                <div key={s.trackingNumber} className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-xs bg-white p-3 rounded-lg border border-[#e6e6e6]">
                    <span className="flex items-center gap-1.5 font-semibold text-[#1f3a34]">
                      <Truck size={15} className="text-[#456824]" />
                      {s.carrierCode}: {s.trackingNumber}
                    </span>
                    {s.trackingUrl && (
                      <a
                        href={s.trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#456824] underline font-semibold"
                      >
                        17TRACK Live ↗
                      </a>
                    )}
                  </div>
                  <ol className="border-l-2 border-[#456824] pl-4 space-y-3">
                    {s.events.map((ev) => (
                      <li key={ev.id} className="text-xs">
                        <div className="font-bold text-[#1f3a34]">{ev.status.replace('_', ' ')}</div>
                        <div className="text-[#4a4a4a]">{ev.description}</div>
                        <div className="text-[#828282] mt-0.5">
                          {ev.location ? `${ev.location} • ` : ''}
                          {new Date(ev.occurredAt).toLocaleString()}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ))
            )}
          </div>
        )}
      </form>
    </section>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center">Loading order tracker...</div>}>
      <OrderTrackingInner />
    </Suspense>
  );
}
