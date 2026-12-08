'use client';

import React, { useEffect, useState } from 'react';

interface PolicyItem {
  slug: string;
  title: string;
  content: string;
}

const TAB_ORDER = ['refund', 'privacy', 'shipping', 'terms'];

export function PoliciesClient({ policies }: { policies: PolicyItem[] }) {
  const [active, setActive] = useState('refund');

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (TAB_ORDER.includes(hash)) setActive(hash);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const ordered = TAB_ORDER.map((slug) => policies.find((p) => p.slug === slug)).filter(
    Boolean
  ) as PolicyItem[];

  return (
    <section className="policy-page">
      <div className="policy-tabs" role="tablist">
        {ordered.map((p) => (
          <button
            key={p.slug}
            type="button"
            className={`policy-tab ${active === p.slug ? 'is-active' : ''}`}
            onClick={() => {
              window.location.hash = p.slug;
              setActive(p.slug);
            }}
          >
            {p.title}
          </button>
        ))}
      </div>

      {ordered.map((p) => (
        <article key={p.slug} className={`policy-panel ${active === p.slug ? 'is-active' : ''}`}>
          <h2>{p.title}</h2>
          <p className="whitespace-pre-line">{p.content}</p>
        </article>
      ))}
    </section>
  );
}
