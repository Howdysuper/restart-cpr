/**
 * format.ts
 * Purpose: one place that turns numbers into on-screen text, in the learner's language,
 * so the UI can never show "NaN" or "0.30000000000000004". Units always travel with
 * numbers (playbook §12 microcopy rules).
 */

const cache = new Map<string, Intl.NumberFormat>();

/**
 * Format a number with a fixed number of decimals; a dash when it is missing.
 * @param value   the number (null/NaN/Infinity → "–")
 * @param digits  decimals to show
 * @param lang    'en' or 'es'
 */
export function formatNumber(value: number | null | undefined, digits = 0, lang = 'en'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  const key = `${lang}:${digits}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(lang === 'es' ? 'es' : 'en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    cache.set(key, f);
  }
  return f.format(value);
}
