'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { SiteChrome } from '@/components/SiteChrome';
import { useStore } from '@/components/StoreProvider';
import { formatUsdCents } from '@/lib/currency';
import { LogOut, Package, ShieldCheck } from 'lucide-react';

interface AccountOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  totalUsdCents: number;
  items: Array<{ id: string; titleSnapshot: string; variantLabelSnapshot: string; qty: number }>;
  shipments: Array<{ trackingNumber: string; carrierCode: string; status: string }>;
}

export default function AccountPage() {
  const { user, refreshUser, showToast } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [loading, setLoading] = useState(false);

  const loadOrders = async () => {
    const res = await fetch('/api/v1/account/orders', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
  };

  useEffect(() => {
    if (user) {
      loadOrders();
    }
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(mode === 'register' ? { name } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Authentication failed');
        return;
      }
      await refreshUser();
      showToast(mode === 'login' ? 'Signed in successfully!' : 'Account created & past guest orders linked!');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/v1/auth/me', { method: 'POST' });
    await refreshUser();
    setOrders([]);
    showToast('Signed out');
  };

  return (
    <SiteChrome>
      <div className="max-w-4xl mx-auto px-6 py-12">
        {!user ? (
          <div className="max-w-md mx-auto bg-white border border-[#e5e7eb] rounded-2xl p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-[#1f3a34] mb-1">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h1>
            <p className="text-sm text-[#4a4a4a] mb-6">
              {mode === 'login'
                ? 'View your order history & live tracking updates.'
                : 'Register with your checkout email to automatically claim all past guest orders.'}
            </p>

            <form onSubmit={handleAuth} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-[#1f3a34] mb-1">Full Name</label>
                  <input
                    type="text"
                    className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-lg text-sm"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Olivia Wilson"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#1f3a34] mb-1">Email</label>
                <input
                  type="email"
                  required
                  className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-lg text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="olivia@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1f3a34] mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-lg text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#eee] text-center text-sm">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="text-[#456824] font-semibold underline"
                >
                  New customer? Create an account
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-[#456824] font-semibold underline"
                >
                  Already have an account? Sign in
                </button>
              )}
            </div>

            <div className="mt-4 p-3 rounded-lg bg-[#f5f1f0] text-xs text-[#4a4a4a] space-y-1">
              <div>
                <strong>Demo Customer:</strong> olivia@example.com / Customer@2026!
              </div>
              <div>
                <strong>Demo Admin:</strong> admin@eselic.com / Admin@2026!ChangeMe
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#e5e7eb]">
              <div>
                <h1 className="text-2xl font-bold text-[#1f3a34]">
                  Welcome back, {user.name || user.email}
                </h1>
                <p className="text-sm text-[#4a4a4a]">{user.email}</p>
              </div>
              <div className="flex items-center gap-3">
                {user.role !== 'CUSTOMER' && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#456824] text-white text-sm font-semibold"
                  >
                    <ShieldCheck size={16} /> Admin Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#d9d9d9] text-sm font-semibold text-[#1d1d1d]"
                >
                  <LogOut size={15} /> Sign Out
                </button>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-[#e5e7eb]">
              <h2 className="text-lg font-bold text-[#1f3a34] mb-4 flex items-center gap-2">
                <Package size={20} className="text-[#456824]" /> Your Orders ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#828282]">
                  You have not placed any orders yet.{' '}
                  <Link href="/catalog" className="text-[#456824] underline font-semibold">
                    Explore catalog
                  </Link>
                </p>
              ) : (
                <div className="space-y-4">
                  {orders.map((o) => (
                    <div key={o.id} className="p-4 rounded-xl border border-[#e5e7eb] space-y-2">
                      <div className="flex flex-wrap justify-between gap-2 text-sm">
                        <span className="font-bold text-[#1f3a34]">#{o.orderNumber}</span>
                        <span className="text-[#828282]">
                          {new Date(o.createdAt).toLocaleDateString()}
                        </span>
                        <span className="font-semibold text-[#456824]">
                          {formatUsdCents(o.totalUsdCents)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ecf0e9] text-[#456824]">
                          {o.financialStatus} / {o.fulfillmentStatus}
                        </span>
                      </div>
                      <ul className="text-xs text-[#4a4a4a] space-y-1">
                        {o.items.map((i) => (
                          <li key={i.id}>
                            • {i.titleSnapshot} ({i.variantLabelSnapshot}) × {i.qty}
                          </li>
                        ))}
                      </ul>
                      {o.shipments[0] && (
                        <div className="text-xs text-[#1f3a34] pt-1">
                          Tracking: <strong>{o.shipments[0].carrierCode}</strong>{' '}
                          {o.shipments[0].trackingNumber} ({o.shipments[0].status})
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </SiteChrome>
  );
}
