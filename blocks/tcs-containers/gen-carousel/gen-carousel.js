import { createButton, decorateButton } from '../../decorators/button-decorator.js';
import { createIconButton } from '../../decorators/icon-button-decorator.js';
import { pushComponentEvent } from '../../utils/analytics.js';
import {
  isAuthor, isEditing, prefersReducedMotion, scrollBehavior,
} from '../../utils/environment.js';
import { isSafeUrl } from '../../utils/links.js';
import { pauseMedia } from '../../utils/media.js';
import { watchVisibility } from '../../utils/viewport.js';
import { uniqueId } from '../../utils/ids.js';
import { getPlaceholders } from '../../utils/placeholders.js';
import {
  STICKY_SCROLL, STICKY_SCROLL_MEDIA, scrollDrivenAllowed, slideScrollTop, slidesFit, stepIndex,
} from './gen-carousel-scroll.js';
import {
  ARROW_STYLES, controlsExtras, controlsLayout, readArrowStyle, readNavigationStyle,
} from './gen-carousel-controls.js';
import { CTA_STYLES, INTRO_KEYS, readIntro } from './gen-carousel-intro.js';

const DEFAULT_INTERVAL = 5; // seconds
const MIN_INTERVAL = 2; // seconds
const MAX_INTERVAL = 30; // seconds

/* Scroll Type (scrollMode: manual-scroll | auto-scroll) + legacy (manual | auto | manual-auto) */
function readNavigation(block) {
  if (block.classList.contains('auto-scroll') || block.classList.contains('auto')) {
    return { manual: false, auto: true };
  }
  if (block.classList.contains('manual-auto')) {
    return { manual: true, auto: true };
  }
  return { manual: true, auto: false };
}

/* Scroll Behavior (allow-to-scroll | complete-to-scroll) + legacy (sticky-scroll) */
function isStickyScroll(block) {
  return block.classList.contains(STICKY_SCROLL) || block.classList.contains('complete-to-scroll');
}

const DESCRIPTION_TAGS = ['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'SUB', 'SUP', 'A', 'UL', 'OL', 'LI'];
const DESCRIPTION_BLOCKS = ['P', 'UL', 'OL'];
const DESCRIPTION_DROPPED = ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH'];

function descriptionNodes(value) {
  const { body } = new DOMParser().parseFromString(value, 'text/html');
  const clean = (node) => [...node.childNodes].flatMap((child) => {
    if (child.nodeType === Node.TEXT_NODE) return [document.createTextNode(child.textContent)];
    if (child.nodeType !== Node.ELEMENT_NODE) return [];
    if (DESCRIPTION_DROPPED.includes(child.tagName.toUpperCase())) return [];
    const children = clean(child);
    if (!DESCRIPTION_TAGS.includes(child.tagName)) return children;
    const href = child.getAttribute('href');
    if (child.tagName === 'A' && !isSafeUrl(href)) return children;
    const el = document.createElement(child.tagName.toLowerCase());
    if (child.tagName === 'A') el.setAttribute('href', href);
    el.append(...children);
    return [el];
  });
  const nodes = [];
  let run = null;
  clean(body).forEach((node) => {
    if (DESCRIPTION_BLOCKS.includes(node.tagName)) {
      run = null;
      nodes.push(node);
      return;
    }
    if (!run) {
      run = document.createElement('p');
      nodes.push(run);
    }
    run.append(node);
  });
  return nodes.filter((node) => node.textContent.trim());
}

function buildIntro(block, t, id) {
  const intro = readIntro(block.dataset, { author: isAuthor(), ctaFallback: t('viewAll', 'View all') });
  INTRO_KEYS.forEach((key) => delete block.dataset[key]);
  if (!intro) return null;
  const header = document.createElement('div');
  header.className = 'gen-carousel-intro';
  const text = document.createElement('div');
  text.className = 'gen-carousel-intro-text';
  if (intro.title) {
    const heading = document.createElement(intro.level);
    heading.className = 'gen-carousel-title';
    heading.id = `${id}-title`;
    heading.textContent = intro.title;
    text.append(heading);
  }
  const description = intro.description ? descriptionNodes(intro.description) : [];
  if (description.length) {
    const wrapper = document.createElement('div');
    wrapper.className = 'gen-carousel-description';
    wrapper.append(...description);
    text.append(wrapper);
  }
  if (text.children.length) header.append(text);
  if (intro.cta) {
    const cta = document.createElement('div');
    cta.className = 'gen-carousel-intro-cta';
    const { href, text: label, style } = intro.cta;
    cta.append(createButton({ href, text: label, ...CTA_STYLES[style] }));
    header.append(cta);
  }
  return header.children.length ? header : null;
}

/** @returns {number} autoplay interval in ms, clamped between MIN_INTERVAL and MAX_INTERVAL */
function readInterval(block) {
  const raw = Number(block.dataset.interval ?? block.dataset.carouselInterval) || DEFAULT_INTERVAL;
  return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, raw)) * 1000;
}

export default async function decorate(block) {
  const t = await getPlaceholders();
  const id = uniqueId('gen-carousel');
  const nav = readNavigation(block);
  const interval = readInterval(block);

  block.setAttribute('role', 'region');
  block.setAttribute('aria-roledescription', t('carouselRole', 'carousel'));
  const intro = buildIntro(block, t, id);
  const title = intro?.querySelector('.gen-carousel-title');
  if (!block.hasAttribute('aria-label')) {
    if (title) block.setAttribute('aria-labelledby', title.id);
    else block.setAttribute('aria-label', t('carousel', 'Carousel'));
  }

  const track = document.createElement('div');
  track.className = 'gen-carousel-slides';
  track.id = `${id}-slides`;
  track.tabIndex = 0;
  track.setAttribute('aria-live', 'polite');

  const contents = [...block.children];
  const slides = contents.map((content, i) => {
    const slide = document.createElement('div');
    slide.className = 'gen-carousel-slide';
    slide.id = `${id}-slide-${i + 1}`;
    slide.dataset.cmpId = slide.id;
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', t('slideRole', 'slide'));
    slide.setAttribute('aria-label', t('slideOf', '{n} of {total}', { n: i + 1, total: contents.length }));
    slide.append(content);
    track.append(slide);
    return slide;
  });

  const stage = document.createElement('div');
  stage.className = 'gen-carousel-stage';
  stage.append(track);
  block.replaceChildren(...[intro, stage].filter(Boolean));

  if (slides.length < 2) {
    slides[0]?.classList.add('gen-carousel-slide-active');
    return;
  }

  let current = 0;
  const arrowStyle = readArrowStyle(block.classList);
  const navigationStyle = readNavigationStyle(block.classList);
  const layout = {
    ...controlsLayout({ nav, navigationStyle }),
    ...controlsExtras({ nav, navigationStyle }),
  };
  const dotSets = [];
  let counter = null;
  const twoDigits = (n) => String(n).padStart(2, '0');
  const arrowButtons = [];
  const clamp = (index) => Math.max(0, Math.min(slides.length - 1, index));

  const setCurrent = (index) => {
    if (index !== current && slides[index]) {
      pushComponentEvent('cmp:show', slides[index].dataset.cmpId, { position: index + 1 });
    }
    current = index;
    const editing = isEditing();
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.classList.toggle('gen-carousel-slide-active', active);
      slide.inert = !active && !editing;
      if (!active) pauseMedia(slide);
    });
    dotSets.forEach((set) => set.forEach((dot, i) => dot.setAttribute('aria-current', i === index ? 'true' : 'false')));
    if (counter) counter.textContent = `${twoDigits(index + 1)} / ${twoDigits(slides.length)}`;
    if (!layout.loop) {
      arrowButtons.forEach((button) => {
        const end = button.classList.contains('gen-carousel-prev') ? 0 : slides.length - 1;
        if (index === end) button.setAttribute('aria-disabled', 'true');
        else button.removeAttribute('aria-disabled');
        if (layout.hideEnds && index === end && document.activeElement === button) {
          const sameBar = (other) => other.parentElement === button.parentElement;
          arrowButtons.find((other) => other !== button && sameBar(other))
            ?.focus({ preventScroll: true });
        }
      });
    }
  };

  let target = null;
  let targetTimer;
  const goTo = (index) => {
    const i = (index + slides.length) % slides.length;
    target = i;
    clearTimeout(targetTimer);
    targetTimer = setTimeout(() => { target = null; }, 1000);
    track.scrollTo({ left: slides[i].offsetLeft, behavior: scrollBehavior() });
    setCurrent(i);
    return i;
  };

  let scrollDriven = false;
  let scrollToSlide = null;
  let pending = null;
  let pendingTimer;
  const position = () => (scrollDriven && pending !== null ? pending : current);
  const navigate = (index) => {
    if (!scrollDriven) return goTo(layout.loop ? index : clamp(index));
    const i = clamp(index);
    pending = i;
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => { pending = null; }, 1500);
    scrollToSlide(i);
    return i;
  };

  let timer;
  let userPaused = !nav.auto || prefersReducedMotion();
  let hovered = false;
  let focused = false;
  let onScreen = true;
  const toggles = [];

  const playing = () => nav.auto && !userPaused && !scrollDriven;
  const stop = () => {
    clearTimeout(timer);
    timer = null;
  };
  const schedule = () => {
    stop();
    if (!playing() || hovered || focused || !onScreen || document.hidden) return;
    if (isEditing() || !block.isConnected) return;
    timer = setTimeout(() => {
      if (!block.isConnected) return;
      goTo(current + 1);
      schedule();
    }, interval);
  };

  const updateToggle = () => {
    const label = playing() ? t('pauseSlides', 'Pause slides') : t('playSlides', 'Play slides');
    toggles.forEach((toggle) => {
      toggle.setAttribute('aria-label', label);
      decorateButton(toggle, {
        view: 'icon', type: 'secondary', icon: playing() ? 'pause' : 'play', title: label,
      });
      toggle.dataset.cmpInteraction = playing() ? 'pause' : 'play';
    });
    track.setAttribute('aria-live', playing() ? 'off' : 'polite');
  };

  const createToggle = () => {
    const toggle = createIconButton({ className: 'gen-carousel-toggle', label: t('pauseSlides', 'Pause slides'), icon: 'pause' });
    toggle.setAttribute('aria-controls', track.id);
    toggle.addEventListener('click', () => {
      userPaused = !userPaused;
      updateToggle();
      schedule();
    });
    toggles.push(toggle);
    return toggle;
  };

  const { prev: prevIcon, next: nextIcon, type: arrowType } = ARROW_STYLES[arrowStyle];
  const createArrows = () => {
    const prev = createIconButton({
      className: 'gen-carousel-prev', label: t('previousSlide', 'Previous slide'), icon: prevIcon, type: arrowType,
    });
    const next = createIconButton({
      className: 'gen-carousel-next', label: t('nextSlide', 'Next slide'), icon: nextIcon, type: arrowType,
    });
    prev.dataset.cmpInteraction = 'previous';
    next.dataset.cmpInteraction = 'next';
    prev.setAttribute('aria-controls', track.id);
    next.setAttribute('aria-controls', track.id);
    prev.addEventListener('click', () => { navigate(position() - 1); schedule(); });
    next.addEventListener('click', () => { navigate(position() + 1); schedule(); });
    arrowButtons.push(prev, next);
    return [prev, next];
  };

  const createDots = () => {
    const dots = document.createElement('ul');
    dots.className = 'gen-carousel-dots';
    const set = slides.map((slide, i) => {
      const li = document.createElement('li');
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'gen-carousel-dot';
      dot.setAttribute('aria-label', t('showSlide', 'Show slide {n} of {total}', { n: i + 1, total: slides.length }));
      dot.setAttribute('aria-controls', slide.id);
      dot.addEventListener('click', () => {
        navigate(i);
        schedule();
      });
      li.append(dot);
      dots.append(li);
      return dot;
    });
    dotSets.push(set);
    return dots;
  };

  const createBar = () => {
    const bar = document.createElement('div');
    bar.className = 'gen-carousel-controls gen-carousel-controls-bottom';
    if (nav.auto) bar.append(createToggle());
    if (layout.arrows === 'counter') {
      counter = document.createElement('p');
      counter.className = 'gen-carousel-counter';
      const arrows = document.createElement('div');
      arrows.className = 'gen-carousel-counter-arrows';
      arrows.append(...createArrows());
      bar.classList.add('gen-carousel-controls-counter');
      bar.append(counter, arrows);
    } else if (layout.arrows === 'counter-inline') {
      // ← 01 / 05 →: the counter between the arrows, centred below the slides
      counter = document.createElement('p');
      counter.className = 'gen-carousel-counter';
      const [prev, next] = createArrows();
      bar.classList.add('gen-carousel-controls-counter-inline');
      bar.append(prev, counter, next);
    } else if (layout.arrows === 'inline') {
      const [prev, next] = createArrows();
      bar.append(prev, createDots(), next);
    } else if (layout.dots) {
      bar.append(createDots());
    }
    return bar.children.length ? bar : null;
  };

  let frame = null;
  if (['overlay', 'outside'].includes(layout.arrows)) {
    frame = document.createElement('div');
    frame.className = 'gen-carousel-frame';
    track.replaceWith(frame);
    frame.append(track);
  }
  if (['overlay', 'outside'].includes(layout.arrows)) {
    const arrows = document.createElement('div');
    arrows.className = `gen-carousel-arrows gen-carousel-arrows-${layout.arrows}`;
    arrows.append(...createArrows());
    frame.append(arrows);
  }
  if (layout.arrows === 'header') {
    const header = document.createElement('div');
    header.className = 'gen-carousel-header';
    header.append(...createArrows());
    stage.prepend(header);
  }
  const bar = createBar();
  if (bar) stage.append(bar);
  if (toggles.length) updateToggle();

  if (nav.manual) {
    block.addEventListener('keydown', (e) => {
      const controls = e.target.closest('.gen-carousel-controls, .gen-carousel-arrows, .gen-carousel-header');
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || !controls) return;
      e.preventDefault();
      const index = navigate(position() + (e.key === 'ArrowLeft' ? -1 : 1));
      controls.querySelectorAll('.gen-carousel-dot')[index]?.focus({ preventScroll: true });
    });
  }

  const slideObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const i = slides.indexOf(entry.target);
      if (target !== null && i !== target) return;
      if (i === target) target = null;
      setCurrent(i);
    });
  }, { root: track, threshold: 0.6 });
  slides.forEach((slide) => slideObserver.observe(slide));

  watchVisibility(block, (visible) => {
    onScreen = visible;
    schedule();
  }, { threshold: 0.25 });

  const hoverArea = frame || track;
  hoverArea.addEventListener('pointerenter', () => { hovered = true; stop(); });
  hoverArea.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  block.addEventListener('focusin', (e) => {
    focused = !toggles.includes(e.target) && e.target.matches(':focus-visible');
    schedule();
  });
  block.addEventListener('focusout', (e) => {
    if (block.contains(e.relatedTarget)) return;
    focused = false;
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);

  if (isStickyScroll(block)) {
    const runway = document.createElement('div');
    runway.className = 'gen-carousel-runway';
    runway.style.setProperty('--gen-carousel-slides', slides.length);
    const steps = slides.map((_, i) => {
      const step = document.createElement('div');
      step.className = 'gen-carousel-step';
      step.setAttribute('aria-hidden', 'true');
      step.style.setProperty('--gen-carousel-step-index', i);
      return step;
    });
    runway.append(stage, ...steps);
    block.append(runway);

    const inView = new Set();
    const stepObserver = new IntersectionObserver((entries) => {
      entries.forEach(({ target: step, isIntersecting }) => {
        const i = steps.indexOf(step);
        if (isIntersecting) inView.add(i);
        else inView.delete(i);
      });
      const index = stepIndex(inView, current);
      if (index === pending) pending = null;
      if (scrollDriven && index !== current) goTo(index);
    }, { rootMargin: '-50% 0px -50% 0px' });

    scrollToSlide = (index) => {
      const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
      const step = (runway.offsetHeight - stage.offsetHeight) / slides.length;
      const pinStart = runway.getBoundingClientRect().top + window.scrollY - stickyTop;
      window.scrollTo({
        top: slideScrollTop({
          index, slides: slides.length, pinStart, step,
        }),
        behavior: scrollBehavior(),
      });
    };

    const desktop = window.matchMedia(STICKY_SCROLL_MEDIA);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let fits = true;
    let unfitSize = '';
    const windowSize = () => `${window.innerWidth}x${window.innerHeight}`;
    const updateMode = () => {
      const on = scrollDrivenAllowed({
        slides: slides.length,
        desktop: desktop.matches,
        reducedMotion: reducedMotion.matches,
        editor: isEditing(),
        hidden: block.classList.contains('hide-block') || block.classList.contains('hideblock'),
        fits,
      });
      if (on === scrollDriven) return;
      scrollDriven = on;
      block.classList.toggle('gen-carousel-scroll-driven', on);
      inView.clear();
      if (on) steps.forEach((step) => stepObserver.observe(step));
      else stepObserver.disconnect();
      if (toggles.length) updateToggle();
      schedule();
    };

    const fitObserver = new ResizeObserver(() => {
      if (!scrollDriven || slidesFit(slides)) return;
      fits = false;
      unfitSize = windowSize();
      updateMode();
    });
    slides.forEach((slide) => {
      fitObserver.observe(slide);
      [...slide.querySelectorAll(':scope > * > *')].forEach((el) => fitObserver.observe(el));
    });

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (fits || windowSize() === unfitSize) return;
        fits = true;
        updateMode();
      }, 200);
    });
    desktop.addEventListener('change', updateMode);
    reducedMotion.addEventListener('change', updateMode);
    new MutationObserver(updateMode).observe(document.documentElement, { attributeFilter: ['class'] });
    updateMode();
  }

  block.addEventListener('aue:ui-select', (e) => {
    if (!e.detail?.selected) return;
    const index = slides.findIndex((slide) => slide.contains(e.target));
    if (index >= 0) goTo(index);
  });

  setCurrent(0);
  schedule();
}
