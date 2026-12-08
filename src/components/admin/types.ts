export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  _count?: { products: number };
}

export interface ProductMediaDTO {
  id?: string;
  url: string;
  altText?: string | null;
  position: number;
}

export interface ProductVariantDTO {
  id?: string;
  sku: string;
  label: string;
  unitsPerBundle: number;
  priceUsdCents: number;
  compareAtUsdCents: number;
  costUsdCents: number;
  weightGrams: number;
  stockQty: number;
  inventoryPolicy: 'DENY' | 'CONTINUE_DROPSHIP';
  supplierSku?: string | null;
  position: number;
  isActive: boolean;
}

export interface AdminProductFullDTO {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string | null;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  isBestSeller: boolean;
  categoryId: string | null;
  category: CategoryDTO | null;
  position: number;
  seoTitle: string | null;
  seoDesc: string | null;
  ratingAvg: number;
  reviewCount: number;
  highlights: string[];
  specs: Array<{ label: string; value: string }>;
  storyBlocks: Array<{ title: string; text: string; img: string }>;
  comparisonRows: Array<{ feature: string; eselic: boolean; others: boolean }>;
  faqs: Array<{ q: string; a: string }>;
  media: ProductMediaDTO[];
  variants: ProductVariantDTO[];
  _count?: { reviews: number; orderItems: number };
}

export interface AdminOverviewDTO {
  range: string;
  kpis: {
    grossRevenueUsdCents: number;
    netRevenueUsdCents: number;
    estimatedProfitUsdCents: number;
    profitMarginPct: number;
    totalOrders: number;
    paidOrdersCount: number;
    avgOrderValueUsdCents: number;
    bundleAttachRatePct: number;
    refundRatePct: number;
    revenueGrowthPct: number | null;
    ordersGrowthPct: number | null;
    aovGrowthPct: number | null;
    activeProducts: number;
    draftProducts: number;
    openTickets: number;
    subscribers: number;
  };
  timeSeries: Array<{
    date: string;
    label: string;
    revenueUsdCents: number;
    profitUsdCents: number;
    orders: number;
  }>;
  fulfillmentPipeline: {
    unfulfilled: number;
    shipped: number;
    delivered: number;
    refundedOrCancelled: number;
  };
  paymentBreakdown: Array<{
    method: string;
    orders: number;
    amountUsdCents: number;
  }>;
  currencyBreakdown: Array<{
    code: string;
    orders: number;
    amountUsdCents: number;
  }>;
  topProducts: Array<{
    productId: string | null;
    title: string;
    image: string | null;
    unitsSold: number;
    ordersCount: number;
    revenueUsdCents: number;
    profitUsdCents: number;
  }>;
  lowStockVariants: Array<{
    id: string;
    sku: string;
    label: string;
    stockQty: number;
    product: { id: string; title: string; slug: string };
  }>;
  recentOrders: AdminOrderDTO[];
  activityFeed: Array<{
    id: string;
    type: 'ORDER' | 'TICKET' | 'SUBSCRIBER';
    title: string;
    subtitle: string;
    badge: string;
    createdAt: string;
  }>;
}

export interface AdminOrderDTO {
  id: string;
  orderNumber: string;
  guestEmail: string;
  phone: string | null;
  shippingAddress: Record<string, string>;
  totalUsdCents: number;
  subtotalUsdCents: number;
  discountUsdCents: number;
  shippingUsdCents: number;
  taxUsdCents: number;
  discountCode: string | null;
  currencyCode: string;
  financialStatus: string;
  fulfillmentStatus: string;
  createdAt: string;
  items: Array<{
    id: string;
    skuSnapshot: string;
    titleSnapshot: string;
    variantLabelSnapshot: string;
    imageSnapshot: string | null;
    qty: number;
    unitPriceUsdCents: number;
  }>;
  payments: Array<{
    id: string;
    provider: string;
    methodType: string;
    providerPaymentId: string;
    status: string;
  }>;
  refunds: Array<{ id: string; amountUsdCents: number; reason: string | null; createdAt: string }>;
  shipments: Array<{
    id: string;
    carrierCode: string;
    trackingNumber: string;
    trackingUrl: string | null;
    status: string;
  }>;
}

export interface AdminDiscountDTO {
  id: string;
  code: string;
  description: string | null;
  type: 'PERCENT' | 'FIXED_USD' | 'FREE_SHIPPING';
  value: number;
  minSubtotalCents: number;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
}

export interface AdminTicketDTO {
  id: string;
  ticketNumber: string;
  email: string;
  customerName: string | null;
  category: string;
  status: string;
  createdAt: string;
  order: { orderNumber: string; financialStatus: string; fulfillmentStatus: string } | null;
  messages: Array<{ id: string; senderType: string; body: string; createdAt: string }>;
}
