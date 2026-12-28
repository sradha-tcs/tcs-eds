import { getMetadata } from '../../../scripts/aem.js';
import { loadFragment } from '../../tcs-containers/fragment/fragment.js';

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  // A Footer in a fragment (for example on the footer page itself) would load the footer
  // fragment inside itself again and again. Fragments are decorated before they are
  // attached to the page, so a detached Footer renders nothing.
  if (!block.isConnected) return;

  // load footer as fragment
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta ? new URL(footerMeta, window.location).pathname : '/references/footer-references/footer';
  const fragment = await loadFragment(footerPath);
  if (!fragment) return;

  // decorate footer DOM
  block.textContent = '';
  const footer = document.createElement('div');
  while (fragment.firstElementChild) footer.append(fragment.firstElementChild);

  block.append(footer);
}
