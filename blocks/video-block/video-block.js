/* AEM EDS Video block. Supports authored row-based markup and data-* properties. */
const FIELDS = ['videoURL','videoTitle','videoCaption','videoTranscript','videoPosterImage','videoPosterImageAlt','videoCaptionFile','captionsLanguage','captionsName','privacyMode','playback','muted','loop','controls','openInModal','pauseOffscreen','aspectRatio','alignment','roundedCorners','anchorID','hideBlcok','animationType','motionSpeed','animationTrigger','padLeftVal','padRightVal','padTopVal','padBottomVal','marLeftVal','marRightVal','marTopVal','marBottomVal'];
const DEFAULTS = { privacyMode: true, playback: 'click', muted: false, loop: false, controls: true, openInModal: false, pauseOffscreen: true, aspectRatio: '16:9', alignment: 'center', roundedCorners: true, hideBlcok: false };
const bool = (v, fallback = false) => v == null || v === '' ? fallback : /^(true|yes|1|on)$/i.test(String(v).trim());
const safeURL = (value) => { try { const url = new URL(value, document.baseURI); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } };
const isEditor = () => Boolean(document.querySelector('[data-aue-resource]') || document.documentElement.hasAttribute('data-aue-resource'));
const attr = (node, key) => node.getAttribute(`data-${key.replace(/[A-Z]/g, x => `-${x.toLowerCase()}`)}`);
function readConfig(block) {
  const config = { ...DEFAULTS };
  // EDS authoring can emit a two-column field/value table, or data-* attributes.
  for (const row of [...block.children]) {
    const cells = [...row.children];
    if (cells.length < 2) continue;
    const key = cells[0].textContent.trim();
    if (!FIELDS.includes(key)) continue;
    const valueCell = cells[1];
    const link = valueCell.querySelector('a[href]');
    const image = valueCell.querySelector('img');
    config[key] = ['videoCaption'].includes(key) ? valueCell.innerHTML : image && key === 'videoPosterImage' ? image.currentSrc || image.src : link && /URL|Transcript|File|Image/.test(key) ? link.href : valueCell.textContent.trim();
  }
  for (const key of FIELDS) { const value = attr(block, key); if (value !== null) config[key] = value; }
  for (const key of ['privacyMode','muted','loop','controls','openInModal','pauseOffscreen','roundedCorners','hideBlcok']) config[key] = bool(config[key], DEFAULTS[key]);
  return config;
}
function identify(url) {
  const u = safeURL(url); if (!u) return null;
  const parsed = new URL(u); const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be' || host.endsWith('.youtube.com') || host === 'youtube.com' || host === 'www.youtube-nocookie.com') {
    const id = host === 'youtu.be' ? parsed.pathname.split('/')[1] : parsed.searchParams.get('v') || parsed.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id || '') ? { type: 'youtube', id } : null;
  }
  if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) { const id = parsed.pathname.match(/\/(\d+)(?:\/|$)/)?.[1]; return id ? { type: 'vimeo', id } : null; }
  if (/\.(mp4|webm)(?:$|[?#])/i.test(u)) return { type: 'file', url: u };
  return null;
}
function create(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text != null) el.textContent = text; return el; }
function makePlayer(source, c, background = false) {
  if (source.type === 'file') {
    const video = create('video', 'video-block__media'); video.src = source.url; video.playsInline = true;
    video.controls = !background && c.controls; video.muted = background || c.playback !== 'click' || c.muted;
    video.loop = background || c.loop; video.preload = 'metadata';
    if (c.videoPosterImage) video.poster = safeURL(c.videoPosterImage);
    if (c.videoCaptionFile && safeURL(c.videoCaptionFile)) {
      const track = document.createElement('track'); track.kind = 'captions'; track.src = safeURL(c.videoCaptionFile);
      track.srclang = c.captionsLanguage || document.documentElement.lang || 'en'; track.label = c.captionsName || track.srclang; video.append(track);
    }
    if (c.videoTitle) video.setAttribute('aria-label', c.videoTitle);
    return video;
  }
  const iframe = create('iframe', 'video-block__media'); iframe.title = c.videoTitle || 'Video player'; iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; iframe.allowFullscreen = true;
  const autoplay = background || c.playback !== 'click';
  if (source.type === 'youtube') {
    const domain = c.privacyMode ? 'www.youtube-nocookie.com' : 'www.youtube.com';
    const q = new URLSearchParams({ autoplay: autoplay ? '1' : '0', mute: autoplay || c.muted ? '1' : '0', controls: !background && c.controls ? '1' : '0', loop: background || c.loop ? '1' : '0', playsinline: '1' });
    if (background || c.loop) q.set('playlist', source.id);
    iframe.src = `https://${domain}/embed/${source.id}?${q}`;
  } else {
    const q = new URLSearchParams({ autoplay: autoplay ? '1' : '0', muted: autoplay || c.muted ? '1' : '0', loop: background || c.loop ? '1' : '0', controls: !background && c.controls ? '1' : '0', dnt: c.privacyMode ? '1' : '0' });
    iframe.src = `https://player.vimeo.com/video/${source.id}?${q}`;
  }
  iframe.loading = 'lazy'; iframe.referrerPolicy = 'strict-origin-when-cross-origin'; return iframe;
}
function addModal(trigger, source, config) {
  trigger.addEventListener('click', () => {
    const dialog = create('dialog', 'video-block__dialog'); const close = create('button', 'video-block__close', 'Close video'); close.type = 'button';
    const shell = create('div', 'video-block__dialog-inner'); shell.append(close, makePlayer(source, { ...config, playback: 'click' })); dialog.append(shell); document.body.append(dialog);
    let finished = false; const finish = () => { if (finished) return; finished = true; dialog.close(); dialog.remove(); trigger.focus(); };
    close.addEventListener('click', finish); dialog.addEventListener('cancel', e => { e.preventDefault(); finish(); });
    dialog.addEventListener('click', e => { if (e.target === dialog) finish(); }); dialog.showModal(); close.focus();
    const media = shell.querySelector('video'); if (media) media.play().catch(() => {});
  });
}
const spacing = { padLeftVal:'paddingLeft',padRightVal:'paddingRight',padTopVal:'paddingTop',padBottomVal:'paddingBottom',marLeftVal:'marginLeft',marRightVal:'marginRight',marTopVal:'marginTop',marBottomVal:'marginBottom' };
const spacingValues = { '0':0,'100':.25,'200':.5,'300':.75,'400':1,'500':1.25,'600':1.5,'28':1.75,'800':2,'36':2.25,'1000':2.5,'1200':3,'1600':4,'2000':5,'2400':6,'3000':7.5,'4000':10,'5000':12.5,'6000':15 };
function applySpacing(block, c) {
  for (const [key, prop] of Object.entries(spacing)) {
    const raw = String(c[key] || ''); const suffix = raw.match(/(?:padding-(?:left|right|top|bottom)|margin-(?:left|right|top|bottom)|[pm][lrtb])-(\d+)$/)?.[1];
    if (suffix && Object.hasOwn(spacingValues, suffix)) block.style[prop] = `${spacingValues[suffix]}rem`;
  }
}
export default function decorate(block) {
  if (block.dataset.videoInitialized) return; const c = readConfig(block); block.dataset.videoInitialized = 'true';
  const source = identify(c.videoURL); block.replaceChildren(); block.classList.add('video-block');
  if (c.anchorID && /^anchor-[a-z0-9][a-z0-9-]*$/.test(c.anchorID)) block.id = c.anchorID;
  if (c.hideBlcok) { block.classList.add(isEditor() ? 'video-block--editor-hidden' : 'video-block--hidden'); if (!isEditor()) return; }
  block.classList.add(`video-block--${['left','right'].includes(c.alignment) ? c.alignment : 'center'}`);
  if (c.roundedCorners) block.classList.add('video-block--rounded');
  applySpacing(block, c);
  const frame = create('div', 'video-block__frame'); const ratios = { '16:9':'16 / 9','4:3':'4 / 3','1:1':'1','21:9':'21 / 9','9:16':'9 / 16' }; frame.style.aspectRatio = ratios[c.aspectRatio] || '16 / 9';
  if (!source) { frame.append(create('p', 'video-block__error', 'Video unavailable')); block.append(frame); return; }
  const clickMode = c.playback === 'click'; const background = c.playback === 'background';
  if (clickMode) {
    const button = create('button', 'video-block__play', `Play video${c.videoTitle ? `: ${c.videoTitle}` : ''}`); button.type = 'button';
    if (c.videoPosterImage && safeURL(c.videoPosterImage)) { const poster = create('img', 'video-block__poster'); poster.src = safeURL(c.videoPosterImage); poster.alt = c.videoPosterImageAlt || ''; button.append(poster); }
    const symbol = create('span', 'video-block__play-icon', '▶'); symbol.setAttribute('aria-hidden', 'true'); button.append(symbol); frame.append(button);
    if (c.openInModal) addModal(button, source, c);
    else button.addEventListener('click', () => { const player = makePlayer(source, c); frame.replaceChildren(player); if (player.tagName === 'VIDEO') player.play().catch(() => {}); });
  } else {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (background && reduce) {
      if (c.videoPosterImage && safeURL(c.videoPosterImage)) { const poster = create('img', 'video-block__poster'); poster.src = safeURL(c.videoPosterImage); poster.alt = ''; frame.append(poster); }
    } else if (source.type === 'file') {
      const player = makePlayer(source, c, background); frame.append(player);
      let pausedByObserver = true; const observer = new IntersectionObserver(entries => { for (const entry of entries) { if (entry.isIntersecting) { if (pausedByObserver) player.play().catch(() => {}); pausedByObserver = false; } else if (c.pauseOffscreen && !player.paused) { player.pause(); pausedByObserver = true; } } }, { threshold: .25 }); observer.observe(block); block.addEventListener('video-block:dispose', () => observer.disconnect(), { once: true });
    } else {
      // Third-party embeds cannot be reliably paused by native HTMLVideoElement methods.
      // Mount on first viewport entry; use provider APIs during repository integration for pause/resume.
      const holder = create('div', 'video-block__embed-holder'); frame.append(holder);
      const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting) && !holder.firstChild) { holder.append(makePlayer(source, c, background)); observer.disconnect(); } }, { threshold: .25 });
      observer.observe(block); block.addEventListener('video-block:dispose', () => observer.disconnect(), { once: true });
    }
  }
  block.append(frame);
  if (c.videoCaption) {
    const caption = create('div', 'video-block__caption');
    const template = document.createElement('template'); template.innerHTML = c.videoCaption;
    const allowed = new Set(['P','BR','STRONG','EM','B','I','U','A','UL','OL','LI','SPAN']);
    const clean = node => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        clean(child);
        if (!allowed.has(child.tagName)) { child.replaceWith(...child.childNodes); continue; }
        for (const attribute of [...child.attributes]) {
          if (child.tagName === 'A' && attribute.name === 'href' && safeURL(attribute.value)) continue;
          child.removeAttribute(attribute.name);
        }
      }
    };
    clean(template.content); caption.append(template.content); block.append(caption);
  }
  if (c.videoTranscript && safeURL(c.videoTranscript)) { const link = create('a', 'video-block__transcript', 'Read video transcript'); link.href = safeURL(c.videoTranscript); block.append(link); }
  const animations = ['motion-fade-in','animate-fade-up','animate-fade-down','animate-fade-left','animate-fade-right','animate-slide-up','animate-slide-down','animate-slide-left','animate-slide-right','animate-scale-in'];
  if (animations.includes(c.animationType) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !isEditor()) {
    block.classList.add(c.animationType); if (['motion-fast','motion-slow'].includes(c.motionSpeed)) block.classList.add(c.motionSpeed);
    if (c.animationTrigger === 'motion-on-load') block.classList.add('motion-on-load');
  }
}
