'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import { ProductImage } from './ProductImage';
import { ChevronLeft, ChevronRight, Globe, RotateCcw, ShieldCheck, Headphones, Star, Play } from 'lucide-react';

export interface HomeProductDTO {
  id: string;
  slug: string;
  title: string;
  reviewCount: number;
  media: Array<{ url: string }>;
  variants: Array<{ id: string; label: string; priceUsdCents: number; compareAtUsdCents: number }>;
}

interface HeroBanner {
  src: string;
  alt: string;
  href: string;
}

const FEATURE_ICONS = [
  {
    icon: 'https://cdn.bettamax.com/prod/2026-07-10/photo_1_2026-07-10_14-56-33-removebg-preview.png',
    title: 'Satisfying Click',
    desc: "Crisp mechanical feedback that's insanely satisfying.",
  },
  {
    icon: 'https://cdn.bettamax.com/prod/2026-07-10/photo_2_2026-07-10_14-56-33-removebg-preview.png',
    title: 'Focus Booster',
    desc: 'Stay focused during work, study or gaming.',
  },
  {
    icon: 'https://cdn.bettamax.com/prod/2026-07-10/photo_4_2026-07-10_14-56-33-removebg-preview.png',
    title: 'Stress Relief',
    desc: 'Helps reduce anxiety and keep your hands busy.',
  },
  {
    icon: 'https://cdn.bettamax.com/prod/2026-07-10/photo_3_2026-07-10_14-56-33-removebg-preview.png',
    title: 'Pocket Friendly',
    desc: 'Small, lightweight and easy to carry anywhere.',
  },
];

const COMMUNITY_PHOTOS = [
  { src: 'https://cdn.bettamax.com/prod/2026-07-29/_57.jpg', alt: 'Seagull Mechanical Switch Keychain' },
  { src: 'https://cdn.bettamax.com/prod/2026-07-29/61lkgb5jkrl.jpg', alt: 'Duck Click Keychain' },
  {
    src: 'https://cdn.bettamax.com/prod/2026-07-29/B676W1-048bf539-83cb-4779-82c2-bb5fca19c901.92c345b137393af1abca5878bea5cd59.png.webp',
    alt: 'Croaking Lizard Keychain',
  },
  {
    src: 'https://cdn.bettamax.com/prod/2026-07-29/61xsd4tg39l._ac_uf8941000_ql80_.jpg',
    alt: 'Green Frog Keycap',
  },
];

const TESTIMONIALS = [
  { quote: "The clicks are so satisfying. I can't stop using it!", author: 'Olivia W.' },
  { quote: 'Perfect for work. Helps me stay calm and focused during Zoom calls.', author: 'Daniel K.' },
  { quote: 'High quality and super addictive! Already ordered 3 more as gifts.', author: 'Michael T.' },
];

export function HomeClient({
  banners,
  bestSellers,
  youtubeId,
  youtubePoster,
}: {
  banners: HeroBanner[];
  bestSellers: HomeProductDTO[];
  youtubeId: string;
  youtubePoster: string;
}) {
  const { formatPrice, addToCart } = useStore();
  const bsTrackRef = useRef<HTMLDivElement>(null);
  const [playVideo, setPlayVideo] = useState(false);
  const [cardImgIdx, setCardImgIdx] = useState<Record<string, number>>({});

  const scrollBs = (dir: number) => {
    const el = bsTrackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <>
      {/* Hero Banners */}
      <section className="hero-section" id="section-1" aria-label="Featured promotions">
        <div className="hero-carousel">
          <div className="hero-track">
            {banners.map((slide, idx) => (
              <Link key={idx} href={slide.href} className="hero-slide">
                <ProductImage src={slide.src} alt={slide.alt} loading="eager" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Bar + Heading */}
      <section className="trust-heading-section" id="section-11">
        <div className="trust-bar" id="section-14">
          <div className="trust-item">
            <span className="trust-item__icon">
              <Globe size={22} />
            </span>
            <span className="trust-item__label">WORLDWIDE SHIPPING</span>
          </div>
          <div className="trust-item">
            <span className="trust-item__icon">
              <RotateCcw size={22} />
            </span>
            <span className="trust-item__label">30-DAY RETURNS</span>
          </div>
          <div className="trust-item">
            <span className="trust-item__icon">
              <ShieldCheck size={22} />
            </span>
            <span className="trust-item__label">SECURE PAYMENT</span>
          </div>
          <div className="trust-item">
            <span className="trust-item__icon">
              <Headphones size={22} />
            </span>
            <span className="trust-item__label">24/7 SUPPORT</span>
          </div>
        </div>
        <div className="section-heading-wrap">
          <h1 className="section-heading">BEST SELLERS</h1>
        </div>
      </section>

      {/* Best Sellers Carousel */}
      <section className="bestsellers-section" id="section-2" aria-label="Best Sellers">
        <div className="bestsellers-box">
          <div className="bestsellers-carousel">
            <div className="bestsellers-track" ref={bsTrackRef}>
              {bestSellers.map((prod) => {
                const defaultVar = prod.variants[0];
                const activeIdx = cardImgIdx[prod.slug] || 0;
                const activeImg = prod.media[activeIdx]?.url || prod.media[0]?.url || '';

                return (
                  <article key={prod.id} className="product-card">
                    <div className="card-gallery">
                      <Link href={`/products/${prod.slug}`} className="card-gallery__slide block">
                        <ProductImage src={activeImg} alt={prod.title} />
                      </Link>
                      {prod.media.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="carousel-arrow carousel-arrow--sm carousel-arrow--prev"
                            onClick={() =>
                              setCardImgIdx((m) => ({
                                ...m,
                                [prod.slug]: (activeIdx - 1 + prod.media.length) % prod.media.length,
                              }))
                            }
                            aria-label="Previous image"
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <button
                            type="button"
                            className="carousel-arrow carousel-arrow--sm carousel-arrow--next"
                            onClick={() =>
                              setCardImgIdx((m) => ({
                                ...m,
                                [prod.slug]: (activeIdx + 1) % prod.media.length,
                              }))
                            }
                            aria-label="Next image"
                          >
                            <ChevronRight size={16} />
                          </button>
                        </>
                      )}
                    </div>

                    <div className="product-card__body">
                      <Link href={`/products/${prod.slug}`} className="product-card__title">
                        {prod.title}
                      </Link>
                      <div className="product-card__rating">
                        <span className="star-row inline-flex gap-0.5 text-[#E69325]">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} size={14} fill="currentColor" />
                          ))}
                        </span>
                        <span className="product-card__reviews">{prod.reviewCount} reviews</span>
                      </div>
                      {defaultVar && (
                        <div className="product-card__prices">
                          <span className="price-compare">
                            {formatPrice(defaultVar.compareAtUsdCents)}
                          </span>
                          <span className="price-sale">
                            {formatPrice(defaultVar.priceUsdCents)}
                          </span>
                        </div>
                      )}
                      {defaultVar && (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => addToCart(defaultVar.id, 1)}
                        >
                          Buy now
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <button
              type="button"
              className="carousel-arrow carousel-arrow--prev"
              onClick={() => scrollBs(-1)}
              aria-label="Previous products"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="carousel-arrow carousel-arrow--next"
              onClick={() => scrollBs(1)}
              aria-label="Next products"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* Why You'll Love It */}
      <section className="why-love-section" id="section-7">
        <div className="why-love__media">
          {playVideo ? (
            <iframe
              className="why-love__iframe"
              src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&mute=1&loop=1&playlist=${youtubeId}`}
              title="Why You'll Love EseLic"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              className="why-love__poster"
              onClick={() => setPlayVideo(true)}
              aria-label="Play product video"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={youtubePoster} alt="EseLic Fidget Keychain Video" />
              <span className="why-love__play-btn">
                <Play size={28} fill="currentColor" />
              </span>
            </button>
          )}
        </div>

        <div className="why-love__content">
          <h2 className="why-love__heading">Why You&apos;ll Love It</h2>
          <div className="why-love__grid">
            {FEATURE_ICONS.map((f) => (
              <div key={f.title} className="feature-item">
                <ProductImage src={f.icon} alt={f.title} className="feature-item__icon" />
                <div>
                  <h3 className="feature-item__title">{f.title}</h3>
                  <p className="feature-item__desc">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="testimonials-section" id="section-5-2">
        <h2 className="testimonials-heading">LOVED BY THOUSANDS</h2>
        <div className="testimonials-grid">
          {TESTIMONIALS.map((t, i) => (
            <article key={i} className="testimonial-card">
              <div className="testimonial-card__top">
                <div className="testimonial-card__stars inline-flex gap-1 text-[#E69325]">
                  {Array.from({ length: 5 }).map((_, si) => (
                    <Star key={si} size={16} fill="currentColor" />
                  ))}
                </div>
              </div>
              <p className="testimonial-card__text">{t.quote}</p>
              <div className="testimonial-card__author">{t.author}</div>
            </article>
          ))}
        </div>
      </section>

      {/* Community */}
      <section className="community-section" id="section-10">
        <div className="community-inner">
          <div className="community-gallery">
            {COMMUNITY_PHOTOS.map((photo, idx) => (
              <div key={idx} className="community-photo">
                <ProductImage src={photo.src} alt={photo.alt} />
              </div>
            ))}
          </div>
          <div className="community-content">
            <h2 className="community-title">
              Belong to Our <span className="community-title__accent">Passionate</span> Community
            </h2>
            <div className="community-socials">
              <div className="social-stat">
                <ProductImage
                  src="https://cdn.bettamax.com/dev/2026-07-02/GRN0TU-image_canvas.png"
                  alt="Instagram"
                  className="social-stat__icon"
                />
                <span className="social-stat__label">17K followers</span>
              </div>
              <div className="social-stat">
                <ProductImage
                  src="https://cdn.bettamax.com/prod/2026-07-29/unknown-8.jpg"
                  alt="Facebook"
                  className="social-stat__icon"
                />
                <span className="social-stat__label">70K followers</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
