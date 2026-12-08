import {
  PrismaClient,
  DiscountType,
  FinancialStatus,
  FulfillmentStatus,
  InventoryPolicy,
  PaymentMethodType,
  PaymentProvider,
  ShipmentStatus,
  TicketCategory,
  UserRole,
  UpsellPlacement,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEFAULT_SPECS = [
  { label: 'Function', value: 'Realistic Tactile Sound & Mechanical Click' },
  { label: 'Power Source', value: 'USB Rechargeable (Select LED Models)' },
  { label: 'Material', value: 'Durable Matte ABS Plastic & Metal Keyring' },
  { label: 'Dimensions', value: '3 x 3 x 5.5 cm (1.18 x 1.18 x 2.17 in)' },
  { label: 'Weight', value: 'Lightweight & Pocket Friendly' },
  { label: 'Recommended Use', value: 'Keychain, Backpack Charm, Desk Toy, Fidget Toy' },
];

const DEFAULT_COMPARE = [
  { feature: 'USB Rechargeable / Crisp Mechanical Switch', eselic: true, others: false },
  { feature: 'Authentic Tactile Sound & Feedback', eselic: true, others: false },
  { feature: 'Built-In LED Light (Select Models)', eselic: true, others: false },
  { feature: 'Compact Pocket Size', eselic: true, others: true },
  { feature: 'Gift-Ready Quality & 30-Day Guarantee', eselic: true, others: false },
];

const DEFAULT_FAQS = [
  {
    q: 'How does the keychain make its satisfying click/sound?',
    a: 'Simply press the top switch to activate its crisp mechanical tactile snap (and realistic croaking sound + LED light on rechargeable models).',
  },
  {
    q: 'Does it require disposable batteries?',
    a: 'No. Rechargeable models charge via standard USB cable, and mechanical switch models require no batteries at all.',
  },
  {
    q: 'Can I attach it to my backpack or keys?',
    a: 'Yes! Its compact, lightweight design includes a durable stainless clasp for keys, backpacks, handbags, or desk setups.',
  },
  {
    q: 'How long does worldwide shipping take?',
    a: 'Orders process in 1-3 business days. Delivery takes 5-10 business days in the US and 7-14 business days internationally with live tracking.',
  },
];

const BEST_SELLERS_SEED = [
  {
    slug: 'croaking-frog',
    title: 'Rechargeable Croaking Frog Keychain With LED Light Realistic Sound Funny Fidget',
    reviews: 6,
    tagline: 'A playful, USB-rechargeable fidget keychain with a realistic croaking sound and glowing LED light.',
    highlights: [
      'Realistic croaking frog sound on every press',
      'Built-in bright LED light for fun night clicks',
      'USB rechargeable — no disposable batteries needed',
      'Compact pocket-friendly keychain clip',
      '30-day money-back guarantee & worldwide shipping',
    ],
    variants: [
      { sku: 'ESL-FROG-1', label: 'Buy 1 (Yellow Only)', units: 1, price: 1599, compareAt: 3198, cost: 340 },
      { sku: 'ESL-FROG-2', label: 'Buy 2 (Yellow Only)', units: 2, price: 2599, compareAt: 6497, cost: 650 },
      { sku: 'ESL-FROG-3', label: 'Buy 3 (Yellow Only)', units: 3, price: 3599, compareAt: 11996, cost: 920 },
    ],
    images: [
      'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-3.png',
      'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-2.png',
      'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-1.png',
      'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-4.png',
      'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-5.png',
    ],
  },
  {
    slug: 'switch-fidget',
    title: 'Seagull Mechanical Switch Fidget Keychain',
    reviews: 8,
    tagline: 'Crisp tactile mechanical switch clicker topped with an adorable coastal seagull figurine.',
    highlights: [
      'Authentic clicky mechanical keyboard switch feel',
      'Smooth rebound engineered for thousands of clicks',
      'Relieves stress and boosts focus at desk or on-the-go',
      'Durable metal keyring attaches to bags or keys',
      'Loved by 10,000+ fidget enthusiasts worldwide',
    ],
    variants: [
      { sku: 'ESL-SEAGULL-1', label: 'Single Seagull Clicker', units: 1, price: 1490, compareAt: 3000, cost: 310 },
      { sku: 'ESL-SEAGULL-2', label: '2-Pack Bundle (Save 18%)', units: 2, price: 2490, compareAt: 6000, cost: 590 },
      { sku: 'ESL-SEAGULL-3', label: '3-Pack Gift Set', units: 3, price: 3390, compareAt: 9000, cost: 850 },
    ],
    images: [
      'https://cdn.bettamax.com/prod/2026-06-22/4dec21834615ae242c330bf2c47d901d280863c7-1000.avif',
      'https://cdn.bettamax.com/prod/2026-06-22/4840a4860b4f729605b1106cdb6ea3ae8abe1ff2-1200.avif',
      'https://cdn.bettamax.com/prod/2026-06-22/c4ba023f56f04f4ceafd2e018401cfa8c0032b81-1000.avif',
      'https://cdn.bettamax.com/prod/2026-06-22/b1cc9995b4bfb488df4cf18e7b56c9072ed8ce4b-1000.avif',
      'https://cdn.bettamax.com/prod/2026-06-22/6db212cd52a134cc60cbf53e52d7443ea2e7a91b-1000.avif',
    ],
  },
  {
    slug: 'lizard-keyboard',
    title: 'Funny Croaking Lizard Keychain With LED Light',
    reviews: 5,
    tagline: 'Quirky clickable lizard fidget keychain with playful sound effects and glowing LED feedback.',
    highlights: [
      'Satisfying tactile button press with funny lizard sound',
      'Colorful LED light illuminates with every click',
      'USB rechargeable battery for endless daily play',
      'Lightweight, sturdy ABS shell for everyday carry',
      'Great conversation starter and desk stress reliever',
    ],
    variants: [
      { sku: 'ESL-LIZARD-1', label: 'Buy 1 (Green Lizard)', units: 1, price: 1599, compareAt: 3198, cost: 340 },
      { sku: 'ESL-LIZARD-2', label: 'Buy 2 (Save More)', units: 2, price: 2699, compareAt: 6396, cost: 650 },
      { sku: 'ESL-LIZARD-3', label: 'Buy 3 (Best Value)', units: 3, price: 3699, compareAt: 9594, cost: 930 },
    ],
    images: [
      'https://cdn.bettamax.com/prod/2026-08-03/croakinglizardkeychain1.png',
      'https://cdn.bettamax.com/prod/2026-08-03/croakinglizardkeychain6.png',
      'https://cdn.bettamax.com/prod/2026-08-03/croakinglizardkeychain2.png',
      'https://cdn.bettamax.com/prod/2026-08-03/croakinglizardkeychain3.png',
      'https://cdn.bettamax.com/prod/2026-08-03/croakinglizardkeychain8.png',
    ],
  },
  {
    slug: 'keycap-fidgets-toy',
    title: 'Eselic Frog Keycap',
    reviews: 5,
    tagline: 'The signature Eselic olive-green frog mechanical keycap fidget designed for maximum tactile joy.',
    highlights: [
      'Custom sculpted frog keycap on a tactile switch',
      'Pocket-sized companion for study, work, and gaming',
      'Premium matte finish that feels great in hand',
      'Includes detachable stainless keychain clasp',
      '30-day return guarantee',
    ],
    variants: [
      { sku: 'ESL-KEYCAP-1', label: '1x Eselic Frog Keycap', units: 1, price: 1599, compareAt: 3198, cost: 320 },
      { sku: 'ESL-KEYCAP-2', label: '2x Eselic Frog Keycap', units: 2, price: 2599, compareAt: 6396, cost: 610 },
      { sku: 'ESL-KEYCAP-3', label: '3x Eselic Frog Keycap', units: 3, price: 3599, compareAt: 9594, cost: 880 },
    ],
    images: [
      'https://cdn.bettamax.com/prod/2026-07-30/chatgptimage14_33_1730thg72026.png',
      'https://cdn.bettamax.com/prod/2026-07-30/chatgptimage14_54_2530thg72026.png',
      'https://cdn.bettamax.com/prod/2026-07-30/chatgptimage14_33_3530thg72026.png',
      'https://cdn.bettamax.com/prod/2026-07-30/chatgptimage14_33_4530thg72026.png',
      'https://cdn.bettamax.com/prod/2026-07-30/chatgptimage14_33_5530thg72026.png',
    ],
  },
  {
    slug: 'keychain-decorative',
    title: 'Duck Click Keychain',
    reviews: 5,
    tagline: 'Bright cheerful duck fidget clicker with ultra-crisp rebound for instant stress relief.',
    highlights: [
      'Adorable yellow duck design with crisp tactile snap',
      'Keeps restless fingers calm during meetings or class',
      'Compact, lightweight, and easy to clip anywhere',
      'Gift-ready packaging for friends and coworkers',
      'Fast worldwide shipping',
    ],
    variants: [
      { sku: 'ESL-DUCK-1', label: 'Buy 1 Duck Clicker', units: 1, price: 1500, compareAt: 3000, cost: 300 },
      { sku: 'ESL-DUCK-2', label: 'Buy 2 Duck Clickers', units: 2, price: 2499, compareAt: 6000, cost: 580 },
      { sku: 'ESL-DUCK-3', label: 'Buy 3 Duck Clickers', units: 3, price: 3499, compareAt: 9000, cost: 840 },
    ],
    images: [
      'https://cdn.bettamax.com/prod/2026-08-04/duckclickkeychain2.png',
      'https://cdn.bettamax.com/prod/2026-08-04/duckclickkeychain1.png',
      'https://cdn.bettamax.com/prod/2026-08-04/duckclickkeychain4.png',
      'https://cdn.bettamax.com/prod/2026-08-04/duckclickkeychain3.png',
    ],
  },
  {
    slug: 'keychains',
    title: 'Light Up Keyboard Keychain Stress Relief Clickable LED Button Toy for People with Anxiety Office Desk Accessory',
    reviews: 5,
    tagline: 'Multi-key clickable mechanical LED keyboard keychain crafted for deep anxiety relief and desk fun.',
    highlights: [
      'Clickable LED keys glow softly with each press',
      'Authentic mechanical switch acoustics & feel',
      'Helps calm anxious hands during busy workdays',
      'Includes matching lanyard & metal keyring',
      'Durable transparent housing built to last',
    ],
    variants: [
      { sku: 'ESL-4KEY-1', label: 'Standard 4-Key LED', units: 1, price: 1999, compareAt: 2856, cost: 450 },
      { sku: 'ESL-4KEY-2', label: '2-Pack Office Bundle', units: 2, price: 3499, compareAt: 5712, cost: 860 },
    ],
    images: [
      'https://cdn.bettamax.com/prod/2026-07-28/sc08a1c742a584828a4e55f0c2288ca1bw.jpg_960x960q75.jpg_.avif',
      'https://cdn.bettamax.com/prod/2026-07-28/sa82c090936954a8aa4db5093e4dd5225n.jpg_960x960q75.jpg_.avif',
      'https://cdn.bettamax.com/prod/2026-07-28/s736bf1adb9e84efeac4e0c413659ca9ba.avif',
      'https://cdn.bettamax.com/prod/2026-07-28/s4ba1414a94754adda2235356e9056ee2b.avif',
    ],
  },
];

const CATALOG_SEED = [
  { slug: 'serpent-chain-choker', title: 'Serpent Chain Choker', price: 1999, compareAt: 3998, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-11-16/necklace-1.jpg' },
  { slug: '6-layer-67-surprise-box', title: '6-Layer 67 Surprise Box', price: 1999, compareAt: 3998, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-11-13/67-box-1.jpg' },
  { slug: 'magnetic-sensory-fidget-balls', title: 'Magnetic Sensory Fidget Balls', price: 1999, compareAt: 3998, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-10-29/magnetic-8pcs-purple.jpg' },
  { slug: 'mini-coin-bank-keychain', title: 'Mini Coin Bank Keychain', price: 1490, compareAt: 2500, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-10-28/coin-keychain-1.jpg' },
  { slug: 'fidget-roller-pistol-stress-toy', title: 'Fidget Roller Pistol Stress Toy', price: 2999, compareAt: 4999, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-10-24/fidget-1.webp' },
  { slug: 'st-benedict-cross-keychain', title: 'St Benedict Cross Keychain', price: 1900, compareAt: 3000, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-10-08/1N3Z2K-sbbde1702d8c442ba884b6bf12a3c3150l.jpg_960x960q75.jpg' },
  { slug: '6-layer-surprise-prank-box', title: '6-Layer Surprise Prank Box', price: 1999, compareAt: 3998, reviews: 5, img: 'https://cdn.bettamax.com/prod/2026-09-14/sa0e00e0f7df94165acbbe3aac815f71eh.jpg_960x960q75.jpg_.avif' },
  { slug: 'multi-layer-nesting-surprise-gift-box', title: 'Multi-Layer Nesting Surprise Gift Box', price: 1900, compareAt: 3000, reviews: 0, img: 'https://cdn.bettamax.com/prod/2026-09-13/sc6e0d094b8d445eea449dbfff9166ab37.jpg_960x960q75.jpg' },
  { slug: 'magnetic-sun-moon-stars-keychains', title: '3Pcs/set Fashion Magnetic Sun Moon Stars Keychains Best Friend Gifts', price: 2499, compareAt: 4164, reviews: 5, img: 'https://cdn.bettamax.com/prod/2026-09-11/s3f31c3f75d1e4a26bc6d2a1d79d968b3f.jpg_960x960q75.jpg_.avif' },
  { slug: 'novelty-boxing-husky-puppet', title: 'Novelty Boxing Husky Dog Puppet Interactive Pet Toy', price: 1900, compareAt: 3000, reviews: 3, img: 'https://cdn.bettamax.com/prod/2026-09-09/imgi_10_sb0d3dd15674243ff96cd59d49d828afa8.jpg_960x960q75.jpg_.png' },
  { slug: 'kid-kung-fu-animal-toy-husky', title: 'Kid Kung Fu Animal Toy Husky Glove Doll Game Plush Toy', price: 1900, compareAt: 3000, reviews: 5, img: 'https://cdn.bettamax.com/prod/2026-08-28/s36111734cf934664b5061b3893b664855.jpg_960x960q75.jpg_.avif' },
  { slug: 'funny-croaking-lizard-bundle', title: 'Funny Croaking Lizard Keychain Bundle Pack', price: 1599, compareAt: 3198, reviews: 5, img: 'https://cdn.bettamax.com/prod/2026-05-04/imgi_36_s6e9f0898f9674ce29300dd2e0d832b0d6.jpeg_960x960q75.jpeg_.png' },
];

const SAMPLE_REVIEWS = [
  { name: 'Olivia W.', text: 'Super cute and the croaking sound actually makes everyone laugh! The LED light is a great bonus and charging via USB is effortless.' },
  { name: 'Daniel K.', text: 'Bought the 2-pack so I could keep one on my backpack and one at my office desk. The click feel is genuinely addictive and helps me focus.' },
  { name: 'Michael T.', text: 'Arrived faster than expected and feels much sturdier than cheap keychains. Already ordered two more as gifts for my friends.' },
  { name: 'Hannah R.', text: 'Literally cannot stop clicking it during Zoom calls. Pocket-sized and super well made.' },
  { name: 'Lucas M.', text: 'My niece loves frogs and this became her favorite backpack charm instantly. Great quality!' },
  { name: 'Sophia B.', text: 'Crisp sound, bright light, and really fun to fidget with whenever I feel anxious.' },
];

async function main() {
  console.log('Seeding EseLic DTC database...');

  // 1. Admin & Demo Customer
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@eselic.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@2026!ChangeMe';
  const adminHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: UserRole.ADMIN },
    create: {
      email: adminEmail,
      name: 'EseLic Admin',
      passwordHash: adminHash,
      role: UserRole.ADMIN,
    },
  });

  const customerHash = await bcrypt.hash('Customer@2026!', 10);
  const demoCustomer = await prisma.user.upsert({
    where: { email: 'olivia@example.com' },
    update: {},
    create: {
      email: 'olivia@example.com',
      name: 'Olivia Wilson',
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
    },
  });

  // 2. Currencies (7 currencies from eselic-clone)
  const currencies = [
    { code: 'USD', symbol: '$', label: '$ - USD', rateFromUsd: 1 },
    { code: 'GBP', symbol: '£', label: '£ - GBP', rateFromUsd: 0.79 },
    { code: 'EUR', symbol: '€', label: '€ - EUR', rateFromUsd: 0.92 },
    { code: 'SEK', symbol: 'kr', label: 'kr - SEK', rateFromUsd: 10.6 },
    { code: 'CZK', symbol: 'Kč', label: 'Kč - CZK', rateFromUsd: 23.2 },
    { code: 'CAD', symbol: 'CA$', label: 'CA$ - CAD', rateFromUsd: 1.38 },
    { code: 'AUD', symbol: 'AU$', label: 'AU$ - AUD', rateFromUsd: 1.54 },
  ];
  for (const c of currencies) {
    await prisma.currency.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  // 3. Categories
  const catFidget = await prisma.category.upsert({
    where: { slug: 'fidget-keychains' },
    update: {},
    create: { slug: 'fidget-keychains', name: 'Fidget Keychains' },
  });
  const catNovelty = await prisma.category.upsert({
    where: { slug: 'novelty-gifts' },
    update: {},
    create: { slug: 'novelty-gifts', name: 'Novelty & Gifts' },
  });

  // 4. Best Sellers
  let firstVariantId = '';
  let duckVariantId = '';

  for (let i = 0; i < BEST_SELLERS_SEED.length; i++) {
    const p = BEST_SELLERS_SEED[i];
    const storyBlocks = [
      { title: 'Bring a Tiny Companion Everywhere', text: 'Clip it onto your keys, backpack, purse, or pencil case. Lightweight and durable so your favorite tactile fidget goes wherever life takes you.', img: p.images[0] },
      { title: 'A Little Fun, Anytime, Anywhere', text: 'Every press delivers an irresistibly crisp response paired with playful feedback that keeps restless hands calm and minds focused.', img: p.images[1] || p.images[0] },
      { title: 'Built for Everyday Carry & Focus', text: 'Crafted from durable materials engineered for thousands of clicks during work, study, or gaming.', img: p.images[2] || p.images[0] },
      { title: 'The Perfect Little Gift', text: 'Whether for birthdays, desk mates, students, or anyone who loves quirky mechanical clickers, it brings instant smiles out of the box.', img: p.images[3] || p.images[0] },
    ];

    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        title: p.title,
        tagline: p.tagline,
        isBestSeller: true,
        highlights: p.highlights,
        specs: DEFAULT_SPECS,
        storyBlocks,
        comparisonRows: DEFAULT_COMPARE,
        faqs: DEFAULT_FAQS,
        reviewCount: p.reviews,
        position: i,
      },
      create: {
        slug: p.slug,
        title: p.title,
        tagline: p.tagline,
        isBestSeller: true,
        categoryId: catFidget.id,
        highlights: p.highlights,
        specs: DEFAULT_SPECS,
        storyBlocks,
        comparisonRows: DEFAULT_COMPARE,
        faqs: DEFAULT_FAQS,
        ratingAvg: 5.0,
        reviewCount: p.reviews,
        position: i,
      },
    });

    await prisma.productMedia.deleteMany({ where: { productId: product.id } });
    await prisma.productMedia.createMany({
      data: p.images.map((url, idx) => ({
        productId: product.id,
        url,
        altText: p.title,
        position: idx,
      })),
    });

    for (let vIdx = 0; vIdx < p.variants.length; vIdx++) {
      const v = p.variants[vIdx];
      const variant = await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          label: v.label,
          unitsPerBundle: v.units,
          priceUsdCents: v.price,
          compareAtUsdCents: v.compareAt,
          costUsdCents: v.cost,
          position: vIdx,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          label: v.label,
          unitsPerBundle: v.units,
          priceUsdCents: v.price,
          compareAtUsdCents: v.compareAt,
          costUsdCents: v.cost,
          stockQty: 150,
          inventoryPolicy: vIdx === 0 ? InventoryPolicy.DENY : InventoryPolicy.CONTINUE_DROPSHIP,
          supplierSku: `SUP-${v.sku}`,
          position: vIdx,
        },
      });
      if (!firstVariantId) firstVariantId = variant.id;
      if (p.slug === 'keychain-decorative' && vIdx === 0) duckVariantId = variant.id;
    }

    const existingReviews = await prisma.review.count({ where: { productId: product.id } });
    if (existingReviews === 0) {
      await prisma.review.createMany({
        data: SAMPLE_REVIEWS.slice(0, Math.max(3, Math.min(p.reviews, SAMPLE_REVIEWS.length))).map((r) => ({
          productId: product.id,
          authorName: r.name,
          rating: 5,
          content: r.text,
          verified: true,
        })),
      });
    }
  }

  // 5. Catalog Products
  for (let i = 0; i < CATALOG_SEED.length; i++) {
    const c = CATALOG_SEED[i];
    const product = await prisma.product.upsert({
      where: { slug: c.slug },
      update: { title: c.title, reviewCount: c.reviews, position: 10 + i },
      create: {
        slug: c.slug,
        title: c.title,
        tagline: 'Playful sensory accessory & novelty gift curated by EseLic.',
        isBestSeller: false,
        categoryId: catNovelty.id,
        highlights: BEST_SELLERS_SEED[0].highlights,
        specs: DEFAULT_SPECS,
        storyBlocks: [
          { title: 'Designed for Everyday Joy', text: 'Compact, fun, and built to spark smiles wherever you go.', img: c.img },
        ],
        comparisonRows: DEFAULT_COMPARE,
        faqs: DEFAULT_FAQS,
        ratingAvg: 5.0,
        reviewCount: c.reviews,
        position: 10 + i,
      },
    });

    await prisma.productMedia.deleteMany({ where: { productId: product.id } });
    await prisma.productMedia.create({
      data: { productId: product.id, url: c.img, altText: c.title, position: 0 },
    });

    const baseSku = `ESL-CAT-${i + 1}`;
    const catVariants = [
      { sku: `${baseSku}-1`, label: 'Buy 1', units: 1, price: c.price, compareAt: c.compareAt },
      { sku: `${baseSku}-2`, label: 'Buy 2 (Save 15%)', units: 2, price: Math.round(c.price * 1.7), compareAt: c.compareAt * 2 },
      { sku: `${baseSku}-3`, label: 'Buy 3 (Best Value)', units: 3, price: Math.round(c.price * 2.3), compareAt: c.compareAt * 3 },
    ];
    for (let vIdx = 0; vIdx < catVariants.length; vIdx++) {
      const v = catVariants[vIdx];
      await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: { priceUsdCents: v.price, compareAtUsdCents: v.compareAt },
        create: {
          productId: product.id,
          sku: v.sku,
          label: v.label,
          unitsPerBundle: v.units,
          priceUsdCents: v.price,
          compareAtUsdCents: v.compareAt,
          costUsdCents: Math.round(v.price * 0.25),
          stockQty: 80,
          inventoryPolicy: InventoryPolicy.CONTINUE_DROPSHIP,
          supplierSku: `SUP-${v.sku}`,
          position: vIdx,
        },
      });
    }
  }

  // 6. Discounts
  const discounts = [
    { code: 'SAVE10', description: '10% off your order', type: DiscountType.PERCENT, value: 10, minSubtotalCents: 0 },
    { code: 'ESELIC10', description: '10% VIP discount', type: DiscountType.PERCENT, value: 10, minSubtotalCents: 0 },
    { code: 'WELCOME', description: '10% off welcome offer', type: DiscountType.PERCENT, value: 10, minSubtotalCents: 0 },
    { code: 'FREESHIP', description: 'Free worldwide shipping', type: DiscountType.FREE_SHIPPING, value: 0, minSubtotalCents: 0 },
  ];
  for (const d of discounts) {
    await prisma.discount.upsert({ where: { code: d.code }, update: d, create: d });
  }

  // 7. Shipping Zones & Rates
  const zoneCount = await prisma.shippingZone.count();
  if (zoneCount === 0) {
    await prisma.shippingZone.create({
      data: {
        name: 'United States',
        countries: ['US'],
        rates: {
          create: [
            { name: 'Standard Tracked Shipping', priceUsdCents: 499, freeAboveUsdCents: 3500, estimatedMinDays: 5, estimatedMaxDays: 10, isDefault: true },
            { name: 'Express Priority Insured', priceUsdCents: 999, estimatedMinDays: 3, estimatedMaxDays: 6, isDefault: false },
          ],
        },
      },
    });
    await prisma.shippingZone.create({
      data: {
        name: 'Europe, UK, Canada & Australia',
        countries: ['GB', 'CA', 'AU', 'DE', 'FR', 'SE', 'CZ'],
        rates: {
          create: [
            { name: 'International Tracked Shipping', priceUsdCents: 499, freeAboveUsdCents: 4000, estimatedMinDays: 7, estimatedMaxDays: 14, isDefault: true },
          ],
        },
      },
    });
    await prisma.shippingZone.create({
      data: {
        name: 'Rest of World',
        countries: ['*'],
        rates: {
          create: [
            { name: 'Worldwide Tracked Shipping', priceUsdCents: 699, freeAboveUsdCents: 5000, estimatedMinDays: 10, estimatedMaxDays: 18, isDefault: true },
          ],
        },
      },
    });
  }

  // 8. Flexible Regional Tax Rules (Stripe Tax toggleable via ENABLE_STRIPE_TAX)
  const taxRules = [
    { countryCode: 'US', stateCode: 'CA', name: 'California Sales Tax', ratePercent: 7.25 },
    { countryCode: 'US', stateCode: 'NY', name: 'New York Sales Tax', ratePercent: 8.0 },
    { countryCode: 'US', stateCode: 'TX', name: 'Texas Sales Tax', ratePercent: 6.25 },
    { countryCode: 'GB', stateCode: '', name: 'UK VAT (Included)', ratePercent: 0, isInclusive: true },
    { countryCode: '*', stateCode: '', name: 'Default International Tax', ratePercent: 0 },
  ];
  for (const t of taxRules) {
    await prisma.taxRule.upsert({
      where: { countryCode_stateCode: { countryCode: t.countryCode, stateCode: t.stateCode } },
      update: { name: t.name, ratePercent: t.ratePercent, isInclusive: t.isInclusive ?? false },
      create: {
        countryCode: t.countryCode,
        stateCode: t.stateCode,
        name: t.name,
        ratePercent: t.ratePercent,
        isInclusive: t.isInclusive ?? false,
      },
    });
  }

  // 9. CMS Sections & Policies
  const cmsEntries = [
    {
      key: 'announcement_bar',
      title: 'Announcement Bar',
      content: { text: 'Welcome to our store — Free Worldwide Shipping on orders $35+', enabled: true },
    },
    {
      key: 'hero_banners',
      title: 'Hero Banners',
      content: [
        {
          src: 'https://cdn.bettamax.com/prod/2026-07-06/b8a3ed53-027d-470e-ad53-fe2e00ba12b6.png',
          alt: "The Most Satisfying Click You'll Ever Carry — Frog Mechanical Switch Fidget Keychain",
          href: '/products/keycap-fidgets-toy',
        },
        {
          src: 'https://cdn.bettamax.com/prod/2026-07-27/chatgptimage16_33_3227thg72026.png',
          alt: 'Crisp Tactile Feedback — Seagull Mechanical Switch Fidget Keychain',
          href: '/products/switch-fidget',
        },
      ],
    },
    {
      key: 'homepage_video',
      title: 'Why You Will Love It Video',
      content: {
        youtubeId: 'C4vK48SLzFI',
        poster: 'https://i.ytimg.com/vi/C4vK48SLzFI/maxresdefault.jpg',
      },
    },
  ];
  for (const section of cmsEntries) {
    await prisma.cmsSection.upsert({
      where: { key: section.key },
      update: section,
      create: section,
    });
  }

  const policies = [
    {
      slug: 'refund',
      title: 'Return & Refund Policy',
      content:
        'We offer a hassle-free 30-day return and refund guarantee on all EseLic products. If you are not completely satisfied with your order, reach out to support@beejuns.com within 30 days of delivery. Defective, damaged, or incorrect items qualify for a free replacement or full refund processed within 5-10 business days.',
    },
    {
      slug: 'privacy',
      title: 'Privacy Policy',
      content:
        'Betta Ecom ("EseLic") respects your privacy and protects all personal information collected while browsing or purchasing from our storefront. We only collect information needed to fulfill orders, provide tracking updates, and assist with customer support requests.',
    },
    {
      slug: 'shipping',
      title: 'Shipping Policy',
      content:
        'We ship worldwide! Orders are typically processed within 1-3 business days before dispatch. Estimated delivery: United States 5-10 business days; Europe, UK, Canada & Australia 7-14 business days; Rest of World 10-18 business days.',
    },
    {
      slug: 'terms',
      title: 'Term Of Service',
      content:
        'By accessing and placing an order on EseLic, operated by Betta Ecom (30 N Gould St Ste R, Sheridan, WY, 82801, US), you agree to abide by our standard terms of purchase, pricing, and return guidelines.',
    },
  ];
  for (const pol of policies) {
    await prisma.policyPage.upsert({ where: { slug: pol.slug }, update: pol, create: pol });
  }

  // 10. Upsell Rule (Checkout Order Bump)
  if (duckVariantId) {
    const upsellCount = await prisma.upsellRule.count();
    if (upsellCount === 0) {
      await prisma.upsellRule.create({
        data: {
          placement: UpsellPlacement.CHECKOUT_BUMP,
          headline: 'Add 1x Duck Click Keychain for 25% OFF!',
          description: 'Most customers add a second fidget as a gift. Ships together with zero extra shipping fee.',
          offerVariantId: duckVariantId,
          discountPercent: 25,
          isActive: true,
          priority: 1,
        },
      });
    }
  }

  // 11. Sample Order for Order Tracking demo (#ESL-202688)
  const existingOrder = await prisma.order.findUnique({ where: { orderNumber: 'ESL-202688' } });
  if (!existingOrder && firstVariantId) {
    const order = await prisma.order.create({
      data: {
        orderNumber: 'ESL-202688',
        userId: demoCustomer.id,
        guestEmail: 'olivia@example.com',
        phone: '+1 702-555-0192',
        shippingAddress: {
          firstName: 'Olivia',
          lastName: 'Wilson',
          address1: '742 Evergreen Terrace',
          city: 'Los Angeles',
          state: 'CA',
          zip: '90001',
          country: 'US',
        },
        billingAddress: {
          firstName: 'Olivia',
          lastName: 'Wilson',
          address1: '742 Evergreen Terrace',
          city: 'Los Angeles',
          state: 'CA',
          zip: '90001',
          country: 'US',
        },
        currencyCode: 'USD',
        fxRateSnapshot: 1,
        subtotalUsdCents: 2599,
        discountUsdCents: 260,
        shippingUsdCents: 499,
        taxUsdCents: 0,
        totalUsdCents: 2838,
        totalDisplayCents: 2838,
        discountCode: 'SAVE10',
        financialStatus: 'PAID',
        fulfillmentStatus: 'SHIPPED',
        items: {
          create: [
            {
              variantId: firstVariantId,
              skuSnapshot: 'ESL-FROG-2',
              titleSnapshot: 'Rechargeable Croaking Frog Keychain With LED Light Realistic Sound Funny Fidget',
              variantLabelSnapshot: 'Buy 2 (Yellow Only)',
              imageSnapshot: 'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-3.png',
              qty: 1,
              unitsPerBundle: 2,
              unitPriceUsdCents: 2599,
              compareAtUsdCents: 6497,
              costUsdCents: 650,
            },
          ],
        },
        shipments: {
          create: {
            supplierName: 'Betta Fulfillment Hub',
            carrierCode: 'USPS',
            trackingNumber: '9400111899223344556677',
            trackingUrl: 'https://t.17track.net/en#nums=9400111899223344556677',
            status: ShipmentStatus.IN_TRANSIT,
            estimatedDeliveryAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
            events: {
              create: [
                {
                  status: 'LABEL_CREATED',
                  location: 'Shenzhen Fulfillment Center',
                  description: 'Order packed and shipping label created.',
                  occurredAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
                },
                {
                  status: 'IN_TRANSIT',
                  location: 'Los Angeles International Distribution Center, US',
                  description: 'Arrived at US customs facility and cleared for domestic transit.',
                  occurredAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
                },
              ],
            },
          },
        },
      },
    });
    console.log('Seeded demo order:', order.orderNumber);
  }

  // 12. Realistic 20-Day DTC Order History, Support Tickets & Subscribers (Idempotent)
  const seededVariants = await prisma.productVariant.findMany({
    where: { sku: { in: ['ESL-FROG-2', 'ESL-FROG-3', 'ESL-SEAGULL-2', 'ESL-LIZARD-2', 'ESL-KEYCAP-2', 'ESL-DUCK-1', 'ESL-4KEY-1'] } },
    include: { product: { include: { media: { take: 1, orderBy: { position: 'asc' } } } } },
  });
  const bySku = new Map(seededVariants.map((v) => [v.sku, v]));

  // Set one strict variant low-stock so Action Center highlights a real alert
  await prisma.productVariant.updateMany({
    where: { sku: 'ESL-SEAGULL-1' },
    data: { stockQty: 14, inventoryPolicy: InventoryPolicy.DENY },
  });

  const demoOrderSpecs: Array<{
    num: string;
    daysAgo: number;
    email: string;
    city: string;
    country: string;
    currency: string;
    fx: number;
    sku: string;
    qty: number;
    method: PaymentMethodType;
    provider: PaymentProvider;
    fulfillment: FulfillmentStatus;
  }> = [
    { num: 'ESL-260101', daysAgo: 19, email: 'emma.clark@example.com', city: 'Austin', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-FROG-2', qty: 1, method: PaymentMethodType.CARD, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.DELIVERED },
    { num: 'ESL-260102', daysAgo: 17, email: 'liam.taylor@example.co.uk', city: 'London', country: 'GB', currency: 'GBP', fx: 0.79, sku: 'ESL-SEAGULL-2', qty: 1, method: PaymentMethodType.APPLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.DELIVERED },
    { num: 'ESL-260103', daysAgo: 15, email: 'claire.dubois@example.fr', city: 'Paris', country: 'FR', currency: 'EUR', fx: 0.92, sku: 'ESL-LIZARD-2', qty: 1, method: PaymentMethodType.PAYPAL, provider: PaymentProvider.PAYPAL, fulfillment: FulfillmentStatus.DELIVERED },
    { num: 'ESL-260104', daysAgo: 13, email: 'noah.miller@example.com', city: 'Seattle', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-FROG-3', qty: 1, method: PaymentMethodType.APPLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.DELIVERED },
    { num: 'ESL-260105', daysAgo: 12, email: 'sophia.chen@example.ca', city: 'Toronto', country: 'CA', currency: 'CAD', fx: 1.38, sku: 'ESL-KEYCAP-2', qty: 2, method: PaymentMethodType.CARD, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.DELIVERED },
    { num: 'ESL-260106', daysAgo: 10, email: 'jack.wilson@example.au', city: 'Sydney', country: 'AU', currency: 'AUD', fx: 1.54, sku: 'ESL-SEAGULL-2', qty: 1, method: PaymentMethodType.GOOGLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.DELIVERED },
    { num: 'ESL-260107', daysAgo: 9, email: 'ava.martinez@example.com', city: 'Miami', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-4KEY-1', qty: 2, method: PaymentMethodType.PAYPAL, provider: PaymentProvider.PAYPAL, fulfillment: FulfillmentStatus.SHIPPED },
    { num: 'ESL-260108', daysAgo: 8, email: 'lucas.berg@example.de', city: 'Berlin', country: 'DE', currency: 'EUR', fx: 0.92, sku: 'ESL-FROG-2', qty: 2, method: PaymentMethodType.CARD, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.SHIPPED },
    { num: 'ESL-260109', daysAgo: 6, email: 'mia.patel@example.co.uk', city: 'Manchester', country: 'GB', currency: 'GBP', fx: 0.79, sku: 'ESL-LIZARD-2', qty: 1, method: PaymentMethodType.APPLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.SHIPPED },
    { num: 'ESL-260110', daysAgo: 5, email: 'ethan.brooks@example.com', city: 'Denver', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-FROG-3', qty: 1, method: PaymentMethodType.CARD, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.SHIPPED },
    { num: 'ESL-260111', daysAgo: 4, email: 'chloe.nguyen@example.com', city: 'San Jose', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-KEYCAP-2', qty: 2, method: PaymentMethodType.APPLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.SHIPPED },
    { num: 'ESL-260112', daysAgo: 3, email: 'oliver.grant@example.ca', city: 'Vancouver', country: 'CA', currency: 'CAD', fx: 1.38, sku: 'ESL-SEAGULL-2', qty: 2, method: PaymentMethodType.PAYPAL, provider: PaymentProvider.PAYPAL, fulfillment: FulfillmentStatus.PROCESSING },
    { num: 'ESL-260113', daysAgo: 2, email: 'hannah.reed@example.com', city: 'New York', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-FROG-3', qty: 2, method: PaymentMethodType.APPLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.PROCESSING },
    { num: 'ESL-260114', daysAgo: 1, email: 'benjamin.lee@example.com', city: 'Chicago', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-4KEY-1', qty: 2, method: PaymentMethodType.CARD, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.PROCESSING },
    { num: 'ESL-260115', daysAgo: 0, email: 'zoe.bennett@example.au', city: 'Melbourne', country: 'AU', currency: 'AUD', fx: 1.54, sku: 'ESL-FROG-2', qty: 2, method: PaymentMethodType.GOOGLE_PAY, provider: PaymentProvider.STRIPE, fulfillment: FulfillmentStatus.PROCESSING },
    { num: 'ESL-260116', daysAgo: 0, email: 'daniel.kim@example.com', city: 'San Francisco', country: 'US', currency: 'USD', fx: 1, sku: 'ESL-SEAGULL-2', qty: 2, method: PaymentMethodType.PAYPAL, provider: PaymentProvider.PAYPAL, fulfillment: FulfillmentStatus.PROCESSING },
  ];

  for (const spec of demoOrderSpecs) {
    const exists = await prisma.order.findUnique({ where: { orderNumber: spec.num } });
    const variant = bySku.get(spec.sku);
    if (exists || !variant) continue;

    const createdAt = new Date(Date.now() - spec.daysAgo * 24 * 60 * 60 * 1000);
    const subtotal = variant.priceUsdCents * spec.qty;
    const shipping = subtotal >= 3500 ? 0 : 499;
    const total = subtotal + shipping;
    const displayTotal = Math.round(total * spec.fx);

    await prisma.order.create({
      data: {
        orderNumber: spec.num,
        guestEmail: spec.email,
        shippingAddress: {
          firstName: spec.email.split('.')[0],
          lastName: 'Customer',
          address1: '120 Market St',
          city: spec.city,
          state: spec.country === 'US' ? 'CA' : '',
          zip: '94105',
          country: spec.country,
        },
        billingAddress: {
          firstName: spec.email.split('.')[0],
          lastName: 'Customer',
          address1: '120 Market St',
          city: spec.city,
          state: spec.country === 'US' ? 'CA' : '',
          zip: '94105',
          country: spec.country,
        },
        currencyCode: spec.currency,
        fxRateSnapshot: spec.fx,
        subtotalUsdCents: subtotal,
        discountUsdCents: 0,
        shippingUsdCents: shipping,
        taxUsdCents: 0,
        totalUsdCents: total,
        totalDisplayCents: displayTotal,
        financialStatus: FinancialStatus.PAID,
        fulfillmentStatus: spec.fulfillment,
        createdAt,
        items: {
          create: [
            {
              productId: variant.productId,
              variantId: variant.id,
              skuSnapshot: variant.sku,
              titleSnapshot: variant.product.title,
              variantLabelSnapshot: variant.label,
              imageSnapshot: variant.product.media[0]?.url || null,
              qty: spec.qty,
              unitsPerBundle: variant.unitsPerBundle,
              unitPriceUsdCents: variant.priceUsdCents,
              compareAtUsdCents: variant.compareAtUsdCents,
              costUsdCents: variant.costUsdCents,
            },
          ],
        },
        payments: {
          create: {
            provider: spec.provider,
            providerPaymentId: `seed_pay_${spec.num}`,
            methodType: spec.method,
            amountCents: displayTotal,
            currencyCode: spec.currency,
            status: 'SUCCEEDED',
            idempotencyKey: `seed-idemp-${spec.num}`,
            createdAt,
          },
        },
      },
    });
  }

  // Demo Support Tickets & Newsletter Subscribers
  const demoTickets = [
    {
      ticketNumber: 'TKT-882401',
      email: 'hannah.reed@example.com',
      customerName: 'Hannah Reed',
      category: TicketCategory.TRACKING,
      body: 'Hi team! Could you let me know when my 2x Frog 3-pack bundle will ship?',
    },
    {
      ticketNumber: 'TKT-882402',
      email: 'oliver.grant@example.ca',
      customerName: 'Oliver Grant',
      category: TicketCategory.CANCEL_CHANGE,
      body: 'Can I switch one Seagull clicker to the Green Lizard keychain before dispatch?',
    },
  ];
  for (const t of demoTickets) {
    const found = await prisma.supportTicket.findUnique({ where: { ticketNumber: t.ticketNumber } });
    if (!found) {
      await prisma.supportTicket.create({
        data: {
          ticketNumber: t.ticketNumber,
          email: t.email,
          customerName: t.customerName,
          category: t.category,
          messages: { create: { senderType: 'CUSTOMER', body: t.body } },
        },
      });
    }
  }

  const demoSubs = [
    'emma.clark@example.com',
    'noah.miller@example.com',
    'sophia.chen@example.ca',
    'mia.patel@example.co.uk',
    'chloe.nguyen@example.com',
    'daniel.kim@example.com',
  ];
  for (const subEmail of demoSubs) {
    await prisma.newsletterSubscriber.upsert({
      where: { email: subEmail },
      update: {},
      create: { email: subEmail, source: 'FOOTER', status: 'SUBSCRIBED' },
    });
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
