/**
 * Contact Card, a site component (Text with `fd:viewType: contact-card`; properties
 * `contactName`, `emails`, `phones` comma separated, `showWhen`): a regional contact with
 * mailto: / tel: links. Show when dropdown value equals is the form's Show only if
 * (tcs-conditions.js reads `showWhen`).
 */
import { propOf, t, telHref } from '../../tcs-utils.js';

/** An email address as the card links it (name@domain.tld, no spaces or brackets). */
export const EMAIL = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/;

/**
 * The items of a comma separated list, trimmed, empty items left out.
 * @param {string} value
 * @returns {string[]}
 */
export function listOf(value) {
  return String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
}

function linkItem(href, text) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = href;
  link.textContent = text;
  item.append(link);
  return item;
}

/**
 * @param {HTMLElement} element The field wrapper
 * @param {object} fd The field definition
 */
export default function decorate(element, fd) {
  const name = String(propOf(fd, 'contactName') ?? '').trim();
  const emails = listOf(propOf(fd, 'emails')).filter((email) => EMAIL.test(email));
  const phones = listOf(propOf(fd, 'phones')).filter((phone) => telHref(phone));
  const card = document.createElement('div');
  card.className = 'contact-card';
  card.setAttribute('role', 'group');
  card.setAttribute('aria-label', name ? `${t('contactDetails')}: ${name}` : t('contactDetails'));
  if (name) {
    const heading = document.createElement('p');
    heading.className = 'contact-card-name';
    heading.textContent = name;
    card.append(heading);
  }
  const links = document.createElement('ul');
  links.className = 'contact-card-links';
  emails.forEach((email) => links.append(linkItem(`mailto:${email}`, email)));
  phones.forEach((phone) => links.append(linkItem(telHref(phone), phone)));
  if (links.children.length) card.append(links);
  element.classList.add('contact-card-wrapper');
  element.replaceChildren(card);
  return element;
}
