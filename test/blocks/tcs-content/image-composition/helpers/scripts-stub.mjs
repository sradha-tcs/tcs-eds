/*
 * Stand-in for scripts/scripts.js in the image-composition DOM test: importing the
 * real file runs the whole page load (loadPage). It holds only the helpers the block
 * imports, copied unchanged from scripts/scripts.js; keep them in step.
 */

export function isEditor() {
  return !!document.querySelector('[data-aue-resource]');
}

export function moveAttributes(from, to, attributes) {
  if (!attributes) {
    // eslint-disable-next-line no-param-reassign
    attributes = [...from.attributes].map(({ nodeName }) => nodeName);
  }
  attributes.forEach((attr) => {
    const value = from.getAttribute(attr);
    if (value) {
      to?.setAttribute(attr, value);
      from.removeAttribute(attr);
    }
  });
}

export function moveInstrumentation(from, to) {
  moveAttributes(
    from,
    to,
    [...from.attributes]
      .map(({ nodeName }) => nodeName)
      .filter((attr) => attr.startsWith('data-aue-') || attr.startsWith('data-richtext-')),
  );
}
