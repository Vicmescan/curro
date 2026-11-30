import { fold } from '@/lib/text';

const CURRENCY_SYMBOLS: Record<string, string> = { EUR: '€', USD: '$', GBP: '£', CHF: 'CHF' };

const PERIODS: Record<string, string> = {
  yearly: '/año',
  annual: '/año',
  'per-year-salary': '/año',
  monthly: '/mes',
  'per-month-salary': '/mes',
  hourly: '/h',
  'per-hour-wage': '/h',
};

/** "60.000 – 75.000 €/año". Devuelve `undefined` si no hay cifras. */
export function formatSalaryRange(
  min: number | null | undefined,
  max: number | null | undefined,
  currency?: string | null,
  period?: string | null,
): string | undefined {
  if (!min && !max) return undefined;
  // Céntimos solo en importes pequeños (por hora): 21,93 €/h pero 65.000 €/año.
  const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: n < 1000 ? 2 : 0 });
  const amount = min && max && min !== max ? `${fmt(min)} – ${fmt(max)}` : fmt((min || max)!);
  const symbol = currency ? (CURRENCY_SYMBOLS[currency] ?? currency) : '';
  const unit = period ? (PERIODS[period] ?? '') : '';
  return `${amount} ${symbol}${unit}`.trim();
}

/** Etiqueta para ofertas 100 % remotas a partir de los países admitidos. */
export function remoteLabel(countries: string[]): string {
  const list = countries.map((c) => c.trim()).filter(Boolean);
  if (list.length === 0) return 'Remoto · cualquier lugar';
  if (list.length === 1) return `Remoto · ${list[0]}`;
  const hasGermany = list.some((c) => ['germany', 'deutschland'].includes(fold(c)));
  return hasGermany ? `Remoto · Alemania y ${list.length - 1} países más` : `Remoto · ${list.length} países`;
}
