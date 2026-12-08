'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from './StoreProvider';
import { ProductImage } from './ProductImage';
import { ChevronDown, ChevronLeft, ChevronRight, Star } from 'lucide-react';

export interface ProductDetailDTO {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  ratingAvg: number;
  reviewCount: number;
  highlights: string[];
  specs: Array<{ label: string; value: string }>;
  storyBlocks: Array<{ title: string; text: string; img: string }>;
  comparisonRows: Array<{ feature: string; eselic: boolean; others: boolean }>;
  faqs: Array<{ q: string; a: string }>;
  media: Array<{ id: string; url: string; altText: string | null }>;
  variants: Array<{
    id: string;
    sku: string;
    label: string;
    priceUsdCents: number;
    compareAtUsdCents: number;
    stockQty: number;
    inventoryPolicy: string;
  }>;
  reviews: Array<{
    id: string;
    authorName: string;
    rating: number;
    content: string;
    verified: boolean;
  }>;
}

export function ProductDetailClient({ product }: { product: ProductDetailDTO }) {
  const router = useRouter();
  const { formatPrice, addToCart } = useStore();
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [activeVarIdx, setActiveVarIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [showSticky, setShowSticky] = useState(false);
  const [openSpec, setOpenSpec] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [shownReviews, setShownReviews] = useState(3);

  const images = product.media.length ? product.media : [{ id: '0', url: '', altText: product.title }];
  const activeVariant = product.variants[activeVarIdx] || product.variants[0];

  useEffect(() => {
    const onScroll = () => setShowSticky(window.scrollY > 560);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const savePct = activeVariant
    ? Math.max(
        10,
        Math.round((1 - activeVariant.priceUsdCents / Math.max(1, activeVariant.compareAtUsdCents)) * 100)
      )
    : 50;

  const isOutOfStock =
    activeVariant && activeVariant.inventoryPolicy === 'DENY' && activeVariant.stockQty < qty;

  const handleAction = async (goCheckout: boolean) => {
    if (!activeVariant || isOutOfStock) return;
    await addToCart(activeVariant.id, qty, { openDrawer: !goCheckout });
    if (goCheckout) {
      router.push('/checkout');
    }
  };

  return (
    <>
      <section className="pdp-hero" id="hero-section">
        <div className="pdp-gallery">
          <div className="pdp-gallery__main">
            <ProductImage
              src={images[activeImgIdx]?.url || ''}
              alt={product.title}
              loading="eager"
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className="carousel-arrow carousel-arrow--prev"
                  onClick={() => setActiveImgIdx((i) => (i - 1 + images.length) % images.length)}
                  aria-label="Previous image"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="carousel-arrow carousel-arrow--next"
                  onClick={() => setActiveImgIdx((i) => (i + 1) % images.length)}
                  aria-label="Next image"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
          </div>
          <div className="pdp-gallery__thumbs">
            {images.slice(0, 5).map((img, i) => (
              <button
                key={img.id}
                type="button"
                className={`pdp-thumb ${i === activeImgIdx ? 'is-active' : ''}`}
                onClick={() => setActiveImgIdx(i)}
              >
                <ProductImage src={img.url} alt={img.altText || product.title} />
              </button>
            ))}
          </div>
        </div>

        <div className="pdp-info">
          <h1 className="pdp-info__title">{product.title}</h1>
          <div className="pdp-info__rating">
            <span className="star-row inline-flex gap-0.5 text-[#E69325]">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={15} fill="currentColor" />
              ))}
            </span>
            <span className="product-card__reviews">
              {product.reviews.length || product.reviewCount} reviews
            </span>
          </div>

          {activeVariant && (
            <div className="pdp-info__price-row">
              <span className="pdp-info__sale">{formatPrice(activeVariant.priceUsdCents)}</span>
              <span className="pdp-info__compare">
                {formatPrice(activeVariant.compareAtUsdCents)}
              </span>
              <span className="pdp-info__save-pill">SAVE {savePct}%</span>
            </div>
          )}

          {product.tagline && <p className="pdp-info__tagline">{product.tagline}</p>}

          {product.highlights.length > 0 && (
            <div className="pdp-callout">
              <ul>
                {product.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          <label className="pdp-label">Option</label>
          <div className="pdp-variants">
            {product.variants.map((v, i) => (
              <button
                key={v.id}
                type="button"
                className={`variant-pill ${i === activeVarIdx ? 'is-selected' : ''}`}
                onClick={() => setActiveVarIdx(i)}
              >
                {v.label}
              </button>
            ))}
          </div>

          <label className="pdp-label" htmlFor="pdp-qty-input">
            Quantity
          </label>
          <div className="qty-stepper">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              −
            </button>
            <input
              id="pdp-qty-input"
              type="number"
              min={1}
              max={99}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
            />
            <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))}>
              +
            </button>
          </div>

          <div className="pdp-cta-stack">
            <button
              type="button"
              className="btn-primary"
              disabled={isOutOfStock}
              onClick={() => handleAction(true)}
            >
              {isOutOfStock ? 'Out of Stock' : 'Buy now'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={isOutOfStock}
              onClick={() => handleAction(false)}
            >
              Add to Cart
            </button>
          </div>

          <div className="pdp-micro-trust">
            <span>Worldwide Shipping</span>
            <span>30-Day Returns</span>
            <span>Apple Pay, Visa, PayPal</span>
          </div>

          {product.specs.length > 0 && (
            <div className={`accordion-item ${openSpec ? 'is-open' : ''}`}>
              <button
                type="button"
                className="accordion-trigger"
                onClick={() => setOpenSpec((o) => !o)}
              >
                <span>SPECIFICATIONS</span>
                <ChevronDown size={18} />
              </button>
              <div className="accordion-body">
                <ul className="spec-list">
                  {product.specs.map((s, idx) => (
                    <li key={idx}>
                      <strong>{s.label}:</strong> {s.value}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>

      {product.storyBlocks.length > 0 && (
        <section className="pdp-story">
          {product.storyBlocks.map((s, i) => (
            <div key={i} className={`story-row ${i % 2 === 1 ? 'story-row--reverse' : ''}`}>
              <div className="story-row__media">
                <ProductImage src={s.img || images[0]?.url || ''} alt={s.title} />
              </div>
              <div className="story-row__text">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {product.comparisonRows.length > 0 && (
        <section className="compare-section">
          <h2>Why Choose Eselic?</h2>
          <table className="compare-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Feature</th>
                <th className="col-eselic">Eselic</th>
                <th>Others</th>
              </tr>
            </thead>
            <tbody>
              {product.comparisonRows.map((row, idx) => (
                <tr key={idx}>
                  <td>{row.feature}</td>
                  <td>
                    <span className={row.eselic ? 'compare-check' : 'compare-cross'}>
                      {row.eselic ? '✓' : '✕'}
                    </span>
                  </td>
                  <td>
                    <span className={row.others ? 'compare-check' : 'compare-cross'}>
                      {row.others ? '✓' : '✕'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {product.faqs.length > 0 && (
        <section className="pdp-faq">
          <h2>Frequently Asked Questions</h2>
          <div>
            {product.faqs.map((f, i) => (
              <div key={i} className={`accordion-item ${openFaq === i ? 'is-open' : ''}`}>
                <button
                  type="button"
                  className="accordion-trigger"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span>{f.q}</span>
                  <ChevronDown size={18} />
                </button>
                <div className="accordion-body">{f.a}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {product.reviews.length > 0 && (
        <section className="pdp-reviews">
          <div className="pdp-reviews__header">
            <div className="pdp-reviews__score">
              {product.ratingAvg.toFixed(1)}{' '}
              <span style={{ fontSize: 18, color: '#828282' }}>/5.0</span>
            </div>
            <p style={{ fontSize: 14, color: '#4a4a4a' }}>
              Total {product.reviews.length} verified reviews
            </p>
          </div>
          <div className="pdp-reviews__grid">
            {product.reviews.slice(0, shownReviews).map((r) => (
              <article key={r.id} className="review-box">
                <div className="review-box__head">
                  <span className="review-box__name">{r.authorName}</span>
                  {r.verified && <span className="review-box__verified">✓ Verified Buyer</span>}
                </div>
                <div className="inline-flex gap-0.5 text-[#E69325] my-1">
                  {Array.from({ length: r.rating }).map((_, si) => (
                    <Star key={si} size={14} fill="currentColor" />
                  ))}
                </div>
                <p className="review-box__text">{r.content}</p>
              </article>
            ))}
          </div>
          {shownReviews < product.reviews.length && (
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setShownReviews(product.reviews.length)}
              >
                See more
              </button>
            </div>
          )}
        </section>
      )}

      {/* Sticky Add to Cart */}
      <div className={`sticky-atc ${showSticky ? 'is-visible' : ''}`}>
        <div className="sticky-atc__inner">
          <div className="sticky-atc__product">
            <ProductImage src={images[0]?.url || ''} alt={product.title} />
            <div className="sticky-atc__title">{product.title}</div>
          </div>
          <div className="sticky-atc__controls">
            <select
              className="sticky-atc__select"
              value={activeVarIdx}
              onChange={(e) => setActiveVarIdx(Number(e.target.value))}
            >
              {product.variants.map((v, i) => (
                <option key={v.id} value={i}>
                  {v.label} - {formatPrice(v.priceUsdCents)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="sticky-atc__btn"
              onClick={() => handleAction(false)}
            >
              Add to cart
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
