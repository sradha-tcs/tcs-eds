export const TITLE_TYPES = new Set([
  'h2', 'h3', 'h4', 'h5', 'h6', 'display1', 'display2', 'display3',
  'body1', 'body2', 'body3',
]);

export function normalizeKey(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function normalizeTitleType(value) {
  return TITLE_TYPES.has(String(value || '').trim()) ? String(value).trim() : 'h2';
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
