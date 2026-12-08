'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import { ProductImage } from './ProductImage';
import { Star } from 'lucide-react';

export interface CatalogProductDTO {
  id: string;
  slug: string;
  title: string;
  reviewCount: number;
  media: Array<{ url: string }>;
  variants: Array<{ priceUsdCents: number; compareAtUsdCents: number }>;
  category: { slug: string; name: string } | null;
}

export function CatalogClient({ products }: { products: CatalogProductDTO[] }) {
  const { formatPrice, showToast } = useStore();
  const [visibleCount, setVisibleCount] = useState(8);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [email, setEmail] = useState('');

  const filtered =
    selectedCategory === 'all'
      ? products
      : products.filter((p) => p.category?.slug === selectedCategory);

  const visible = filtered.slice(0, visibleCount);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, source: 'CATALOG' }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast(d.message || 'Subscribed!');
      setEmail('');
    }
  };

  return (
    <>
      <section className="catalog-section">
        <h1 className="page-title">Products</h1>

        <div className="flex flex-wrap justify-center gap-2 mb-6">
          {[
            { slug: 'all', label: 'All Products' },
            { slug: 'fidget-keychains', label: 'Fidget Keychains' },
            { slug: 'novelty-gifts', label: 'Novelty & Gifts' },
          ].map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.slug);
                setVisibleCount(8);
              }}
              className={`px-4 py-2 rounded-full text-sm font-semibold border transition ${
                selectedCategory === cat.slug
                  ? 'bg-[#456824] text-white border-[#456824]'
                  : 'bg-white text-[#1f3a34] border-[#d9d9d9] hover:border-[#456824]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="catalog-grid">
          {visible.map((p) => {
            const prices = p.variants.map((v) => v.priceUsdCents);
            const compares = p.variants.map((v) => v.compareAtUsdCents);
            const minPrice = prices.length ? Math.min(...prices) : 0;
            const maxPrice = prices.length ? Math.max(...prices) : 0;
            const minComp = compares.length ? Math.min(...compares) : 0;

            return (
              <article key={p.id} className="catalog-card">
                <Link href={`/products/${p.slug}`} className="catalog-card__img-wrap">
                  <ProductImage src={p.media[0]?.url || ''} alt={p.title} />
                </Link>
                <Link href={`/products/${p.slug}`} className="catalog-card__title">
                  {p.title}
                </Link>
                <div className="product-card__rating">
                  {p.reviewCount > 0 && (
                    <>
                      <span className="star-row inline-flex gap-0.5 text-[#E69325]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={13} fill="currentColor" />
                        ))}
                      </span>
                      <span className="product-card__reviews">{p.reviewCount} reviews</span>
                    </>
                  )}
                </div>
                <div className="product-card__prices" style={{ marginBottom: 14 }}>
                  {minComp > minPrice && (
                    <span className="price-compare">{formatPrice(minComp)}</span>
                  )}
                  <span className="price-sale">
                    {maxPrice > minPrice
                      ? `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`
                      : formatPrice(minPrice)}
                  </span>
                </div>
                <Link
                  href={`/products/${p.slug}`}
                  className="btn-primary"
                  style={{ fontSize: 14, padding: '10px 14px', borderRadius: 10 }}
                >
                  Choose option
                </Link>
              </article>
            );
          })}
        </div>

        {visibleCount < filtered.length && (
          <div className="catalog-view-more-wrap">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setVisibleCount((c) => Math.min(c + 8, filtered.length))}
            >
              View more
            </button>
          </div>
        )}
      </section>

      <section className="inline-newsletter">
        <div className="inline-newsletter__inner">
          <h2 className="inline-newsletter__title">Subscribe to our emails</h2>
          <p className="inline-newsletter__sub">
            Join our email list for exclusive offers and the latest news.
          </p>
          <form className="inline-newsletter__form" onSubmit={handleSubscribe}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button type="submit">Submit</button>
          </form>
        </div>
      </section>
    </>
  );
}
