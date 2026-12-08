# EseLic DTC E-Commerce Platform (Phase 1 MVP)

Fullstack Next.js (TypeScript) + PostgreSQL + Redis e-commerce system built from the [eselic-clone](../eselic-clone) storefront prototype and the [System Design Document](../docs/system-design.md).

## Features Included
- **Storefront (SSR + SEO JSON-LD):** Home, Catalog with category filters, Product Detail Page (bundle variants Buy 1/2/3, sticky ATC, specs, comparison table, FAQ, verified reviews), Order Tracking, Contact Us Ticket submission, Dynamic Policies.
- **Server-Side Cart & Pricing Engine:** Integer-cent USD accounting, 7 currencies (USD, GBP, EUR, SEK, CZK, CAD, AUD), free-shipping progress bar, Shipping Zones, Regional Tax Rules (ready to toggle Stripe Tax), Discount Codes (`SAVE10`, `ESELIC10`, `WELCOME`, `FREESHIP`), and 10-minute Stock Reservation (Redis TTL + DB audit).
- **PCI-DSS Compliant Multi-Gateway Checkout:** Stripe Payment Element (Visa/MC/Amex/Debit + Apple Pay + Google Pay + Link) & PayPal Orders v2 + Webhooks (`/api/webhooks/stripe`, `/api/webhooks/paypal`, `/api/webhooks/tracking`), plus Checkout Order Bump & Sandbox Demo mode when API keys are blank.
- **Customer Account + Guest-First Checkout:** Sign in / Register with automatic claiming of past guest orders matching the verified email.
- **Admin Dashboard (`/admin`):** Revenue/Profit/AOV KPIs, Orders & Fulfillment (17TRACK tracking entry, Full Refund + Restock, Paid Orders CSV Export for Dropship/3PL), Products & Flexible Inventory Policy (`DENY` vs `CONTINUE_DROPSHIP`), Promo Codes, Support Ticket Inbox.

## Quick Start (Docker — Zero Host Node Required)
1. Start PostgreSQL & Redis:
   ```bash
   docker compose up -d postgres redis
   ```
2. Install, push schema & seed via Node 22 Docker or local Node 22:
   ```bash
   npm install
   npx prisma db push
   npm run db:seed
   npm run dev
   ```
   Or run the entire production stack via Docker Compose:
   ```bash
   docker compose --profile full up --build -d
   ```

## GitHub Pages Demo

The static storefront preview is published from `docs/` by the GitHub Actions workflow when changes are pushed to `main`. Enable **Settings → Pages → Source → GitHub Actions** in the repository to allow the workflow to deploy.

This preview uses sample products and a browser-only demo cart. It does not process orders or payments and does not include the Next.js API, account, admin, PostgreSQL, or Redis services. Run the full application with Docker Compose to use those features.

## Default Demo Credentials
- **Admin Dashboard (`/admin`):** `admin@eselic.com` / `Admin@2026!ChangeMe`
- **Customer Account (`/account`):** `olivia@example.com` / `Customer@2026!`
- **Order Tracking Demo (`/order-tracking`):** `olivia@example.com` / `ESL-202688`
- **Promo Codes:** `SAVE10`, `ESELIC10`, `WELCOME`, `FREESHIP`
