'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminOverviewDTO, AdminProductFullDTO } from './types';
import { ProductImage } from '@/components/ProductImage';
import { formatUsdCents } from '@/lib/currency';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Download,
  Globe,
  Mail,
  MessageSquare,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
} from 'lucide-react';

type RangeKey = '7d' | '14d' | '30d' | 'all';

const METHOD_META: Record<string, { label: string; color: string }> = {
  CARD: { label: 'Visa / Credit-Debit', color: '#1f3a34' },
  APPLE_PAY: { label: 'Apple Pay', color: '#456824' },
  PAYPAL: { label: 'PayPal', color: '#0070ba' },
  GOOGLE_PAY: { label: 'Google Pay', color: '#e69325' },
  LINK: { label: 'Stripe Link', color: '#00d66f' },
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}

function GrowthPill({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f3f5f7] text-[#64748b]">
        Toàn kỳ
      </span>
    );
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
        positive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {positive ? '+' : ''}
      {value}%
    </span>
  );
}

function MiniSparkline({ values, color = '#456824' }: { values: number[]; color?: string }) {
  const safe = values.length >= 2 ? values : [0, 0];
  const max = Math.max(1, ...safe);
  const w = 88;
  const h = 28;
  const points = safe
    .map((v, i) => {
      const x = (i / (safe.length - 1)) * w;
      const y = h - (v / max) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function OverviewDashboard({
  overview,
  range,
  loadingRange,
  onRangeChange,
  products,
  onNavigate,
  onQuickCreateProduct,
  onEditProduct,
}: {
  overview: AdminOverviewDTO;
  range: RangeKey;
  loadingRange: boolean;
  onRangeChange: (r: RangeKey) => void;
  products: AdminProductFullDTO[];
  onNavigate: (tab: 'products' | 'orders' | 'discounts' | 'tickets' | 'cms') => void;
  onQuickCreateProduct: () => void;
  onEditProduct: (prod: AdminProductFullDTO) => void;
}) {
  const [chartMode, setChartMode] = useState<'revenue' | 'orders'>('revenue');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = overview.timeSeries || [];
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];

  // SVG Chart Geometry
  const chartW = 720;
  const chartH = 240;
  const padL = 52;
  const padR = 16;
  const padT = 18;
  const padB = 32;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxRev = useMemo(
    () => Math.max(5000, ...series.map((d) => d.revenueUsdCents)),
    [series]
  );
  const maxOrd = useMemo(
    () => Math.max(4, ...series.map((d) => d.orders)),
    [series]
  );

  const getX = (i: number) =>
    series.length <= 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW;
  const getYRev = (cents: number) => padT + plotH - (cents / maxRev) * plotH;
  const getYOrd = (count: number) => padT + plotH - (count / maxOrd) * plotH;

  const revLinePath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getYRev(d.revenueUsdCents).toFixed(1)}`)
    .join(' ');
  const revAreaPath =
    series.length > 0
      ? `${revLinePath} L ${getX(series.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const profitLinePath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getYRev(d.profitUsdCents).toFixed(1)}`)
    .join(' ');

  // Donut Chart Geometry for Payment Methods
  const totalPayAmount = overview.paymentBreakdown.reduce((s, p) => s + p.amountUsdCents, 0);
  const donutRadius = 52;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    let accPct = 0;
    return overview.paymentBreakdown.map((item) => {
      const pct = totalPayAmount > 0 ? item.amountUsdCents / totalPayAmount : 0;
      const dashLen = pct * donutCirc;
      const offset = -accPct * donutCirc;
      accPct += pct;
      const meta = METHOD_META[item.method] || { label: item.method, color: '#78866b' };
      return { ...item, pct, dashLen, offset, label: meta.label, color: meta.color };
    });
  }, [overview.paymentBreakdown, totalPayAmount, donutCirc]);

  // Fulfillment Pipeline Totals
  const fp = overview.fulfillmentPipeline;
  const fpTotal = Math.max(1, fp.unfulfilled + fp.shipped + fp.delivered + fp.refundedOrCancelled);

  const topMaxRev = Math.max(1, ...(overview.topProducts.map((p) => p.revenueUsdCents) || [1]));

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner + Timeframe Filter */}
      <div className="bg-gradient-to-r from-[#1f3a34] via-[#274a42] to-[#325732] text-white rounded-2xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#dffcea]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Storefront Live • PostgreSQL &amp; Redis Operational
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Bảng điều hành kinh doanh EseLic DTC
            </h2>
            <p className="text-xs sm:text-sm text-white/75">
              Theo dõi doanh thu, biên lợi nhuận thực, tiến độ vận đơn xuyên biên giới và cảnh báo vận hành theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Timeframe Segmented Switcher */}
            <div className="inline-flex bg-black/25 p-1 rounded-xl border border-white/10">
              {(
                [
                  { k: '7d', label: '7 ngày' },
                  { k: '14d', label: '14 ngày' },
                  { k: '30d', label: '30 ngày' },
                  { k: 'all', label: 'Tất cả' },
                ] as const
              ).map((item) => (
                <button
                  key={item.k}
                  type="button"
                  disabled={loadingRange}
                  onClick={() => onRangeChange(item.k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    range === item.k
                      ? 'bg-white text-[#1f3a34] shadow-sm'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <a
              href="/api/admin/orders/export"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/15 transition"
            >
              <Download size={14} /> Xuất CSV Đơn
            </a>
            <button
              type="button"
              onClick={onQuickCreateProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#dffcea] hover:bg-white text-[#1f3a34] text-xs font-bold transition"
            >
              <Plus size={14} /> Thêm sản phẩm
            </button>
          </div>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* KPI 1: Gross Revenue */}
        <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748b]">Doanh thu gộp</span>
            <span className="w-8 h-8 rounded-xl bg-[#ecf0e9] text-[#456824] inline-flex items-center justify-center">
              <DollarSign size={16} />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-2xl font-extrabold text-[#1f3a34] tabular-nums">
                {formatUsdCents(overview.kpis.grossRevenueUsdCents)}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <GrowthPill value={overview.kpis.revenueGrowthPct} />
                <span className="text-[11px] text-[#828282]">vs kỳ trước</span>
              </div>
            </div>
            <MiniSparkline values={series.map((s) => s.revenueUsdCents)} color="#456824" />
          </div>
        </div>

        {/* KPI 2: Est. Gross Profit */}
        <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748b]">Lợi nhuận gộp (Est.)</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 inline-flex items-center justify-center">
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-2xl font-extrabold text-[#1f3a34] tabular-nums">
                {formatUsdCents(overview.kpis.estimatedProfitUsdCents)}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#ecf0e9] text-[#456824]">
                  Biên LN {overview.kpis.profitMarginPct}%
                </span>
                <span className="text-[11px] text-[#828282]">sau COGS</span>
              </div>
            </div>
            <MiniSparkline values={series.map((s) => s.profitUsdCents)} color="#0f766e" />
          </div>
        </div>

        {/* KPI 3: Paid Orders */}
        <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748b]">Đơn đã thanh toán</span>
            <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 inline-flex items-center justify-center">
              <ShoppingBag size={16} />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-2xl font-extrabold text-[#1f3a34] tabular-nums">
                {overview.kpis.paidOrdersCount}
                <span className="text-sm font-semibold text-[#94a3b8] ml-1">
                  / {overview.kpis.totalOrders}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <GrowthPill value={overview.kpis.ordersGrowthPct} />
                <span className="text-[11px] text-[#828282]">
                  {fp.unfulfilled} chờ gửi
                </span>
              </div>
            </div>
            <MiniSparkline values={series.map((s) => s.orders)} color="#0284c7" />
          </div>
        </div>

        {/* KPI 4: AOV & Bundle Attach */}
        <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748b]">Giá trị đơn TB (AOV)</span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 inline-flex items-center justify-center">
              <Sparkles size={16} />
            </span>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-[#1f3a34] tabular-nums">
              {formatUsdCents(overview.kpis.avgOrderValueUsdCents)}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <GrowthPill value={overview.kpis.aovGrowthPct} />
              <span className="text-[11px] text-[#828282]">
                {overview.kpis.bundleAttachRatePct}% đơn mua gói
              </span>
            </div>
          </div>
        </div>

        {/* KPI 5: Refund Rate & Customer Base */}
        <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748b]">Hoàn tiền &amp; Cộng đồng</span>
            <span className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 inline-flex items-center justify-center">
              <Mail size={16} />
            </span>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-[#1f3a34] tabular-nums">
              {overview.kpis.subscribers}
              <span className="text-xs font-semibold text-[#64748b] ml-1.5">subscribers</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px]">
              <span
                className={`px-2 py-0.5 rounded-full font-bold ${
                  overview.kpis.refundRatePct <= 5
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                Refund {overview.kpis.refundRatePct}%
              </span>
              <span className="text-[#828282]">{overview.kpis.activeProducts} SP active</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Analytics Row: Revenue Chart (8 cols) + Action Center & Pipeline (4 cols) */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Revenue & Profit Interactive Chart */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-[#e5e9e2] p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1f3a34]">
                Hiệu suất Doanh thu &amp; Lợi nhuận theo ngày
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Di chuột vào từng mốc ngày để xem số liệu doanh thu, lợi nhuận gộp và số đơn chi tiết.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-[#f4f6f3] p-1 border border-[#e5e9e2]">
              <button
                type="button"
                onClick={() => setChartMode('revenue')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  chartMode === 'revenue' ? 'bg-white text-[#1f3a34] shadow-xs' : 'text-[#64748b]'
                }`}
              >
                Doanh thu &amp; LN
              </button>
              <button
                type="button"
                onClick={() => setChartMode('orders')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  chartMode === 'orders' ? 'bg-white text-[#1f3a34] shadow-xs' : 'text-[#64748b]'
                }`}
              >
                Số đơn hàng
              </button>
            </div>
          </div>

          {/* Active Data Point Inspector Strip */}
          {activePoint && (
            <div className="mb-3 px-4 py-2.5 rounded-xl bg-[#f8faf7] border border-[#e5ebe0] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="font-bold text-[#1f3a34]">{activePoint.label} ({activePoint.date})</div>
              <div className="flex flex-wrap items-center gap-4 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#456824]" />
                  Doanh thu: <strong className="text-[#1f3a34]">{formatUsdCents(activePoint.revenueUsdCents)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0f766e]" />
                  Lợi nhuận: <strong className="text-emerald-700">{formatUsdCents(activePoint.profitUsdCents)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1f3a34]" />
                  Đơn hàng: <strong>{activePoint.orders}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Responsive SVG Chart */}
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[480px] select-none"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="eselicRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#456824" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#456824" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padT + plotH * (1 - ratio);
                const valLabel =
                  chartMode === 'revenue'
                    ? `$${Math.round((maxRev * ratio) / 100)}`
                    : `${Math.round(maxOrd * ratio)}`;
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="#edf0eb"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#94a3b8"
                    >
                      {valLabel}
                    </text>
                  </g>
                );
              })}

              {chartMode === 'revenue' ? (
                <>
                  {revAreaPath && <path d={revAreaPath} fill="url(#eselicRevGrad)" />}
                  {revLinePath && (
                    <path
                      d={revLinePath}
                      fill="none"
                      stroke="#456824"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {profitLinePath && (
                    <path
                      d={profitLinePath}
                      fill="none"
                      stroke="#0f766e"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </>
              ) : (
                series.map((d, i) => {
                  const barW = Math.max(10, Math.min(28, plotW / Math.max(1, series.length) - 8));
                  const cx = getX(i);
                  const topY = getYOrd(d.orders);
                  const barH = Math.max(2, padT + plotH - topY);
                  const isHov = hoveredIdx === i;
                  return (
                    <rect
                      key={d.date}
                      x={cx - barW / 2}
                      y={topY}
                      width={barW}
                      height={barH}
                      rx="5"
                      fill={isHov ? '#1f3a34' : '#456824'}
                      opacity={isHov ? 1 : 0.85}
                    />
                  );
                })
              )}

              {/* Hover Crosshair, Points & Interactive Hit Targets */}
              {series.map((d, i) => {
                const cx = getX(i);
                const cy = chartMode === 'revenue' ? getYRev(d.revenueUsdCents) : getYOrd(d.orders);
                const isHov = hoveredIdx === i;
                const step = series.length > 16 ? 4 : series.length > 9 ? 2 : 1;
                const showLabel = i % step === 0 || i === series.length - 1;
                const hitW = plotW / Math.max(1, series.length);

                return (
                  <g key={d.date}>
                    {isHov && (
                      <line
                        x1={cx}
                        x2={cx}
                        y1={padT}
                        y2={padT + plotH}
                        stroke="#94a3b8"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                    )}
                    {chartMode === 'revenue' && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHov ? 5.5 : 3.2}
                        fill="#ffffff"
                        stroke="#456824"
                        strokeWidth={isHov ? 3 : 2}
                      />
                    )}
                    {showLabel && (
                      <text
                        x={cx}
                        y={chartH - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isHov ? '#1f3a34' : '#64748b'}
                        fontWeight={isHov ? '700' : '500'}
                      >
                        {d.label}
                      </text>
                    )}
                    <rect
                      x={cx - hitW / 2}
                      y={padT}
                      width={hitW}
                      height={plotH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(i)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Action Center + Fulfillment Pipeline */}
        <section className="lg:col-span-4 space-y-5">
          {/* Action Center */}
          <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1f3a34]">Cần xử lý ngay</h3>
              <span className="text-[11px] font-semibold text-[#64748b]">Action Center</span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="w-full p-3 rounded-xl border border-[#ecefec] hover:border-[#456824] bg-[#fafbf9] flex items-center justify-between text-left transition group"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 inline-flex items-center justify-center">
                    <Truck size={15} />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#1f3a34]">Đơn chờ gắn mã vận đơn</div>
                    <div className="text-[11px] text-[#64748b]">Đã thanh toán, cần gửi hàng</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                    {fp.unfulfilled}
                  </span>
                  <ArrowRight size={14} className="text-[#94a3b8] group-hover:translate-x-0.5 transition" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('tickets')}
                className="w-full p-3 rounded-xl border border-[#ecefec] hover:border-[#456824] bg-[#fafbf9] flex items-center justify-between text-left transition group"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 inline-flex items-center justify-center">
                    <MessageSquare size={15} />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#1f3a34]">Ticket CSKH đang mở</div>
                    <div className="text-[11px] text-[#64748b]">Cần phản hồi trong 24h</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-800">
                    {overview.kpis.openTickets}
                  </span>
                  <ArrowRight size={14} className="text-[#94a3b8] group-hover:translate-x-0.5 transition" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="w-full p-3 rounded-xl border border-[#ecefec] hover:border-[#456824] bg-[#fafbf9] flex items-center justify-between text-left transition group"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 inline-flex items-center justify-center">
                    <AlertTriangle size={15} />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#1f3a34]">Cảnh báo tồn kho chặt</div>
                    <div className="text-[11px] text-[#64748b]">
                      {overview.lowStockVariants.length} SKU ≤ 25 • {overview.kpis.draftProducts} bản nháp
                    </div>
                  </div>
                </div>
                <ArrowRight size={14} className="text-[#94a3b8] group-hover:translate-x-0.5 transition" />
              </button>
            </div>
          </div>

          {/* Fulfillment Pipeline Card */}
          <div className="bg-white rounded-2xl border border-[#e5e9e2] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1f3a34]">Phễu vận hành đơn hàng</h3>
              <Package size={15} className="text-[#456824]" />
            </div>

            <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#edf0eb]">
              <div
                style={{ width: `${(fp.unfulfilled / fpTotal) * 100}%` }}
                className="bg-amber-400"
                title={`Chờ gửi: ${fp.unfulfilled}`}
              />
              <div
                style={{ width: `${(fp.shipped / fpTotal) * 100}%` }}
                className="bg-sky-500"
                title={`Đang vận chuyển: ${fp.shipped}`}
              />
              <div
                style={{ width: `${(fp.delivered / fpTotal) * 100}%` }}
                className="bg-[#456824]"
                title={`Đã giao: ${fp.delivered}`}
              />
              <div
                style={{ width: `${(fp.refundedOrCancelled / fpTotal) * 100}%` }}
                className="bg-rose-400"
                title={`Hoàn/Hủy: ${fp.refundedOrCancelled}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#fafbf9]">
                <span className="flex items-center gap-1.5 text-[#4a4a4a]">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Chờ gửi
                </span>
                <strong className="tabular-nums">{fp.unfulfilled}</strong>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#fafbf9]">
                <span className="flex items-center gap-1.5 text-[#4a4a4a]">
                  <span className="w-2 h-2 rounded-full bg-sky-500" /> Đang giao
                </span>
                <strong className="tabular-nums">{fp.shipped}</strong>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#fafbf9]">
                <span className="flex items-center gap-1.5 text-[#4a4a4a]">
                  <span className="w-2 h-2 rounded-full bg-[#456824]" /> Đã giao
                </span>
                <strong className="tabular-nums">{fp.delivered}</strong>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#fafbf9]">
                <span className="flex items-center gap-1.5 text-[#4a4a4a]">
                  <span className="w-2 h-2 rounded-full bg-rose-400" /> Hoàn/Hủy
                </span>
                <strong className="tabular-nums">{fp.refundedOrCancelled}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Second Row: Payment & Currency Donut (4 cols) + Top Products Leaderboard (8 cols) */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Payment Method & Multi-Currency Breakdown */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-[#e5e9e2] p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1f3a34] flex items-center gap-2">
              <CreditCard size={16} className="text-[#456824]" /> Cơ cấu thanh toán
            </h3>
            <span className="text-[11px] text-[#64748b]">{overview.kpis.paidOrdersCount} giao dịch</span>
          </div>

          <div className="flex items-center gap-5">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
                <circle
                  cx="66"
                  cy="66"
                  r={donutRadius}
                  fill="none"
                  stroke="#eef2ec"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.method}
                    cx="66"
                    cy="66"
                    r={donutRadius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${seg.dashLen} ${donutCirc}`}
                    strokeDashoffset={seg.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-[#64748b]">Tổng thu</span>
                <span className="text-xs font-extrabold text-[#1f3a34] tabular-nums">
                  {formatUsdCents(totalPayAmount)}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2 text-xs">
              {donutSegments.length === 0 ? (
                <p className="text-[#828282]">Chưa có giao dịch trong kỳ.</p>
              ) : (
                donutSegments.map((seg) => (
                  <div key={seg.method} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[#334155] truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="font-bold text-[#1f3a34] tabular-nums">
                      {Math.round(seg.pct * 100)}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Multi-currency strip */}
          <div className="pt-4 border-t border-[#f0f2ee] space-y-2">
            <div className="text-xs font-bold text-[#1f3a34] flex items-center gap-1.5">
              <Globe size={14} className="text-[#456824]" /> Doanh thu theo tiền tệ (Cross-border)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {overview.currencyBreakdown.length === 0 ? (
                <span className="text-xs text-[#828282]">Chưa có dữ liệu</span>
              ) : (
                overview.currencyBreakdown.map((c) => (
                  <span
                    key={c.code}
                    className="px-2.5 py-1 rounded-lg bg-[#f4f7f1] border border-[#dce4d5] text-[11px] font-semibold text-[#1f3a34] tabular-nums"
                  >
                    {c.code}: {formatUsdCents(c.amountUsdCents)} ({c.orders})
                  </span>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Top Selling Products Leaderboard */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-[#e5e9e2] p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1f3a34]">Top Sản phẩm bán chạy</h3>
              <p className="text-xs text-[#64748b]">
                Xếp hạng theo doanh thu thực &amp; biên lợi nhuận gộp trong kỳ lọc.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-semibold text-[#456824] hover:underline"
            >
              Quản lý toàn bộ →
            </button>
          </div>

          {overview.topProducts.length === 0 ? (
            <p className="text-sm text-[#828282] py-8 text-center">Chưa có dữ liệu bán hàng trong kỳ.</p>
          ) : (
            <div className="space-y-3">
              {overview.topProducts.map((item, idx) => {
                const marginPct =
                  item.revenueUsdCents > 0
                    ? Math.round((item.profitUsdCents / item.revenueUsdCents) * 100)
                    : 0;
                const barPct = Math.max(8, Math.round((item.revenueUsdCents / topMaxRev) * 100));
                const matchedProd = products.find((p) => p.id === item.productId);

                return (
                  <div
                    key={item.productId || item.title}
                    className="p-3 rounded-xl border border-[#eef0ec] hover:border-[#c7d2bd] bg-[#fcfdfc] flex items-center gap-3.5 transition"
                  >
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-extrabold inline-flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[#456824] text-white'
                          : idx === 1
                            ? 'bg-[#1f3a34] text-white'
                            : 'bg-[#eef2ec] text-[#4a4a4a]'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#e5e7eb] bg-white shrink-0">
                      <ProductImage
                        src={item.image || ''}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#1f3a34] truncate">{item.title}</div>
                        <div className="text-xs font-extrabold text-[#1f3a34] tabular-nums shrink-0">
                          {formatUsdCents(item.revenueUsdCents)}
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#edf0eb] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#456824] to-[#78866b]"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748b]">
                        <span>
                          Đã bán <strong>{item.unitsSold}</strong> chiếc ({item.ordersCount} dòng đơn)
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-emerald-700 font-semibold">
                            Lãi {formatUsdCents(item.profitUsdCents)} ({marginPct}%)
                          </span>
                          {matchedProd && (
                            <button
                              type="button"
                              onClick={() => onEditProduct(matchedProd)}
                              className="text-[#456824] font-semibold hover:underline"
                            >
                              Sửa
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Recent Orders Table (8 cols) + Live Activity Feed (4 cols) */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white rounded-2xl border border-[#e5e9e2] p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#1f3a34]">Đơn hàng mới nhất</h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-[#456824] hover:underline"
            >
              Xử lý đơn hàng →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#ecefec] text-[#64748b]">
                  <th className="py-2.5 pr-3">Mã đơn</th>
                  <th className="py-2.5 pr-3">Khách hàng</th>
                  <th className="py-2.5 pr-3">Thanh toán</th>
                  <th className="py-2.5 pr-3">Trạng thái</th>
                  <th className="py-2.5 text-right">Tổng tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f5f2]">
                {overview.recentOrders.map((o) => {
                  const addr = o.shippingAddress || {};
                  const method = o.payments?.[0]?.methodType || 'CARD';
                  const methodLabel = METHOD_META[method]?.label || method;

                  return (
                    <tr key={o.id} className="hover:bg-[#fafbf9]">
                      <td className="py-3 pr-3 font-bold text-[#1f3a34] whitespace-nowrap">
                        #{o.orderNumber}
                        <div className="text-[10px] font-normal text-[#94a3b8]">
                          {formatRelativeTime(o.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-[#1d1d1d] truncate max-w-[180px]">
                          {o.guestEmail}
                        </div>
                        <div className="text-[10px] text-[#64748b]">
                          {addr.city ? `${addr.city}, ` : ''}
                          {addr.country || 'US'} • {o.items.length} món
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <span className="px-2 py-0.5 rounded-md bg-[#f4f6f3] text-[#334155] font-semibold text-[11px]">
                          {methodLabel}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              o.financialStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : o.financialStatus.includes('REFUND')
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {o.financialStatus}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f1f5f9] text-[#334155]">
                            {o.fulfillmentStatus}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-right font-extrabold text-[#1f3a34] tabular-nums whitespace-nowrap">
                        {formatUsdCents(o.totalUsdCents)}
                        <div className="text-[10px] font-normal text-[#94a3b8]">{o.currencyCode}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Activity Timeline */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-[#e5e9e2] p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#1f3a34] flex items-center gap-1.5">
              <Activity size={15} className="text-[#456824]" /> Hoạt động mới nhất
            </h3>
            <Link href="/order-tracking" target="_blank" className="text-[11px] font-semibold text-[#456824] hover:underline">
              Tracking ↗
            </Link>
          </div>

          <ol className="relative border-l border-[#e5e9e2] ml-2 space-y-4">
            {overview.activityFeed.map((ev) => (
              <li key={ev.id} className="pl-4 relative">
                <span
                  className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white ${
                    ev.type === 'ORDER'
                      ? 'bg-[#456824]'
                      : ev.type === 'TICKET'
                        ? 'bg-amber-500'
                        : 'bg-sky-500'
                  }`}
                />
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-[#1f3a34]">{ev.title}</div>
                  <span className="text-[10px] text-[#94a3b8] whitespace-nowrap">
                    {formatRelativeTime(ev.createdAt)}
                  </span>
                </div>
                <div className="text-[11px] text-[#64748b] truncate">{ev.subtitle}</div>
              </li>
            ))}
          </ol>

          <div className="mt-5 pt-4 border-t border-[#f0f2ee] flex items-center gap-2 text-[11px] text-[#456824] font-medium">
            <CheckCircle2 size={14} /> Dữ liệu đồng bộ trực tiếp từ PostgreSQL
          </div>
        </section>
      </div>
    </div>
  );
}
