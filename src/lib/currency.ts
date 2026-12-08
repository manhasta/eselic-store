export interface CurrencyInfo {
  code: string;
  symbol: string;
  label: string;
  rateFromUsd: number;
}

export const DEFAULT_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', symbol: '$', label: '$ - USD', rateFromUsd: 1 },
  { code: 'GBP', symbol: '£', label: '£ - GBP', rateFromUsd: 0.79 },
  { code: 'EUR', symbol: '€', label: '€ - EUR', rateFromUsd: 0.92 },
  { code: 'SEK', symbol: 'kr', label: 'kr - SEK', rateFromUsd: 10.6 },
  { code: 'CZK', symbol: 'Kč', label: 'Kč - CZK', rateFromUsd: 23.2 },
  { code: 'CAD', symbol: 'CA$', label: 'CA$ - CAD', rateFromUsd: 1.38 },
  { code: 'AUD', symbol: 'AU$', label: 'AU$ - AUD', rateFromUsd: 1.54 },
];

export function getCurrencyByCode(code: string, list: CurrencyInfo[] = DEFAULT_CURRENCIES): CurrencyInfo {
  return list.find((c) => c.code === code) ?? list[0];
}

export function convertUsdCentsToDisplayCents(usdCents: number, rateFromUsd: number): number {
  return Math.round(usdCents * rateFromUsd);
}

export function formatMoneyFromUsdCents(usdCents: number, currency: CurrencyInfo): string {
  const converted = (usdCents / 100) * currency.rateFromUsd;
  const formatted = Number.isInteger(converted)
    ? converted.toString()
    : converted.toFixed(2).replace(/\.00$/, '');
  if (currency.code === 'SEK' || currency.code === 'CZK') {
    return `${formatted} ${currency.symbol}`;
  }
  return `${currency.symbol}${formatted}`;
}

export function formatUsdCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function getProxyFallbackUrl(directUrl: string, width = 1200): string {
  return `https://eselic.us/api/proxy-fastimage?source=${encodeURIComponent(directUrl)}&width=${width}&quality=80`;
}
