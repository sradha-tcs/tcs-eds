let counter = 0;

// eslint-disable-next-line import/prefer-default-export
export function uniqueId(prefix = 'id') {
  counter += 1;
  return `${prefix}-${counter}-${Date.now()}`;
}
