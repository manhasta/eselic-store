'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/components/StoreProvider';
import { ProductImage } from '@/components/ProductImage';
import { formatUsdCents } from '@/lib/currency';
import { ProductEditor } from '@/components/admin/ProductEditor';
import { OverviewDashboard } from '@/components/admin/OverviewDashboard';
import {
  AdminDiscountDTO,
  AdminOrderDTO,
  AdminOverviewDTO,
  AdminProductFullDTO,
  AdminTicketDTO,
  CategoryDTO,
} from '@/components/admin/types';
import {
  BarChart3,
  Box,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';

type NavKey = 'overview' | 'products' | 'orders' | 'discounts' | 'tickets' | 'cms';

interface CmsState {
  announcementText: string;
  youtubeId: string;
  policies: Array<{ slug: string; title: string; content: string; version: number }>;
}

export default function AdminDashboardPage() {
  const { user, refreshUser, showToast } = useStore();
  const [nav, setNav] = useState<NavKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overviewRange, setOverviewRange] = useState<'7d' | '14d' | '30d' | 'all'>('14d');
  const [loadingRange, setLoadingRange] = useState(false);

  // Auth Gate
  const [email, setEmail] = useState('admin@eselic.com');
  const [password, setPassword] = useState('Admin@2026!ChangeMe');
  const [authLoading, setAuthLoading] = useState(false);

  // Data stores
  const [overview, setOverview] = useState<AdminOverviewDTO | null>(null);
  const [products, setProducts] = useState<AdminProductFullDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [orders, setOrders] = useState<AdminOrderDTO[]>([]);
  const [discounts, setDiscounts] = useState<AdminDiscountDTO[]>([]);
  const [tickets, setTickets] = useState<AdminTicketDTO[]>([]);
  const [cms, setCms] = useState<CmsState>({
    announcementText: '',
    youtubeId: '',
    policies: [],
  });

  // Product Manager state
  const [editorMode, setEditorMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingProduct, setEditingProduct] = useState<AdminProductFullDTO | null>(null);
  const [prodSearch, setProdSearch] = useState('');
  const [prodStatusFilter, setProdStatusFilter] = useState<string>('ALL');
  const [prodCatFilter, setProdCatFilter] = useState<string>('ALL');
  const [expandedProdId, setExpandedProdId] = useState<string | null>(null);

  // Orders Manager state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [trackingInputs, setTrackingInputs] = useState<Record<string, { carrier: string; num: string }>>({});
  const [refundInputs, setRefundInputs] = useState<Record<string, { usd: string; restock: boolean }>>({});

  // Discounts state
  const [newDiscount, setNewDiscount] = useState({
    code: '',
    type: 'PERCENT' as 'PERCENT' | 'FIXED_USD' | 'FREE_SHIPPING',
    value: 15,
    minSubtotalUsd: '0',
    description: '',
  });

  // Tickets state
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});

  // CMS Policy editing
  const [activePolicySlug, setActivePolicySlug] = useState('refund');

  const isAdmin = Boolean(user && user.role !== 'CUSTOMER');

  const loadCategories = useCallback(async () => {
    const res = await fetch('/api/admin/categories', { cache: 'no-store' });
    if (res.ok) setCategories((await res.json()).categories || []);
  }, []);

  const loadOverview = useCallback(
    async (rangeVal: '7d' | '14d' | '30d' | 'all') => {
      if (!isAdmin) return;
      setLoadingRange(true);
      try {
        const res = await fetch(`/api/admin/overview?range=${rangeVal}`, { cache: 'no-store' });
        if (res.ok) setOverview(await res.json());
      } finally {
        setLoadingRange(false);
      }
    },
    [isAdmin]
  );

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    const [ovRes, prRes, catRes, ordRes, dcRes, tkRes, cmsRes] = await Promise.all([
      fetch(`/api/admin/overview?range=${overviewRange}`, { cache: 'no-store' }),
      fetch('/api/admin/products', { cache: 'no-store' }),
      fetch('/api/admin/categories', { cache: 'no-store' }),
      fetch('/api/admin/orders', { cache: 'no-store' }),
      fetch('/api/admin/discounts', { cache: 'no-store' }),
      fetch('/api/admin/tickets', { cache: 'no-store' }),
      fetch('/api/admin/cms', { cache: 'no-store' }),
    ]);

    if (ovRes.ok) setOverview(await ovRes.json());
    if (prRes.ok) setProducts((await prRes.json()).products || []);
    if (catRes.ok) setCategories((await catRes.json()).categories || []);
    if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
    if (dcRes.ok) setDiscounts((await dcRes.json()).discounts || []);
    if (tkRes.ok) setTickets((await tkRes.json()).tickets || []);
    if (cmsRes.ok) {
      const cmsData = await cmsRes.json();
      const sections = (cmsData.sections || []) as Array<{ key: string; content: Record<string, unknown> }>;
      const ann = sections.find((s) => s.key === 'announcement_bar')?.content;
      const vid = sections.find((s) => s.key === 'homepage_video')?.content;
      setCms({
        announcementText: String(ann?.text || ''),
        youtubeId: String(vid?.youtubeId || ''),
        policies: cmsData.policies || [],
      });
    }
  }, [isAdmin, overviewRange]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (prodStatusFilter !== 'ALL' && p.status !== prodStatusFilter) return false;
      if (prodCatFilter !== 'ALL' && (p.categoryId || '') !== prodCatFilter) return false;
      if (prodSearch.trim()) {
        const q = prodSearch.trim().toLowerCase();
        const hitTitle = p.title.toLowerCase().includes(q);
        const hitSlug = p.slug.toLowerCase().includes(q);
        const hitSku = p.variants.some((v) => v.sku.toLowerCase().includes(q));
        if (!hitTitle && !hitSlug && !hitSku) return false;
      }
      return true;
    });
  }, [products, prodSearch, prodStatusFilter, prodCatFilter]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.fulfillmentStatus !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.trim().toLowerCase();
        if (
          !o.orderNumber.toLowerCase().includes(q) &&
          !o.guestEmail.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Đăng nhập thất bại');
      } else {
        await refreshUser();
        showToast('Đăng nhập Admin thành công!');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/v1/auth/me', { method: 'POST' });
    await refreshUser();
    showToast('Đã đăng xuất');
  };

  const handleDuplicateProduct = async (prod: AdminProductFullDTO) => {
    const res = await fetch(`/api/admin/products/${prod.id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      showToast(`Đã nhân bản "${prod.title}" (Draft)`);
      await loadAll();
    } else {
      showToast('Không thể nhân bản sản phẩm');
    }
  };

  const handleDeleteProduct = async (prod: AdminProductFullDTO) => {
    if (!window.confirm(`Xóa sản phẩm "${prod.title}" và toàn bộ biến thể của nó?`)) return;
    const res = await fetch(`/api/admin/products/${prod.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Đã xóa sản phẩm');
      await loadAll();
    }
  };

  const handleAddShipment = async (orderId: string) => {
    const entry = trackingInputs[orderId] || { carrier: 'USPS', num: '' };
    if (!entry.num.trim()) return showToast('Vui lòng nhập mã vận đơn');
    const res = await fetch('/api/admin/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        carrierCode: entry.carrier || 'USPS',
        trackingNumber: entry.num.trim(),
      }),
    });
    if (res.ok) {
      showToast('Đã gắn mã vận đơn & chuyển trạng thái SHIPPED');
      setTrackingInputs((prev) => ({ ...prev, [orderId]: { carrier: 'USPS', num: '' } }));
      loadAll();
    }
  };

  const handleRefund = async (order: AdminOrderDTO) => {
    const conf = refundInputs[order.id] || {
      usd: (order.totalUsdCents / 100).toFixed(2),
      restock: true,
    };
    const amountUsdCents = Math.round(parseFloat(conf.usd) * 100);
    if (!amountUsdCents || amountUsdCents <= 0) {
      return showToast('Số tiền hoàn không hợp lệ');
    }
    const res = await fetch(`/api/admin/orders/${order.id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountUsdCents,
        reason: 'Admin refund',
        restockItems: conf.restock,
      }),
    });
    if (res.ok) {
      showToast(`Đã hoàn $${(amountUsdCents / 100).toFixed(2)} cho đơn #${order.orderNumber}`);
      loadAll();
    } else {
      const d = await res.json();
      showToast(d.error || 'Hoàn tiền thất bại');
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: newDiscount.code,
        type: newDiscount.type,
        value: newDiscount.value,
        minSubtotalCents: Math.round((parseFloat(newDiscount.minSubtotalUsd) || 0) * 100),
        description: newDiscount.description,
      }),
    });
    if (res.ok) {
      showToast(`Đã tạo mã ${newDiscount.code.toUpperCase()}`);
      setNewDiscount({ code: '', type: 'PERCENT', value: 15, minSubtotalUsd: '0', description: '' });
      loadAll();
    } else {
      const d = await res.json();
      showToast(d.error || 'Lỗi tạo mã giảm giá');
    }
  };

  const handleToggleDiscount = async (d: AdminDiscountDTO) => {
    const res = await fetch(`/api/admin/discounts/${d.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !d.isActive }),
    });
    if (res.ok) {
      showToast(`${d.code}: ${!d.isActive ? 'Đã bật' : 'Đã tạm dừng'}`);
      loadAll();
    }
  };

  const handleDeleteDiscount = async (d: AdminDiscountDTO) => {
    if (!window.confirm(`Xóa mã giảm giá ${d.code}?`)) return;
    const res = await fetch(`/api/admin/discounts/${d.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(`Đã xóa mã ${d.code}`);
      loadAll();
    }
  };

  const handleReplyTicket = async (ticketId: string, status: 'IN_PROGRESS' | 'RESOLVED') => {
    const reply = replyInputs[ticketId]?.trim();
    if (!reply) return showToast('Vui lòng nhập nội dung phản hồi');
    const res = await fetch('/api/admin/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId, reply, status }),
    });
    if (res.ok) {
      showToast(`Đã gửi phản hồi (${status})`);
      setReplyInputs((prev) => ({ ...prev, [ticketId]: '' }));
      loadAll();
    }
  };

  const handleSaveCmsGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/cms', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        announcementText: cms.announcementText,
        youtubeId: cms.youtubeId,
      }),
    });
    if (res.ok) showToast('Đã lưu cài đặt trang chủ!');
  };

  const handleSavePolicy = async (policy: { slug: string; title: string; content: string }) => {
    const res = await fetch('/api/admin/cms', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ policy }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật ${policy.title}`);
      loadAll();
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#f4f6f3] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#e5e7eb] p-8 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="px-2.5 py-1 rounded-full bg-[#ecf0e9] text-[#456824] text-xs font-bold">
              ESELIC ADMIN STUDIO
            </span>
            <Link href="/" className="text-xs font-semibold text-[#456824] hover:underline">
              Về Storefront →
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-[#1f3a34] mb-1">Đăng nhập quản trị</h1>
          <p className="text-xs text-[#828282] mb-6">
            Quản lý sản phẩm, biến thể, tồn kho, đơn hàng &amp; vận đơn.
          </p>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1f3a34] mb-1">Email Admin</label>
              <input
                type="email"
                required
                className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1f3a34] mb-1">Mật khẩu</label>
              <input
                type="password"
                required
                className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" disabled={authLoading} className="btn-primary w-full">
              {authLoading ? 'Đang đăng nhập...' : 'Vào trang Quản trị'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: Array<{ key: NavKey; label: string; icon: React.ComponentType<{ size?: number }>; badge?: number }> = [
    { key: 'overview', label: 'Tổng quan', icon: BarChart3 },
    { key: 'products', label: 'Sản phẩm & Biến thể', icon: Box, badge: products.length },
    { key: 'orders', label: 'Đơn hàng & Vận đơn', icon: Package, badge: orders.length },
    { key: 'discounts', label: 'Mã giảm giá', icon: Tag, badge: discounts.length },
    {
      key: 'tickets',
      label: 'Hỗ trợ CSKH',
      icon: MessageSquare,
      badge: tickets.filter((t) => t.status === 'OPEN').length || undefined,
    },
    { key: 'cms', label: 'CMS & Chính sách', icon: FileText },
  ];

  const activePolicy = cms.policies.find((p) => p.slug === activePolicySlug);

  return (
    <div className="min-h-screen bg-[#f4f6f3] text-[#1d1d1d] flex">
      {/* Desktop & Mobile Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#1f3a34] text-white flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div>
            <div className="font-extrabold text-base tracking-tight">EseLic Admin</div>
            <div className="text-[11px] text-[#dffcea]/80">DTC Commerce Studio</div>
          </div>
          <button
            type="button"
            className="lg:hidden p-1 text-white/80"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map(({ key, label, icon: Icon, badge }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setNav(key);
                if (key === 'products') setEditorMode('list');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                nav === key
                  ? 'bg-[#456824] text-white font-semibold shadow-sm'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon size={17} />
                {label}
              </span>
              {badge !== undefined && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/15">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="text-xs text-white/75 truncate">{user?.email}</div>
          <div className="flex gap-2">
            <Link
              href="/"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              Storefront <ExternalLink size={12} />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-lg bg-white/10 hover:bg-red-500/80 text-white"
              title="Đăng xuất"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#e5e7eb] px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#e5e7eb]"
            >
              <Menu size={18} />
            </button>
            <h1 className="text-lg font-bold text-[#1f3a34]">
              {navItems.find((i) => i.key === nav)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#d9d9d9] text-xs font-semibold hover:bg-[#f6f7f5]"
            >
              <RefreshCcw size={14} /> Làm mới
            </button>
            <button
              type="button"
              onClick={() => {
                setNav('products');
                setEditingProduct(null);
                setEditorMode('create');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#456824] hover:bg-[#3a591e] text-white text-xs font-semibold shadow-sm"
            >
              <Plus size={15} /> Thêm sản phẩm mới
            </button>
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* ================= OVERVIEW ================= */}
          {nav === 'overview' && overview && (
            <OverviewDashboard
              overview={overview}
              range={overviewRange}
              loadingRange={loadingRange}
              onRangeChange={(r) => {
                setOverviewRange(r);
                loadOverview(r);
              }}
              products={products}
              onNavigate={(target) => {
                setNav(target);
                if (target === 'products') setEditorMode('list');
              }}
              onQuickCreateProduct={() => {
                setNav('products');
                setEditingProduct(null);
                setEditorMode('create');
              }}
              onEditProduct={(prod) => {
                setNav('products');
                setEditingProduct(prod);
                setEditorMode('edit');
              }}
            />
          )}

          {/* ================= PRODUCTS & VARIANTS ================= */}
          {nav === 'products' &&
            (editorMode === 'create' || editorMode === 'edit' ? (
              <ProductEditor
                initialProduct={editorMode === 'edit' ? editingProduct : null}
                categories={categories}
                onCategoriesRefresh={loadCategories}
                onCancel={() => {
                  setEditorMode('list');
                  setEditingProduct(null);
                }}
                onSaved={async () => {
                  await loadAll();
                  setEditorMode('list');
                  setEditingProduct(null);
                }}
                showToast={showToast}
              />
            ) : (
              <div className="space-y-4">
                {/* Filter & Search Bar */}
                <div className="bg-white rounded-2xl border border-[#e5e7eb] p-4 flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#828282]"
                    />
                    <input
                      value={prodSearch}
                      onChange={(e) => setProdSearch(e.target.value)}
                      placeholder="Tìm theo tên sản phẩm, slug hoặc mã SKU biến thể..."
                      className="w-full pl-9 pr-3 py-2 border border-[#d9d9d9] rounded-xl text-sm"
                    />
                  </div>
                  <select
                    value={prodStatusFilter}
                    onChange={(e) => setProdStatusFilter(e.target.value)}
                    className="px-3 py-2 border border-[#d9d9d9] rounded-xl text-sm"
                  >
                    <option value="ALL">Mọi trạng thái</option>
                    <option value="ACTIVE">Đang bán (ACTIVE)</option>
                    <option value="DRAFT">Bản nháp (DRAFT)</option>
                    <option value="ARCHIVED">Lưu trữ (ARCHIVED)</option>
                  </select>
                  <select
                    value={prodCatFilter}
                    onChange={(e) => setProdCatFilter(e.target.value)}
                    className="px-3 py-2 border border-[#d9d9d9] rounded-xl text-sm"
                  >
                    <option value="ALL">Mọi danh mục</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Product List Table */}
                <div className="bg-white rounded-2xl border border-[#e5e7eb] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#f9faf8] border-b border-[#e5e7eb] text-xs text-[#4a4a4a]">
                        <tr>
                          <th className="py-3.5 px-4">Sản phẩm</th>
                          <th className="py-3.5 px-3">Trạng thái</th>
                          <th className="py-3.5 px-3">Biến thể / Gói</th>
                          <th className="py-3.5 px-3">Khoảng giá</th>
                          <th className="py-3.5 px-3">Tồn kho</th>
                          <th className="py-3.5 px-4 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f0f0f0]">
                        {filteredProducts.map((p) => {
                          const prices = p.variants.map((v) => v.priceUsdCents);
                          const minP = prices.length ? Math.min(...prices) : 0;
                          const maxP = prices.length ? Math.max(...prices) : 0;
                          const totalStock = p.variants.reduce((s, v) => s + v.stockQty, 0);
                          const isExpanded = expandedProdId === p.id;

                          return (
                            <React.Fragment key={p.id}>
                              <tr className="hover:bg-[#fafbf9]">
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#e5e7eb] bg-white shrink-0">
                                      <ProductImage
                                        src={p.media[0]?.url || ''}
                                        alt={p.title}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold text-[#1f3a34] line-clamp-1">
                                        {p.title}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#828282] mt-0.5">
                                        <span>/{p.slug}</span>
                                        {p.category && (
                                          <span className="px-1.5 py-0.5 rounded bg-[#f3f5f7] text-[#4a4a4a]">
                                            {p.category.name}
                                          </span>
                                        )}
                                        {p.isBestSeller && (
                                          <span className="px-1.5 py-0.5 rounded bg-[#ecf0e9] text-[#456824] font-bold inline-flex items-center gap-0.5">
                                            <Sparkles size={10} /> Best Seller
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-3">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                      p.status === 'ACTIVE'
                                        ? 'bg-[#ecf0e9] text-[#456824]'
                                        : p.status === 'DRAFT'
                                          ? 'bg-amber-50 text-amber-700'
                                          : 'bg-gray-100 text-gray-600'
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                                <td className="py-3.5 px-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedProdId(isExpanded ? null : p.id)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f4f6f3] hover:bg-[#e7ece4] text-xs font-semibold text-[#1f3a34]"
                                  >
                                    {p.variants.length} biến thể
                                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                  </button>
                                </td>
                                <td className="py-3.5 px-3 font-semibold text-[#1f3a34] text-xs whitespace-nowrap">
                                  {formatUsdCents(minP)}
                                  {maxP > minP ? ` – ${formatUsdCents(maxP)}` : ''}
                                </td>
                                <td className="py-3.5 px-3 text-xs text-[#4a4a4a]">
                                  {totalStock} units
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingProduct(p);
                                        setEditorMode('edit');
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1f3a34] text-white text-xs font-semibold hover:bg-[#2d5149]"
                                    >
                                      <Pencil size={12} /> Sửa
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDuplicateProduct(p)}
                                      className="p-1.5 rounded-lg border border-[#e5e7eb] hover:bg-[#f5f5f5] text-[#4a4a4a]"
                                      title="Nhân bản"
                                    >
                                      <Copy size={13} />
                                    </button>
                                    <Link
                                      href={`/products/${p.slug}`}
                                      target="_blank"
                                      className="p-1.5 rounded-lg border border-[#e5e7eb] hover:bg-[#f5f5f5] text-[#456824]"
                                      title="Xem trên Storefront"
                                    >
                                      <ExternalLink size={13} />
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteProduct(p)}
                                      className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600"
                                      title="Xóa sản phẩm"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>

                              {/* Expanded Variants Breakdown */}
                              {isExpanded && (
                                <tr className="bg-[#f8faf7]">
                                  <td colSpan={6} className="px-6 py-4">
                                    <div className="text-xs font-bold text-[#1f3a34] mb-2">
                                      Chi tiết biến thể &amp; lợi nhuận ({p.variants.length}):
                                    </div>
                                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                      {p.variants.map((v) => {
                                        const profit = v.priceUsdCents - v.costUsdCents;
                                        const margin =
                                          v.priceUsdCents > 0
                                            ? Math.round((profit / v.priceUsdCents) * 100)
                                            : 0;
                                        return (
                                          <div
                                            key={v.id || v.sku}
                                            className="p-3 rounded-xl bg-white border border-[#e5e7eb] text-xs space-y-1"
                                          >
                                            <div className="flex justify-between font-bold text-[#1f3a34]">
                                              <span>{v.label}</span>
                                              <span className="font-mono text-[11px] text-[#828282]">
                                                {v.sku}
                                              </span>
                                            </div>
                                            <div className="flex justify-between text-[#4a4a4a]">
                                              <span>
                                                Bán: <strong>{formatUsdCents(v.priceUsdCents)}</strong> (Vốn:{' '}
                                                {formatUsdCents(v.costUsdCents)})
                                              </span>
                                              <span className="text-[#456824] font-bold">
                                                +{margin}%
                                              </span>
                                            </div>
                                            <div className="flex justify-between text-[11px] text-[#828282]">
                                              <span>
                                                Gói: {v.unitsPerBundle} SP • Kho: {v.stockQty}
                                              </span>
                                              <span>
                                                {v.inventoryPolicy === 'DENY' ? 'Strict' : 'Dropship'}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))}

          {/* ================= ORDERS & FULFILLMENT ================= */}
          {nav === 'orders' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#828282]"
                    />
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Tìm mã đơn hoặc email..."
                      className="w-full pl-9 pr-3 py-2 border border-[#d9d9d9] rounded-xl text-xs"
                    />
                  </div>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3 py-2 border border-[#d9d9d9] rounded-xl text-xs"
                  >
                    <option value="ALL">Mọi trạng thái giao</option>
                    <option value="UNFULFILLED">UNFULFILLED</option>
                    <option value="PROCESSING">PROCESSING</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="DELIVERED">DELIVERED</option>
                  </select>
                </div>
                <a
                  href="/api/admin/orders/export"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#456824] text-white text-xs font-semibold"
                >
                  <Download size={14} /> Xuất CSV Fulfillment (Dropship / 3PL)
                </a>
              </div>

              <div className="space-y-3">
                {filteredOrders.map((o) => {
                  const expanded = expandedOrderId === o.id;
                  const trk = trackingInputs[o.id] || { carrier: 'USPS', num: '' };
                  const ref = refundInputs[o.id] || {
                    usd: (o.totalUsdCents / 100).toFixed(2),
                    restock: true,
                  };
                  const addr = o.shippingAddress || {};

                  return (
                    <div key={o.id} className="bg-white rounded-2xl border border-[#e5e7eb] p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setExpandedOrderId(expanded ? null : o.id)}
                            className="font-bold text-sm text-[#1f3a34] hover:underline flex items-center gap-1"
                          >
                            #{o.orderNumber}
                            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          <span className="text-xs text-[#828282]">{o.guestEmail}</span>
                          <span className="text-xs text-[#828282]">
                            • {new Date(o.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#456824]">
                            {formatUsdCents(o.totalUsdCents)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ecf0e9] text-[#456824]">
                            {o.financialStatus}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#f3f5f7] text-[#1f3a34]">
                            {o.fulfillmentStatus}
                          </span>
                        </div>
                      </div>

                      {expanded && (
                        <div className="pt-3 border-t border-[#f0f0f0] grid md:grid-cols-2 gap-4 text-xs">
                          <div className="space-y-2">
                            <div className="font-bold text-[#1f3a34]">Sản phẩm đã đặt</div>
                            {o.items.map((item) => (
                              <div key={item.id} className="p-2.5 rounded-lg bg-[#f9faf9] border border-[#eee]">
                                <div className="font-semibold">
                                  [{item.skuSnapshot}] {item.titleSnapshot}
                                </div>
                                <div className="text-[#4a4a4a]">
                                  {item.variantLabelSnapshot} × {item.qty} —{' '}
                                  {formatUsdCents(item.unitPriceUsdCents * item.qty)}
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="space-y-2">
                            <div className="font-bold text-[#1f3a34]">Địa chỉ giao hàng</div>
                            <div className="p-3 rounded-lg bg-[#f9faf9] border border-[#eee] space-y-0.5 text-[#4a4a4a]">
                              <div>
                                {addr.firstName} {addr.lastName}
                              </div>
                              <div>{addr.address1}</div>
                              <div>
                                {addr.city}, {addr.state} {addr.zip}, {addr.country}
                              </div>
                              {o.phone && <div>Tel: {o.phone}</div>}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f0f0f0]">
                        {o.shipments.length > 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#456824]">
                            <Truck size={14} /> {o.shipments[0].carrierCode}:{' '}
                            {o.shipments[0].trackingNumber}
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              value={trk.carrier}
                              onChange={(e) =>
                                setTrackingInputs((p) => ({
                                  ...p,
                                  [o.id]: { ...trk, carrier: e.target.value },
                                }))
                              }
                              className="px-2.5 py-1.5 border border-[#babcc4] rounded-lg text-xs"
                            >
                              <option value="USPS">USPS</option>
                              <option value="UPS">UPS</option>
                              <option value="DHL">DHL</option>
                              <option value="YUNEXPRESS">YunExpress</option>
                              <option value="YANWEN">Yanwen</option>
                            </select>
                            <input
                              placeholder="Mã vận đơn 17TRACK..."
                              className="px-3 py-1.5 border border-[#babcc4] rounded-lg text-xs w-52"
                              value={trk.num}
                              onChange={(e) =>
                                setTrackingInputs((p) => ({
                                  ...p,
                                  [o.id]: { ...trk, num: e.target.value },
                                }))
                              }
                            />
                            <button
                              type="button"
                              onClick={() => handleAddShipment(o.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#1f3a34] text-white text-xs font-semibold"
                            >
                              Gắn Tracking
                            </button>
                          </div>
                        )}

                        {['PAID', 'PARTIALLY_REFUNDED'].includes(o.financialStatus) && (
                          <div className="ml-auto flex flex-wrap items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              className="w-24 px-2.5 py-1.5 border border-red-200 rounded-lg text-xs"
                              value={ref.usd}
                              onChange={(e) =>
                                setRefundInputs((p) => ({
                                  ...p,
                                  [o.id]: { ...ref, usd: e.target.value },
                                }))
                              }
                            />
                            <label className="text-[11px] flex items-center gap-1 text-[#4a4a4a]">
                              <input
                                type="checkbox"
                                checked={ref.restock}
                                onChange={(e) =>
                                  setRefundInputs((p) => ({
                                    ...p,
                                    [o.id]: { ...ref, restock: e.target.checked },
                                  }))
                                }
                              />
                              Hoàn kho
                            </label>
                            <button
                              type="button"
                              onClick={() => handleRefund(o)}
                              className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-semibold hover:bg-red-50"
                            >
                              Hoàn tiền
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= DISCOUNTS ================= */}
          {nav === 'discounts' && (
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-3">
                <h2 className="text-base font-bold text-[#1f3a34]">Danh sách mã giảm giá</h2>
                {discounts.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 rounded-xl border border-[#e5e7eb] flex flex-wrap justify-between items-center gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#1f3a34] font-mono">{d.code}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.isActive
                              ? 'bg-[#ecf0e9] text-[#456824]'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {d.isActive ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      </div>
                      <div className="text-xs text-[#4a4a4a] mt-0.5">
                        {d.description || d.type} • Đã dùng {d.usageCount} lần
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#456824] mr-2">
                        {d.type === 'PERCENT'
                          ? `${d.value}% OFF`
                          : d.type === 'FREE_SHIPPING'
                            ? 'FREE SHIP'
                            : formatUsdCents(d.value)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleDiscount(d)}
                        className="px-3 py-1.5 rounded-lg border border-[#d9d9d9] text-xs font-semibold"
                      >
                        {d.isActive ? 'Tạm dừng' : 'Bật lại'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDiscount(d)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleCreateDiscount}
                className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-3 h-fit"
              >
                <h3 className="font-bold text-[#1f3a34]">Tạo mã khuyến mãi</h3>
                <input
                  required
                  placeholder="MÃ (VD: FLASH20)"
                  className="w-full px-3 py-2 border border-[#babcc4] rounded-xl text-sm uppercase font-mono"
                  value={newDiscount.code}
                  onChange={(e) => setNewDiscount({ ...newDiscount, code: e.target.value })}
                />
                <select
                  className="w-full px-3 py-2 border border-[#babcc4] rounded-xl text-sm"
                  value={newDiscount.type}
                  onChange={(e) =>
                    setNewDiscount({
                      ...newDiscount,
                      type: e.target.value as 'PERCENT' | 'FIXED_USD' | 'FREE_SHIPPING',
                    })
                  }
                >
                  <option value="PERCENT">Giảm theo phần trăm (%)</option>
                  <option value="FIXED_USD">Giảm tiền cố định (Cents)</option>
                  <option value="FREE_SHIPPING">Miễn phí vận chuyển</option>
                </select>
                <input
                  type="number"
                  placeholder="Giá trị (% hoặc cents)"
                  className="w-full px-3 py-2 border border-[#babcc4] rounded-xl text-sm"
                  value={newDiscount.value}
                  onChange={(e) =>
                    setNewDiscount({ ...newDiscount, value: Number(e.target.value) })
                  }
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Đơn tối thiểu (USD)"
                  className="w-full px-3 py-2 border border-[#babcc4] rounded-xl text-sm"
                  value={newDiscount.minSubtotalUsd}
                  onChange={(e) =>
                    setNewDiscount({ ...newDiscount, minSubtotalUsd: e.target.value })
                  }
                />
                <input
                  placeholder="Mô tả hiển thị khi áp mã"
                  className="w-full px-3 py-2 border border-[#babcc4] rounded-xl text-sm"
                  value={newDiscount.description}
                  onChange={(e) => setNewDiscount({ ...newDiscount, description: e.target.value })}
                />
                <button type="submit" className="btn-primary w-full text-sm">
                  Lưu mã giảm giá
                </button>
              </form>
            </div>
          )}

          {/* ================= TICKETS ================= */}
          {nav === 'tickets' && (
            <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1f3a34]">Hộp thư Hỗ trợ Khách hàng</h2>
              {tickets.length === 0 ? (
                <p className="text-sm text-[#828282]">Chưa có yêu cầu hỗ trợ nào.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="p-4 rounded-xl border border-[#e5e7eb] space-y-2.5">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-bold text-[#1f3a34]">
                        {t.ticketNumber} • {t.email}
                      </span>
                      <div className="flex gap-2">
                        {t.order && (
                          <span className="px-2 py-0.5 rounded bg-[#f3f5f7] text-xs font-semibold">
                            Đơn #{t.order.orderNumber} ({t.order.fulfillmentStatus})
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-[#ecf0e9] text-[#456824] text-xs font-bold">
                          {t.category} • {t.status}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {t.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl ${
                            m.senderType === 'ADMIN' ? 'bg-[#ecf0e9] ml-8' : 'bg-[#f5f1f0]'
                          }`}
                        >
                          <strong>{m.senderType}:</strong> {m.body}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-2">
                      <input
                        placeholder="Nhập câu trả lời cho khách..."
                        className="flex-1 px-3 py-2 border border-[#babcc4] rounded-xl text-xs"
                        value={replyInputs[t.id] || ''}
                        onChange={(e) =>
                          setReplyInputs((p) => ({ ...p, [t.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyTicket(t.id, 'RESOLVED')}
                        className="px-4 py-2 rounded-xl bg-[#456824] text-white text-xs font-semibold"
                      >
                        Trả lời &amp; Đóng
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ================= CMS & POLICIES ================= */}
          {nav === 'cms' && (
            <div className="grid lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSaveCmsGeneral}
                className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4 h-fit"
              >
                <h2 className="text-base font-bold text-[#1f3a34]">Cài đặt Trang chủ (CMS)</h2>
                <div>
                  <label className="block text-xs font-semibold text-[#4a4a4a] mb-1">
                    Thanh thông báo trên cùng (Announcement Bar)
                  </label>
                  <input
                    value={cms.announcementText}
                    onChange={(e) => setCms({ ...cms, announcementText: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a4a4a] mb-1">
                    YouTube Video ID (Mục &quot;Why You&apos;ll Love It&quot;)
                  </label>
                  <input
                    value={cms.youtubeId}
                    onChange={(e) => setCms({ ...cms, youtubeId: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm font-mono"
                  />
                </div>
                <button type="submit" className="btn-primary text-sm">
                  Lưu cài đặt trang chủ
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
                <h2 className="text-base font-bold text-[#1f3a34]">Chỉnh sửa Trang Chính sách</h2>
                <div className="flex flex-wrap gap-1.5">
                  {cms.policies.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => setActivePolicySlug(p.slug)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        activePolicySlug === p.slug
                          ? 'bg-[#1f3a34] text-white'
                          : 'bg-[#f4f6f3] text-[#4a4a4a]'
                      }`}
                    >
                      {p.title}
                    </button>
                  ))}
                </div>
                {activePolicy && (
                  <div className="space-y-3">
                    <textarea
                      rows={7}
                      className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-xs"
                      value={activePolicy.content}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          policies: prev.policies.map((p) =>
                            p.slug === activePolicy.slug ? { ...p, content: e.target.value } : p
                          ),
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() => handleSavePolicy(activePolicy)}
                      className="btn-primary text-sm"
                    >
                      Lưu {activePolicy.title} (v{activePolicy.version})
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
