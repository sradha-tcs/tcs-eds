/*
 * Corporate Actions settings, dates and pagination helpers. Pure (no DOM), so
 * Node can import them for unit tests.
 */

export const TITLE_TYPES = new Set([
  'heading1', 'h2', 'h3', 'h4', 'h5', 'h6', 'display1', 'display2', 'display3',
  'body1', 'body2', 'body3',
]);

// tcs.com (investor-relations/view-all-corporate-actions) shows 10 documents a page
export const DEFAULT_ITEMS_PER_PAGE = 10;
export const ITEMS_PER_PAGE = [10, 15, 20, 25];

// the Year panel shows this many years until More is chosen, as on tcs.com
export const VISIBLE_YEARS = 5;

export function normalizeKey(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function normalizeTitleType(value) {
  return TITLE_TYPES.has(String(value || '').trim()) ? String(value).trim() : 'h2';
}

/**
 * The heading element of a title type: h2-h6 as chosen; Heading 1 style,
 * Display and Body styles are an h2 (the page has its own h1).
 * @param {string} titleType a TITLE_TYPES entry
 * @returns {string} h2-h6
 */
export function headingTag(titleType) {
  return ['h2', 'h3', 'h4', 'h5', 'h6'].includes(titleType) ? titleType : 'h2';
}

export function safeHttpUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(String(value), window.location.href);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : '';
  } catch (error) {
    return '';
  }
}

/**
 * Documents per page: an ITEMS_PER_PAGE entry, 0 for All (no pagination), or
 * the default for an empty or unknown value.
 * @param {string} value the authored Items per page
 * @returns {number}
 */
export function normalizeItemsPerPage(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (text === 'all') return 0;
  const number = Number.parseInt(text, 10);
  return ITEMS_PER_PAGE.includes(number) ? number : DEFAULT_ITEMS_PER_PAGE;
}

/**
 * The calendar date of an authored Date: the date part of an ISO value
 * (2026-08-17 or 2026-08-17T00:00:00.000Z, as Universal Editor saves it),
 * otherwise any date the browser can read, in UTC, so the day never shifts
 * with the visitor's time zone.
 * @param {string} value the authored Date
 * @returns {{ year: number, month: number, day: number }|null} month 1-12
 */
export function parseDate(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) {
    const [year, month, day] = iso.slice(1).map(Number);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) return { year, month, day };
    return null;
  }
  const time = Date.parse(text);
  if (Number.isNaN(time)) return null;
  const date = new Date(time);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

const monthFormat = (locale, month, style) => {
  const date = new Date(Date.UTC(2000, month - 1, 1));
  try {
    return new Intl.DateTimeFormat(locale || 'en', { month: style, timeZone: 'UTC' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en', { month: style, timeZone: 'UTC' }).format(date);
  }
};

/**
 * A date as in the Figma design, day month year: "17 Aug 2026" (the month
 * abbreviated in the page language).
 * @param {{ year: number, month: number, day: number }} date
 * @param {string} [locale] the page language
 * @returns {string}
 */
export function formatDate({ year, month, day }, locale) {
  return `${String(day).padStart(2, '0')} ${monthFormat(locale, month, 'short')} ${year}`;
}

/**
 * Newest first, as on tcs.com: by date, then by year for items without a
 * date (after dated items of the same year); equal items keep their order.
 * @param {{ year: string, date: Object|null }} a an item
 * @param {{ year: string, date: Object|null }} b an item
 * @returns {number} for Array.prototype.sort
 */
export function compareNewestFirst(a, b) {
  const key = ({ year, date }) => (date
    ? [date.year, date.month, date.day]
    : [Number.parseInt(year, 10) || 0, 0, 0]);
  const [first, second] = [key(a), key(b)];
  const index = first.findIndex((part, position) => part !== second[position]);
  return index < 0 ? 0 : second[index] - first[index];
}

/**
 * The page buttons to show: every page up to 7 pages, otherwise the first,
 * the last and the current one with its neighbours, with "gap" between.
 * @param {number} current the current page (1-based)
 * @param {number} total the number of pages
 * @returns {Array<number|'gap'>}
 */
export function pageWindow(current, total) {
  if (total <= 7) return Array.from({ length: Math.max(total, 0) }, (_, index) => index + 1);
  const pages = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);
  return pages.flatMap((page, index) => (index && page - pages[index - 1] > 1 ? ['gap', page] : [page]));
}
