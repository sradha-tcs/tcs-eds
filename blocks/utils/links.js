// eslint-disable-next-line import/prefer-default-export
export function isSafeUrl(url) {
  if (!url) return false;
  try {
    const urlObj = new URL(url, window.location.href);
    const isSameOrigin = urlObj.origin === window.location.origin;
    const isRelative = url.startsWith('/') || url.startsWith('./') || url.startsWith('../');
    return isSameOrigin || isRelative || url.startsWith('#');
  } catch (e) {
    return false;
  }
}
