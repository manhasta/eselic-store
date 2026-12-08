'use client';

import React, { useMemo, useState } from 'react';
import {
  AdminProductFullDTO,
  CategoryDTO,
  ProductMediaDTO,
  ProductVariantDTO,
} from './types';
import { ProductImage } from '@/components/ProductImage';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  ImagePlus,
  Layers,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface VariantFormRow {
  id?: string;
  sku: string;
  label: string;
  unitsPerBundle: number;
  priceUsd: string;
  compareAtUsd: string;
  costUsd: string;
  weightGrams: number;
  stockQty: number;
  inventoryPolicy: 'DENY' | 'CONTINUE_DROPSHIP';
  supplierSku: string;
  isActive: boolean;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

function inputToCents(val: string): number {
  const num = parseFloat(val);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) : 0;
}

function createEmptyVariant(skuPrefix: string, index: number): VariantFormRow {
  return {
    sku: `${skuPrefix || 'ESL-NEW'}-V${index + 1}`,
    label: index === 0 ? 'Standard (Buy 1)' : `Option ${index + 1}`,
    unitsPerBundle: 1,
    priceUsd: '15.99',
    compareAtUsd: '31.98',
    costUsd: '3.50',
    weightGrams: 65,
    stockQty: 100,
    inventoryPolicy: 'CONTINUE_DROPSHIP',
    supplierSku: '',
    isActive: true,
  };
}

export function ProductEditor({
  initialProduct,
  categories,
  onCategoriesRefresh,
  onCancel,
  onSaved,
  showToast,
}: {
  initialProduct: AdminProductFullDTO | null;
  categories: CategoryDTO[];
  onCategoriesRefresh: () => Promise<void>;
  onCancel: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const isEditing = Boolean(initialProduct);

  const [title, setTitle] = useState(initialProduct?.title || '');
  const [slug, setSlug] = useState(initialProduct?.slug || '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [tagline, setTagline] = useState(initialProduct?.tagline || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE' | 'ARCHIVED'>(
    initialProduct?.status || 'ACTIVE'
  );
  const [isBestSeller, setIsBestSeller] = useState(initialProduct?.isBestSeller || false);
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId || '');
  const [position, setPosition] = useState(initialProduct?.position ?? 0);
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle || '');
  const [seoDesc, setSeoDesc] = useState(initialProduct?.seoDesc || '');

  const [media, setMedia] = useState<ProductMediaDTO[]>(
    initialProduct?.media?.length ? initialProduct.media : []
  );
  const [newImgUrl, setNewImgUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const [variants, setVariants] = useState<VariantFormRow[]>(() => {
    if (initialProduct?.variants?.length) {
      return initialProduct.variants.map((v: ProductVariantDTO) => ({
        id: v.id,
        sku: v.sku,
        label: v.label,
        unitsPerBundle: v.unitsPerBundle,
        priceUsd: centsToInput(v.priceUsdCents),
        compareAtUsd: centsToInput(v.compareAtUsdCents),
        costUsd: centsToInput(v.costUsdCents),
        weightGrams: v.weightGrams,
        stockQty: v.stockQty,
        inventoryPolicy: v.inventoryPolicy,
        supplierSku: v.supplierSku || '',
        isActive: v.isActive,
      }));
    }
    return [createEmptyVariant('ESL-PROD', 0)];
  });

  // Quick Option Generator (e.g., Color: Yellow, Green, Pink)
  const [optionName, setOptionName] = useState('Color');
  const [optionValues, setOptionValues] = useState('');
  const [showOptionGen, setShowOptionGen] = useState(false);

  // Quick Add Category
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Rich PDP Content Tabs
  const [pdpTab, setPdpTab] = useState<'highlights' | 'specs' | 'story' | 'compare' | 'faqs' | 'seo'>(
    'highlights'
  );
  const [highlights, setHighlights] = useState<string[]>(
    initialProduct?.highlights?.length
      ? initialProduct.highlights
      : [
          'Crisp tactile mechanical switch click feel',
          'Compact pocket-friendly keychain clip',
          '30-day money-back guarantee & worldwide tracked shipping',
        ]
  );
  const [specs, setSpecs] = useState<Array<{ label: string; value: string }>>(
    initialProduct?.specs?.length
      ? initialProduct.specs
      : [
          { label: 'Material', value: 'Durable Matte ABS & Metal Keyring' },
          { label: 'Dimensions', value: '3 x 3 x 5.5 cm' },
        ]
  );
  const [storyBlocks, setStoryBlocks] = useState<Array<{ title: string; text: string; img: string }>>(
    initialProduct?.storyBlocks?.length ? initialProduct.storyBlocks : []
  );
  const [comparisonRows, setComparisonRows] = useState<
    Array<{ feature: string; eselic: boolean; others: boolean }>
  >(
    initialProduct?.comparisonRows?.length
      ? initialProduct.comparisonRows
      : [
          { feature: 'Authentic Tactile Switch', eselic: true, others: false },
          { feature: 'Gift-Ready Quality & 30-Day Guarantee', eselic: true, others: false },
        ]
  );
  const [faqs, setFaqs] = useState<Array<{ q: string; a: string }>>(
    initialProduct?.faqs?.length
      ? initialProduct.faqs
      : [
          {
            q: 'How long does shipping take?',
            a: 'US delivery takes 5-10 business days; international takes 7-14 business days with live tracking.',
          },
        ]
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const skuBase = useMemo(() => {
    const clean = (slug || slugify(title) || 'ITEM').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    return `ESL-${clean || 'ITEM'}`;
  }, [slug, title]);

  const summary = useMemo(() => {
    const prices = variants.map((v) => inputToCents(v.priceUsd));
    const margins = variants.map((v) => {
      const p = inputToCents(v.priceUsd);
      const c = inputToCents(v.costUsd);
      return p > 0 ? Math.round(((p - c) / p) * 100) : 0;
    });
    const totalStock = variants.reduce((s, v) => s + (Number(v.stockQty) || 0), 0);
    return {
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
      avgMargin: margins.length ? Math.round(margins.reduce((a, b) => a + b, 0) / margins.length) : 0,
      totalStock,
    };
  }, [variants]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (res.ok && data.url) {
          setMedia((prev) => [
            ...prev,
            { url: data.url, altText: title || file.name, position: prev.length },
          ]);
        } else {
          showToast(data.error || 'Upload ảnh thất bại');
        }
      }
      showToast('Đã tải ảnh lên thành công!');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    if (!newImgUrl.trim()) return;
    setMedia((prev) => [
      ...prev,
      { url: newImgUrl.trim(), altText: title || 'Product image', position: prev.length },
    ]);
    setNewImgUrl('');
  };

  const moveMedia = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= media.length) return;
    setMedia((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((m, i) => ({ ...m, position: i }));
    });
  };

  const updateVariant = (idx: number, patch: Partial<VariantFormRow>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const generateBundlePresets = () => {
    const basePrice = inputToCents(variants[0]?.priceUsd || '15.99') || 1599;
    const baseCompare = inputToCents(variants[0]?.compareAtUsd || '31.98') || basePrice * 2;
    const baseCost = inputToCents(variants[0]?.costUsd || '3.50') || 350;
    const suffix = Math.floor(10 + Math.random() * 89);

    setVariants([
      {
        sku: `${skuBase}-${suffix}-1`,
        label: 'Buy 1 (Single)',
        unitsPerBundle: 1,
        priceUsd: centsToInput(basePrice),
        compareAtUsd: centsToInput(baseCompare),
        costUsd: centsToInput(baseCost),
        weightGrams: 65,
        stockQty: 150,
        inventoryPolicy: 'CONTINUE_DROPSHIP',
        supplierSku: `SUP-${skuBase}-1`,
        isActive: true,
      },
      {
        sku: `${skuBase}-${suffix}-2`,
        label: 'Buy 2 (Save 18%)',
        unitsPerBundle: 2,
        priceUsd: centsToInput(Math.round(basePrice * 2 * 0.82)),
        compareAtUsd: centsToInput(baseCompare * 2),
        costUsd: centsToInput(baseCost * 2),
        weightGrams: 130,
        stockQty: 150,
        inventoryPolicy: 'CONTINUE_DROPSHIP',
        supplierSku: `SUP-${skuBase}-2`,
        isActive: true,
      },
      {
        sku: `${skuBase}-${suffix}-3`,
        label: 'Buy 3 (Best Value — Save 25%)',
        unitsPerBundle: 3,
        priceUsd: centsToInput(Math.round(basePrice * 3 * 0.75)),
        compareAtUsd: centsToInput(baseCompare * 3),
        costUsd: centsToInput(baseCost * 3),
        weightGrams: 195,
        stockQty: 150,
        inventoryPolicy: 'CONTINUE_DROPSHIP',
        supplierSku: `SUP-${skuBase}-3`,
        isActive: true,
      },
    ]);
    showToast('Đã tạo nhanh 3 gói Bundle (Buy 1 / Buy 2 / Buy 3)!');
  };

  const generateFromOptions = () => {
    const vals = optionValues
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (vals.length === 0) return;

    const basePrice = variants[0]?.priceUsd || '15.99';
    const baseCompare = variants[0]?.compareAtUsd || '31.98';
    const baseCost = variants[0]?.costUsd || '3.50';

    const generated: VariantFormRow[] = vals.map((val, i) => {
      const code = slugify(val).toUpperCase().slice(0, 6) || `OPT${i + 1}`;
      return {
        sku: `${skuBase}-${code}`,
        label: optionName.trim() ? `${optionName.trim()}: ${val}` : val,
        unitsPerBundle: 1,
        priceUsd: basePrice,
        compareAtUsd: baseCompare,
        costUsd: baseCost,
        weightGrams: 65,
        stockQty: 100,
        inventoryPolicy: 'CONTINUE_DROPSHIP',
        supplierSku: `SUP-${skuBase}-${code}`,
        isActive: true,
      };
    });

    setVariants((prev) => [...prev, ...generated]);
    setOptionValues('');
    setShowOptionGen(false);
    showToast(`Đã thêm ${generated.length} biến thể theo ${optionName}!`);
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCatName.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.category) {
      await onCategoriesRefresh();
      setCategoryId(data.category.id);
      setNewCatName('');
      setShowNewCat(false);
      showToast(`Đã tạo danh mục "${data.category.name}"`);
    } else {
      showToast(data.error || 'Không thể tạo danh mục');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim() || !slug.trim()) {
      setErrorMsg('Vui lòng nhập Tên sản phẩm và Đường dẫn (Slug).');
      return;
    }
    if (variants.length === 0) {
      setErrorMsg('Sản phẩm cần ít nhất 1 biến thể.');
      return;
    }
    const skus = variants.map((v) => v.sku.trim().toUpperCase());
    if (new Set(skus).size !== skus.length) {
      setErrorMsg('Các biến thể không được trùng mã SKU.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim(),
        tagline: tagline.trim() || null,
        description: description.trim() || null,
        status,
        isBestSeller,
        categoryId: categoryId || null,
        position: Number(position) || 0,
        seoTitle: seoTitle.trim() || null,
        seoDesc: seoDesc.trim() || null,
        highlights,
        specs,
        storyBlocks,
        comparisonRows,
        faqs,
        media: media.map((m, i) => ({ url: m.url, altText: m.altText || title, position: i })),
        variants: variants.map((v, i) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku.trim().toUpperCase(),
          label: v.label.trim(),
          unitsPerBundle: Math.max(1, Number(v.unitsPerBundle) || 1),
          priceUsdCents: inputToCents(v.priceUsd),
          compareAtUsdCents: inputToCents(v.compareAtUsd),
          costUsdCents: inputToCents(v.costUsd),
          weightGrams: Math.max(0, Number(v.weightGrams) || 0),
          stockQty: Math.max(0, Number(v.stockQty) || 0),
          inventoryPolicy: v.inventoryPolicy,
          supplierSku: v.supplierSku.trim() || null,
          position: i,
          isActive: v.isActive,
        })),
      };

      const url = isEditing ? `/api/admin/products/${initialProduct!.id}` : '/api/admin/products';
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Lỗi lưu sản phẩm');
        return;
      }

      showToast(isEditing ? 'Đã cập nhật sản phẩm & biến thể!' : 'Đã tạo sản phẩm mới thành công!');
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Sticky Studio Action Bar */}
      <div className="bg-white border border-[#e5e7eb] rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-3 sticky top-16 z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl border border-[#e5e7eb] hover:bg-[#f6f7f5] text-[#1f3a34]"
            title="Quay lại danh sách"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 className="text-lg font-bold text-[#1f3a34]">
              {isEditing ? `Chỉnh sửa: ${initialProduct?.title}` : 'Thêm sản phẩm mới'}
            </h2>
            <p className="text-xs text-[#828282]">
              Cấu hình đầy đủ thông tin, thư viện ảnh, biến thể / gói bundle và nội dung trang PDP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#d9d9d9] text-sm font-semibold text-[#4a4a4a] hover:bg-[#f5f6f4]"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#456824] hover:bg-[#3a591e] text-white text-sm font-semibold shadow-sm"
          >
            <Save size={16} />
            {saving ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Xuất bản sản phẩm'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {errorMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Basic Information */}
          <section className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#1f3a34]">1. Thông tin cơ bản</h3>
            <div>
              <label className="block text-xs font-semibold text-[#1f3a34] mb-1">
                Tên sản phẩm *
              </label>
              <input
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="VD: Rechargeable Croaking Frog Keychain With LED Light"
                className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm focus:outline-none focus:border-[#456824]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1f3a34] mb-1">
                  Đường dẫn URL (Slug) *
                </label>
                <div className="flex items-center border border-[#babcc4] rounded-xl overflow-hidden">
                  <span className="px-3 py-2.5 bg-[#f6f7f5] text-xs text-[#828282] border-r border-[#e5e7eb]">
                    /products/
                  </span>
                  <input
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="croaking-frog"
                    className="flex-1 px-3 py-2.5 text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1f3a34] mb-1">
                  Mô tả ngắn (Tagline)
                </label>
                <input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Câu mô tả hấp dẫn ngay dưới giá bán..."
                  className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm focus:outline-none focus:border-[#456824]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1f3a34] mb-1">
                Mô tả chi tiết sản phẩm
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Thông tin bổ sung về chất liệu, công dụng, đóng gói quà tặng..."
                className="w-full px-3.5 py-2.5 border border-[#babcc4] rounded-xl text-sm focus:outline-none focus:border-[#456824]"
              />
            </div>
          </section>

          {/* 2. Media Gallery */}
          <section className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#1f3a34]">
                  2. Thư viện ảnh sản phẩm ({media.length})
                </h3>
                <p className="text-xs text-[#828282]">
                  Ảnh đầu tiên sẽ là ảnh đại diện (Cover) trên Trang chủ &amp; Catalog.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#ecf0e9] hover:bg-[#dae1d3] text-[#1f3a34] text-xs font-semibold cursor-pointer">
                <Upload size={14} />
                {uploading ? 'Đang tải...' : 'Upload ảnh từ máy'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                  multiple
                  className="hidden"
                  onChange={handleUploadImage}
                  disabled={uploading}
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newImgUrl}
                onChange={(e) => setNewImgUrl(e.target.value)}
                placeholder="Hoặc dán URL ảnh (https://cdn...)"
                className="flex-1 px-3.5 py-2 border border-[#babcc4] rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#1f3a34] text-[#1f3a34] text-xs font-semibold hover:bg-[#f6f7f5]"
              >
                <ImagePlus size={15} /> Thêm URL
              </button>
            </div>

            {media.length === 0 ? (
              <div className="border-2 border-dashed border-[#d9d9d9] rounded-xl p-8 text-center text-xs text-[#828282]">
                Chưa có ảnh nào. Upload ảnh từ máy hoặc dán đường dẫn ảnh ở trên.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {media.map((m, idx) => (
                  <div
                    key={`${m.url}-${idx}`}
                    className="group relative border border-[#e5e7eb] rounded-xl overflow-hidden bg-[#f9faf9]"
                  >
                    <div className="aspect-square bg-white">
                      <ProductImage
                        src={m.url}
                        alt={m.altText || title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {idx === 0 && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#456824] text-white text-[10px] font-bold">
                        COVER
                      </span>
                    )}
                    <div className="p-2 flex items-center justify-between gap-1 border-t border-[#eee] bg-white">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveMedia(idx, -1)}
                          className="p-1 rounded hover:bg-[#f3f5f7] disabled:opacity-30"
                          title="Đẩy sang trái"
                        >
                          <ArrowLeft size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === media.length - 1}
                          onClick={() => moveMedia(idx, 1)}
                          className="p-1 rounded hover:bg-[#f3f5f7] disabled:opacity-30"
                          title="Đẩy sang phải"
                        >
                          <ArrowRight size={13} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 rounded text-red-500 hover:bg-red-50"
                        title="Xóa ảnh"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Variants & Bundles Studio */}
          <section className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#1f3a34] flex items-center gap-2">
                  <Layers size={18} className="text-[#456824]" />
                  3. Biến thể sản phẩm &amp; Gói Bundle ({variants.length})
                </h3>
                <p className="text-xs text-[#828282]">
                  Quản lý từng lựa chọn màu sắc, kích thước hoặc gói Buy 1/2/3 kèm SKU, giá vốn, biên lợi nhuận và tồn kho riêng.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={generateBundlePresets}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ecf0e9] text-[#456824] text-xs font-semibold hover:bg-[#dae1d3]"
                >
                  <Sparkles size={13} /> Tạo nhanh gói Buy 1/2/3
                </button>
                <button
                  type="button"
                  onClick={() => setShowOptionGen((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#1f3a34] text-[#1f3a34] text-xs font-semibold hover:bg-[#f6f7f5]"
                >
                  <Plus size={13} /> Sinh theo Màu / Size
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [...prev, createEmptyVariant(skuBase, prev.length)])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1f3a34] text-white text-xs font-semibold hover:bg-[#2c4f47]"
                >
                  <Plus size={13} /> Thêm biến thể
                </button>
              </div>
            </div>

            {showOptionGen && (
              <div className="p-4 rounded-xl bg-[#f4f7f1] border border-[#c7d2bd] flex flex-wrap items-end gap-3">
                <div className="w-36">
                  <label className="block text-[11px] font-semibold text-[#1f3a34] mb-1">
                    Thuộc tính
                  </label>
                  <input
                    value={optionName}
                    onChange={(e) => setOptionName(e.target.value)}
                    placeholder="Color / Size"
                    className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[11px] font-semibold text-[#1f3a34] mb-1">
                    Các giá trị (phân tách bằng dấu phẩy)
                  </label>
                  <input
                    value={optionValues}
                    onChange={(e) => setOptionValues(e.target.value)}
                    placeholder="Yellow, Olive Green, Pink, Glow White"
                    className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={generateFromOptions}
                  className="px-4 py-2 rounded-lg bg-[#456824] text-white text-xs font-semibold"
                >
                  Tạo biến thể
                </button>
                <button
                  type="button"
                  onClick={() => setShowOptionGen(false)}
                  className="p-2 text-[#828282] hover:text-[#1d1d1d]"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="space-y-4">
              {variants.map((v, idx) => {
                const priceCents = inputToCents(v.priceUsd);
                const compareCents = inputToCents(v.compareAtUsd);
                const costCents = inputToCents(v.costUsd);
                const savePct =
                  compareCents > priceCents
                    ? Math.round(((compareCents - priceCents) / compareCents) * 100)
                    : 0;
                const profitCents = priceCents - costCents;
                const marginPct = priceCents > 0 ? Math.round((profitCents / priceCents) * 100) : 0;

                return (
                  <div
                    key={v.id || `var-${idx}`}
                    className={`p-4 rounded-xl border transition ${
                      v.isActive
                        ? 'border-[#d9d9d9] bg-[#fcfdfc]'
                        : 'border-dashed border-[#d9d9d9] bg-[#f8f8f8] opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#ececec]">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-[#1f3a34] text-white text-xs font-bold inline-flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-sm text-[#1f3a34]">
                          {v.label || 'Biến thể mới'}
                        </span>
                        {savePct > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ecf0e9] text-[#456824] text-[11px] font-bold">
                            SAVE {savePct}%
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            marginPct >= 50
                              ? 'bg-emerald-50 text-emerald-700'
                              : marginPct >= 25
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
                          }`}
                        >
                          Lãi gộp: ${(profitCents / 100).toFixed(2)} ({marginPct}%)
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-[#4a4a4a] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={v.isActive}
                            onChange={(e) => updateVariant(idx, { isActive: e.target.checked })}
                            className="accent-[#456824]"
                          />
                          Đang bán
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setVariants((prev) => [
                              ...prev,
                              {
                                ...v,
                                id: undefined,
                                sku: `${v.sku}-COPY`,
                                label: `${v.label} (Copy)`,
                              },
                            ])
                          }
                          className="p-1.5 rounded-lg text-[#4a4a4a] hover:bg-[#eee]"
                          title="Nhân bản biến thể"
                        >
                          <Copy size={14} />
                        </button>
                        {variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setVariants((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                            title="Xóa biến thể"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Tên hiển thị biến thể / gói *
                        </label>
                        <input
                          required
                          value={v.label}
                          onChange={(e) => updateVariant(idx, { label: e.target.value })}
                          placeholder="VD: Buy 2 (Yellow Only) hoặc Color: Green"
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          SKU (Duy nhất) *
                        </label>
                        <input
                          required
                          value={v.sku}
                          onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs uppercase font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Giá bán (USD) *
                        </label>
                        <input
                          required
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.priceUsd}
                          onChange={(e) => updateVariant(idx, { priceUsd: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Giá gốc gạch ngang (USD)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.compareAtUsd}
                          onChange={(e) => updateVariant(idx, { compareAtUsd: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Giá vốn / COGS (USD)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.costUsd}
                          onChange={(e) => updateVariant(idx, { costUsd: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Số SP trong gói (Bundle Units)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={v.unitsPerBundle}
                          onChange={(e) =>
                            updateVariant(idx, { unitsPerBundle: Number(e.target.value) || 1 })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Tồn kho (Stock Qty)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={v.stockQty}
                          onChange={(e) =>
                            updateVariant(idx, { stockQty: Number(e.target.value) || 0 })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Chính sách kho
                        </label>
                        <select
                          value={v.inventoryPolicy}
                          onChange={(e) =>
                            updateVariant(idx, {
                              inventoryPolicy: e.target.value as 'DENY' | 'CONTINUE_DROPSHIP',
                            })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        >
                          <option value="CONTINUE_DROPSHIP">Dropship (Bán liên tục)</option>
                          <option value="DENY">Kho chặt (Khóa khi = 0)</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Mã SKU Nhà cung cấp (Supplier SKU — cho CSV/API)
                        </label>
                        <input
                          value={v.supplierSku}
                          onChange={(e) => updateVariant(idx, { supplierSku: e.target.value })}
                          placeholder="VD: CJ-FROG-YLW-01"
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4a4a4a] mb-1">
                          Trọng lượng (gram)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={v.weightGrams}
                          onChange={(e) =>
                            updateVariant(idx, { weightGrams: Number(e.target.value) || 0 })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#babcc4] rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Rich PDP Merchandising & SEO Tabs */}
          <section className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#1f3a34]">
              4. Nội dung trang chi tiết sản phẩm (PDP) &amp; SEO
            </h3>
            <div className="flex flex-wrap gap-1.5 border-b border-[#ececec] pb-3">
              {(
                [
                  { k: 'highlights', label: `Highlights (${highlights.length})` },
                  { k: 'specs', label: `Thông số (${specs.length})` },
                  { k: 'story', label: `Story Blocks (${storyBlocks.length})` },
                  { k: 'compare', label: `Bảng so sánh (${comparisonRows.length})` },
                  { k: 'faqs', label: `FAQ (${faqs.length})` },
                  { k: 'seo', label: 'SEO Meta' },
                ] as const
              ).map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setPdpTab(t.k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    pdpTab === t.k
                      ? 'bg-[#456824] text-white'
                      : 'bg-[#f6f7f5] text-[#4a4a4a] hover:bg-[#e9ede6]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {pdpTab === 'highlights' && (
              <div className="space-y-2">
                {highlights.map((h, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={h}
                      onChange={(e) =>
                        setHighlights((prev) => prev.map((x, idx) => (idx === i ? e.target.value : x)))
                      }
                      className="flex-1 px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setHighlights((prev) => prev.filter((_, idx) => idx !== i))}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setHighlights((prev) => [...prev, ''])}
                  className="text-xs font-semibold text-[#456824] inline-flex items-center gap-1"
                >
                  <Plus size={14} /> Thêm điểm nổi bật
                </button>
              </div>
            )}

            {pdpTab === 'specs' && (
              <div className="space-y-2">
                {specs.map((s, i) => (
                  <div key={i} className="grid grid-cols-5 gap-2">
                    <input
                      placeholder="Tên thông số (VD: Material)"
                      value={s.label}
                      onChange={(e) =>
                        setSpecs((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x))
                        )
                      }
                      className="col-span-2 px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                    />
                    <input
                      placeholder="Giá trị (VD: Matte ABS)"
                      value={s.value}
                      onChange={(e) =>
                        setSpecs((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x))
                        )
                      }
                      className="col-span-2 px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => prev.filter((_, idx) => idx !== i))}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg justify-self-end"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                  className="text-xs font-semibold text-[#456824] inline-flex items-center gap-1"
                >
                  <Plus size={14} /> Thêm thông số
                </button>
              </div>
            )}

            {pdpTab === 'story' && (
              <div className="space-y-3">
                {storyBlocks.map((b, i) => (
                  <div key={i} className="p-3 rounded-xl border border-[#e5e7eb] space-y-2">
                    <div className="flex gap-2">
                      <input
                        placeholder="Tiêu đề khối Story"
                        value={b.title}
                        onChange={(e) =>
                          setStoryBlocks((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x))
                          )
                        }
                        className="flex-1 px-3 py-2 border border-[#babcc4] rounded-lg text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setStoryBlocks((prev) => prev.filter((_, idx) => idx !== i))}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Nội dung câu chuyện sản phẩm..."
                      value={b.text}
                      onChange={(e) =>
                        setStoryBlocks((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                    />
                    <input
                      placeholder="URL ảnh minh họa (để trống sẽ tự lấy ảnh sản phẩm)"
                      value={b.img}
                      onChange={(e) =>
                        setStoryBlocks((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, img: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setStoryBlocks((prev) => [
                      ...prev,
                      { title: '', text: '', img: media[0]?.url || '' },
                    ])
                  }
                  className="text-xs font-semibold text-[#456824] inline-flex items-center gap-1"
                >
                  <Plus size={14} /> Thêm Story Block
                </button>
              </div>
            )}

            {pdpTab === 'compare' && (
              <div className="space-y-2">
                {comparisonRows.map((row, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-3 p-2.5 rounded-lg bg-[#f9faf9] border border-[#eee]">
                    <input
                      placeholder="Tiêu chí so sánh..."
                      value={row.feature}
                      onChange={(e) =>
                        setComparisonRows((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, feature: e.target.value } : x))
                        )
                      }
                      className="flex-1 min-w-[180px] px-3 py-1.5 bg-white border border-[#babcc4] rounded-lg text-xs"
                    />
                    <label className="text-xs flex items-center gap-1 font-semibold text-[#456824]">
                      <input
                        type="checkbox"
                        checked={row.eselic}
                        onChange={(e) =>
                          setComparisonRows((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, eselic: e.target.checked } : x))
                          )
                        }
                      />
                      EseLic
                    </label>
                    <label className="text-xs flex items-center gap-1 text-[#828282]">
                      <input
                        type="checkbox"
                        checked={row.others}
                        onChange={(e) =>
                          setComparisonRows((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, others: e.target.checked } : x))
                          )
                        }
                      />
                      Others
                    </label>
                    <button
                      type="button"
                      onClick={() => setComparisonRows((prev) => prev.filter((_, idx) => idx !== i))}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setComparisonRows((prev) => [...prev, { feature: '', eselic: true, others: false }])
                  }
                  className="text-xs font-semibold text-[#456824] inline-flex items-center gap-1"
                >
                  <Plus size={14} /> Thêm dòng so sánh
                </button>
              </div>
            )}

            {pdpTab === 'faqs' && (
              <div className="space-y-3">
                {faqs.map((f, i) => (
                  <div key={i} className="p-3 rounded-xl border border-[#e5e7eb] space-y-2">
                    <div className="flex gap-2">
                      <input
                        placeholder="Câu hỏi..."
                        value={f.q}
                        onChange={(e) =>
                          setFaqs((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, q: e.target.value } : x))
                          )
                        }
                        className="flex-1 px-3 py-1.5 border border-[#babcc4] rounded-lg text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setFaqs((prev) => prev.filter((_, idx) => idx !== i))}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Câu trả lời..."
                      value={f.a}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, a: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-1.5 border border-[#babcc4] rounded-lg text-xs"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}
                  className="text-xs font-semibold text-[#456824] inline-flex items-center gap-1"
                >
                  <Plus size={14} /> Thêm FAQ
                </button>
              </div>
            )}

            {pdpTab === 'seo' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1f3a34] mb-1">
                    SEO Title
                  </label>
                  <input
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder={title || 'Tiêu đề hiển thị trên Google'}
                    className="w-full px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1f3a34] mb-1">
                    Meta Description
                  </label>
                  <textarea
                    rows={2}
                    value={seoDesc}
                    onChange={(e) => setSeoDesc(e.target.value)}
                    placeholder={tagline || 'Mô tả hiển thị trên kết quả tìm kiếm Google...'}
                    className="w-full px-3 py-2 border border-[#babcc4] rounded-lg text-xs"
                  />
                </div>
                <div className="p-3.5 rounded-xl bg-[#f8f9fa] border border-[#e5e7eb] space-y-1">
                  <div className="text-[11px] text-[#456824]">
                    https://eselic.us/products/{slug || 'your-product-slug'}
                  </div>
                  <div className="text-sm font-semibold text-[#1a0dab]">
                    {seoTitle || title || 'Product Title — EseLic'}
                  </div>
                  <div className="text-xs text-[#4d5156] line-clamp-2">
                    {seoDesc || tagline || 'Mô tả ngắn hiển thị trên kết quả tìm kiếm...'}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (1/3): Status, Category & Live Summary */}
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-[#e5e7eb] p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#1f3a34]">Trạng thái &amp; Phân loại</h3>
            <div>
              <label className="block text-xs font-semibold text-[#4a4a4a] mb-1">
                Trạng thái xuất bản
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'ACTIVE' | 'ARCHIVED')}
                className="w-full px-3 py-2.5 border border-[#babcc4] rounded-xl text-sm font-semibold"
              >
                <option value="ACTIVE">Đang bán (ACTIVE)</option>
                <option value="DRAFT">Bản nháp (DRAFT)</option>
                <option value="ARCHIVED">Lưu trữ (ARCHIVED)</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#f4f7f1] border border-[#dae1d3] cursor-pointer">
              <input
                type="checkbox"
                checked={isBestSeller}
                onChange={(e) => setIsBestSeller(e.target.checked)}
                className="w-4 h-4 accent-[#456824]"
              />
              <div>
                <div className="text-xs font-bold text-[#1f3a34]">Ghim vào Best Sellers</div>
                <div className="text-[11px] text-[#4a4a4a]">
                  Hiển thị trong carousel nổi bật trên Trang chủ
                </div>
              </div>
            </label>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#4a4a4a]">Danh mục sản phẩm</label>
                <button
                  type="button"
                  onClick={() => setShowNewCat((s) => !s)}
                  className="text-[11px] font-semibold text-[#456824] hover:underline"
                >
                  + Tạo mới
                </button>
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2.5 border border-[#babcc4] rounded-xl text-sm"
              >
                <option value="">-- Chưa phân loại --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {showNewCat && (
                <div className="mt-2 flex gap-1.5">
                  <input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Tên danh mục mới..."
                    className="flex-1 px-2.5 py-1.5 border border-[#babcc4] rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCategory}
                    className="px-3 py-1.5 rounded-lg bg-[#456824] text-white text-xs font-semibold"
                  >
                    Tạo
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4a4a4a] mb-1">
                Thứ tự ưu tiên hiển thị
              </label>
              <input
                type="number"
                min="0"
                value={position}
                onChange={(e) => setPosition(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-[#babcc4] rounded-xl text-sm"
              />
            </div>
          </section>

          {/* Live Pricing & Inventory Summary */}
          <section className="bg-[#1f3a34] text-white rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-[#dffcea]">Tóm tắt cấu hình</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-white/70">Biến thể</div>
                <div className="text-lg font-bold mt-0.5">{variants.length}</div>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-white/70">Thư viện ảnh</div>
                <div className="text-lg font-bold mt-0.5">{media.length}</div>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-white/70">Khoảng giá</div>
                <div className="text-sm font-bold mt-1">
                  ${(summary.minPrice / 100).toFixed(2)}
                  {summary.maxPrice > summary.minPrice
                    ? ` – $${(summary.maxPrice / 100).toFixed(2)}`
                    : ''}
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-white/70">Margin TB</div>
                <div className="text-lg font-bold text-[#dffcea] mt-0.5">{summary.avgMargin}%</div>
              </div>
            </div>
            <div className="text-xs text-white/80 pt-2 border-t border-white/10 flex justify-between">
              <span>Tổng tồn kho các biến thể:</span>
              <strong>{summary.totalStock} units</strong>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
