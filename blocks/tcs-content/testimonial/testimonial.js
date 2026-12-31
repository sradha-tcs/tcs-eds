const FIELD_CLASSES = {
  eyebrow: 'testimonial-eyebrow',
  testimonialcontent: 'testimonial-quote',
  authorname: 'testimonial-author',
  authorimage: 'testimonial-image',
  authorimagealt: 'testimonial-image-alt',
  designationlocation: 'testimonial-designation',
};

/**
 * Decorates authored key-value rows without replacing their content.
 * @param {Element} block The testimonial block
 */
export default function decorate(block) {
  [...block.children].forEach((row) => {
    if (row.children.length !== 2) return;
    const key = row.firstElementChild.textContent.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!Object.hasOwn(FIELD_CLASSES, key)) return;
    const fieldClass = FIELD_CLASSES[key];
    row.classList.add('testimonial-field', fieldClass);
  });
}
