/* Studio Thapas — site script (loaded as a module).
   All editable content lives in /content/*.json (managed in the admin at /admin/).
   Pages: home (/), service (/service/?s=<id>), gallery (/gallery/), blog (/blog/),
   blog post (/blog/post/?p=<address>), 404. */
import {
  esc, list, text, slugify, serviceUrl, postUrl, galleryUrl, formatDate, getServices, getPackages,
  sortAlbums, toPhotos, mixPhotos, heroSlides, getPosts, categories, relatedPosts, searchPosts,
} from './lib/content.js';
import { renderMarkdown } from './lib/markdown.js';
import { pageMeta } from './lib/seo.js';

document.documentElement.classList.add('js');

const PAGE = document.body.dataset.page;
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Thumbnails via Cloudflare Image Transformations (only on the live domain).
const CLOUDFLARE_IMAGES = true;
const CAN_TRANSFORM = CLOUDFLARE_IMAGES && /(^|\.)studiothapas\.com\.np$/.test(location.hostname);
const HOME_PER_PAGE = 12;
const SERVICE_PER_PAGE = 12;
const GALLERY_PER_PAGE = 24;
const BLOG_PER_PAGE = 9;

const DEFAULTS = {
  settings: {
    phone: '+977 9841419161',
    whatsapp: '9779841419161',
    address: 'Kageshwori Manohara, Kathmandu, Nepal',
    hours: 'Every day · 8:00 AM – 8:00 PM',
    socials: [],
  },
  hero: {
    eyebrow: 'Kathmandu, Nepal',
    title: 'Every moment',
    title_emphasis: 'deserves to be remembered.',
    text: '',
    images: ['https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2400&q=90'],
  },
};
const WHATSAPP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';

/* ---------- Helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const pad = n => String(n).padStart(2, '0');
const safeUrl = url => (/^(https?:|mailto:|tel:|\/|#)/i.test(String(url || '').trim()) ? String(url).trim() : '#');
const paragraphs = value => String(value || '').trim().split(/\n\s*\n/).filter(Boolean)
  .map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const whatsappUrl = (number, message) => `https://wa.me/${String(number || '').replace(/\D/g, '')}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
const telUrl = phone => `tel:${String(phone).replace(/[^\d+]/g, '')}`;
const external = 'target="_blank" rel="noopener noreferrer"';
const scrollBehavior = REDUCED_MOTION ? 'auto' : 'smooth';
const pageParam = () => Math.max(1, parseInt(new URLSearchParams(location.search).get('page'), 10) || 1);

/* ---------- Images ---------- */
// Returns a resized URL when the image host supports it, otherwise the original.
function sized(src, width) {
  if (!src) return '';
  let url;
  try { url = new URL(src, location.href); } catch { return src; }
  if (url.hostname === 'images.unsplash.com') {
    url.searchParams.set('w', String(width));
    url.searchParams.set('auto', 'format');
    return url.href;
  }
  if (CAN_TRANSFORM && (url.origin === location.origin || /(^|\.)studiothapas\.com\.np$/.test(url.hostname))) {
    const source = url.origin === location.origin ? url.pathname.slice(1) : url.href;
    return `/cdn-cgi/image/width=${width},quality=85,format=auto,fit=scale-down/${source}`;
  }
  return src;
}
function imgAttrs(src, { widths = [480, 800, 1200], sizes = '100vw', lazy = true, alt = '' } = {}) {
  const resizable = sized(src, widths[0]) !== src;
  const main = resizable ? sized(src, widths[Math.min(1, widths.length - 1)]) : src;
  let attrs = `src="${esc(main)}" alt="${esc(alt)}" data-fallback="${esc(src)}" decoding="async"`;
  if (resizable) attrs += ` srcset="${esc(widths.map(w => `${sized(src, w)} ${w}w`).join(', '))}" sizes="${esc(sizes)}"`;
  if (lazy) attrs += ' loading="lazy"';
  return attrs;
}
// If a resized version fails (e.g. monthly resize limit reached), fall back to the original file.
document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName !== 'IMG' || !img.dataset.fallback || img.dataset.failed) return;
  img.dataset.failed = '1';
  img.removeAttribute('srcset');
  img.src = img.dataset.fallback;
}, true);
document.addEventListener('load', e => {
  if (e.target.classList?.contains('gallery-photo')) e.target.classList.add('loaded');
}, true);

/* ---------- Content ---------- */
const requests = {};
const getJSON = name => (requests[name] ||= fetch(`/content/${name}.json`, { cache: 'no-cache' })
  .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
  .catch(err => { console.warn(`Could not load content/${name}.json`, err); return null; }));
const loadAll = async names => Object.fromEntries(await Promise.all(names.map(async n => [n, await getJSON(n)])));
const getSettings = raw => ({ ...DEFAULTS.settings, ...(raw || {}) });

// Keeps the title, description and share links in step with what the visitor is looking at.
function applyMeta(meta) {
  document.title = meta.title;
  const set = (selector, attr, value, create) => {
    let el = $(selector);
    if (!el && create) { el = document.createElement(create.tag); Object.entries(create.attrs).forEach(([k, v]) => el.setAttribute(k, v)); document.head.append(el); }
    el?.setAttribute(attr, value);
  };
  set('meta[name="description"]', 'content', meta.description, { tag: 'meta', attrs: { name: 'description' } });
  set('link[rel="canonical"]', 'href', meta.canonical, { tag: 'link', attrs: { rel: 'canonical' } });
  set('meta[property="og:title"]', 'content', meta.title);
  set('meta[property="og:description"]', 'content', meta.description);
  set('meta[property="og:url"]', 'content', meta.canonical);
  set('meta[name="twitter:title"]', 'content', meta.title);
  set('meta[name="twitter:description"]', 'content', meta.description);
}

/* ---------- Scroll reveal ---------- */
const revealObserver = 'IntersectionObserver' in window && !REDUCED_MOTION
  ? new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    el.classList.add('in');
    revealObserver.unobserve(el);
    // Remove the reveal styles afterwards so hover transitions use their normal timing.
    const delay = parseFloat(el.style.getPropertyValue('--delay')) || 0;
    setTimeout(() => { el.classList.remove('reveal', 'in'); el.style.removeProperty('--delay'); }, 900 + delay * 1000);
  }), { rootMargin: '0px 0px -6% 0px', threshold: 0.06 })
  : null;
function reveal(elements, stagger = 0) {
  elements.forEach((el, i) => {
    if (!revealObserver) { el.classList.remove('reveal'); return; }
    el.classList.add('reveal');
    if (stagger) el.style.setProperty('--delay', `${Math.min(i, 6) * stagger}s`);
    revealObserver.observe(el);
  });
}

/* ---------- Header, footer, floating buttons ---------- */
function initHeader() {
  const header = $('#siteHeader');
  const toggle = $('.menu-toggle', header);
  const nav = $('#siteNav');
  const setOpen = open => {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', e => { if (nav.classList.contains('open') && !header.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); toggle.focus(); } });
  addEventListener('resize', () => { if (innerWidth > 1000) setOpen(false); });

  const onScroll = () => {
    header.classList.toggle('scrolled', scrollY > 10);
    $('.fab-top')?.classList.toggle('show', scrollY > 700);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = $$('a[data-section]', nav);
  const mark = id => links.forEach(a => { const on = a.dataset.section === id; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (PAGE === 'home') {
    // Same-page links: scroll instead of reloading.
    $$('a[href^="/#"]').forEach(a => a.setAttribute('href', a.getAttribute('href').slice(1)));
    $$('a[href="/"]').forEach(a => a.setAttribute('href', '#home'));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => entries.forEach(en => { if (en.isIntersecting) mark(en.target.id); }), { rootMargin: '-45% 0px -50% 0px' });
      links.forEach(a => { const s = document.getElementById(a.dataset.section); if (s) io.observe(s); });
    }
  } else mark({ gallery: 'gallery', service: 'services', blog: 'blog', post: 'blog' }[PAGE] || '');
}

function renderFooter(settings) {
  const footer = $('#siteFooter');
  if (!footer) return;
  const links = list(settings.socials).filter(l => l && l.label && l.url)
    .map(l => `<a href="${esc(safeUrl(l.url))}" ${external}>${esc(l.label)}</a>`).join('');
  footer.innerHTML = `
    <a class="brand" href="${PAGE === 'home' ? '#home' : '/'}"><span class="brand-mark">ST</span><span>STUDIO <b>THAPAS</b><small>PHOTOGRAPHY • CINEMATOGRAPHY • PRINTING</small></span></a>
    <p>Capturing moments. Creating memories.</p>
    <nav class="footer-nav" aria-label="Footer"><a href="/#services">Services</a><a href="/#packages">Packages</a><a href="/gallery/">Gallery</a><a href="/blog/">Blog</a><a href="/#printing">Printing</a><a href="/#contact">Contact</a></nav>
    <nav class="footer-links" aria-label="Social links">${links}<a href="${esc(whatsappUrl(settings.whatsapp))}" ${external}>WhatsApp</a></nav>
    <div class="footer-contact"><a href="${esc(telUrl(settings.phone))}">${esc(settings.phone)}</a> · ${esc(settings.hours)}</div>
    <small>© ${new Date().getFullYear()} Studio Thapas. All rights reserved.</small>`;
}

function renderFloating(settings) {
  const wrap = document.createElement('div');
  wrap.className = 'floating';
  wrap.innerHTML = `<button class="fab fab-top" type="button" aria-label="Back to top">↑</button>
    <a class="fab" href="${esc(whatsappUrl(settings.whatsapp, 'Hello Studio Thapas, I would like to know more.'))}" ${external} aria-label="Chat with us on WhatsApp">${WHATSAPP_ICON}</a>`;
  document.body.append(wrap);
  $('.fab-top', wrap).addEventListener('click', () => scrollTo({ top: 0, behavior: scrollBehavior }));
  $('.fab-top', wrap).classList.toggle('show', scrollY > 700);
}

/* ---------- Lightbox (full-screen viewer with zoom) ----------
   Mouse: click the photo to zoom in at that point, click again to zoom out, scroll to zoom,
   drag to move. Touch: pinch or double-tap to zoom, drag to move, swipe to change photo.
   Clicking the dark background zooms out, then closes. */
const Lightbox = (() => {
  const MAX_ZOOM = 5;
  const TAP_ZOOM = 2.5;
  let root, stage, img, spinner, caption, counter, zoomLabel, hint, prevBtn, nextBtn, closeBtn;
  let items = [], index = 0, zoom = 1, tx = 0, ty = 0, lastFocus = null;
  const pointers = new Map();
  let gesture = null, lastTap = null;

  function build() {
    root = document.createElement('div');
    root.className = 'photo-lightbox';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Photo viewer');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `
      <button class="lightbox-close" type="button" aria-label="Close photo viewer">×</button>
      <div class="lightbox-toolbar"><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" class="zoom-level" data-zoom="0" aria-label="Reset zoom">100%</button><button type="button" data-zoom="1" aria-label="Zoom in">+</button></div>
      <button class="lightbox-nav lightbox-prev" type="button" aria-label="Previous photo">‹</button>
      <button class="lightbox-nav lightbox-next" type="button" aria-label="Next photo">›</button>
      <div class="lightbox-stage"><img alt="" draggable="false"><span class="lightbox-spinner"></span></div>
      <div class="lightbox-bar"><div class="lightbox-caption"></div><span class="lightbox-hint"></span><span class="lightbox-count"></span></div>`;
    document.body.append(root);
    stage = $('.lightbox-stage', root); img = $('img', stage); spinner = $('.lightbox-spinner', root);
    caption = $('.lightbox-caption', root); counter = $('.lightbox-count', root); zoomLabel = $('.zoom-level', root);
    hint = $('.lightbox-hint', root);
    prevBtn = $('.lightbox-prev', root); nextBtn = $('.lightbox-next', root); closeBtn = $('.lightbox-close', root);
    hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Pinch or double-tap to zoom' : 'Click or scroll to zoom · drag to move';

    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', () => show(index - 1));
    nextBtn.addEventListener('click', () => show(index + 1));
    $$('[data-zoom]', root).forEach(b => b.addEventListener('click', () => {
      const step = Number(b.dataset.zoom);
      zoomTo(step === 0 ? 1 : zoom * (step > 0 ? 1.5 : 1 / 1.5));
    }));
    stage.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      zoomTo(zoom * Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY, false);
    }, { passive: false });
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    root.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return; // keep focus inside the viewer
      const focusable = $$('button:not(:disabled), a[href]', root);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.addEventListener('keydown', e => {
      if (!root.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(index + 1);
      else if (e.key === 'ArrowLeft') show(index - 1);
      else if (e.key === '+' || e.key === '=') zoomTo(zoom * 1.5);
      else if (e.key === '-') zoomTo(zoom / 1.5);
      else if (e.key === '0') zoomTo(1);
    });
    addEventListener('resize', () => { if (root.classList.contains('open')) { clampPan(); apply(); } });
  }

  const center = () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  function apply(extraX = 0) {
    img.style.transform = `translate3d(${tx + extraX}px, ${ty}px, 0) scale(${zoom})`;
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    stage.classList.toggle('zoomed', zoom > 1);
  }
  function clampPan() {
    const maxX = Math.max(0, (img.offsetWidth * zoom - stage.clientWidth) / 2);
    const maxY = Math.max(0, (img.offsetHeight * zoom - stage.clientHeight) / 2);
    tx = Math.min(maxX, Math.max(-maxX, tx));
    ty = Math.min(maxY, Math.max(-maxY, ty));
  }
  // Zooms so that the point under (x, y) stays under the cursor/finger.
  function zoomTo(value, x, y, animate = true) {
    const next = Math.min(MAX_ZOOM, Math.max(1, value));
    const c = center();
    if (x == null) { x = c.x; y = c.y; }
    const ux = (x - c.x - tx) / zoom, uy = (y - c.y - ty) / zoom;
    tx = x - c.x - ux * next;
    ty = y - c.y - uy * next;
    zoom = Math.round(next * 1000) / 1000;
    if (zoom <= 1.001) { zoom = 1; tx = 0; ty = 0; }
    clampPan();
    stage.classList.toggle('instant', !animate);
    apply();
    if (zoom > 1.2) loadFull();
  }
  // The viewer first shows a screen-sized copy; the original file loads once you zoom in.
  function loadFull() {
    const item = items[index];
    if (!item || item.fullLoaded || img.dataset.full === item.src) return;
    item.fullLoaded = true;
    const full = new Image();
    full.onload = () => { if (items[index] === item) { img.src = item.src; img.dataset.full = item.src; } };
    full.src = item.src;
  }

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    stage.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      gesture = { type: 'pan', x: e.clientX, y: e.clientY, tx, ty, moved: false, onImage: e.target === img, time: performance.now() };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, tx, ty, moved: true };
      stage.classList.add('dragging');
    }
  }
  function onMove(e) {
    if (!pointers.has(e.pointerId) || !gesture) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const next = Math.min(MAX_ZOOM, Math.max(1, gesture.z * Math.hypot(a.x - b.x, a.y - b.y) / gesture.d));
      const c = center();
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ux = (gesture.mx - c.x - gesture.tx) / gesture.z, uy = (gesture.my - c.y - gesture.ty) / gesture.z;
      zoom = next; tx = mx - c.x - ux * zoom; ty = my - c.y - uy * zoom;
      if (zoom <= 1.001) { zoom = 1; tx = 0; ty = 0; }
      clampPan(); apply();
      if (zoom > 1.2) loadFull();
      return;
    }
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    if (!gesture.moved && Math.hypot(dx, dy) > 6) { gesture.moved = true; stage.classList.add('dragging'); }
    if (!gesture.moved) return;
    if (zoom > 1) { tx = gesture.tx + dx; ty = gesture.ty + dy; clampPan(); apply(); }
    else if (items.length > 1) apply(dx * 0.6); // swipe preview
  }
  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    const point = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (gesture?.type === 'pinch') {
      if (pointers.size === 1) { const [p] = [...pointers.values()]; gesture = { type: 'pan', x: p.x, y: p.y, tx, ty, moved: true }; }
      else if (!pointers.size) { gesture = null; stage.classList.remove('dragging'); }
      return;
    }
    if (pointers.size || !gesture) return;
    const g = gesture;
    gesture = null;
    stage.classList.remove('dragging');
    if (e.type !== 'pointerup') { apply(); return; }
    if (!g.moved) { tap(e, g.onImage); return; }
    const dx = point.x - g.x, dy = point.y - g.y;
    if (zoom === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2 && items.length > 1) show(index + (dx < 0 ? 1 : -1));
    else apply();
  }
  function tap(e, onImage) {
    if (e.pointerType === 'mouse') {
      if (onImage) zoomTo(zoom > 1 ? 1 : TAP_ZOOM, e.clientX, e.clientY);
      else if (zoom > 1) zoomTo(1);
      else close();
      return;
    }
    // Touch: a double-tap zooms; a single tap on the background closes (once it is clearly not a double-tap).
    const now = performance.now();
    if (lastTap && now - lastTap.time < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      clearTimeout(lastTap.timer);
      lastTap = null;
      zoomTo(zoom > 1 ? 1 : TAP_ZOOM, e.clientX, e.clientY);
      return;
    }
    clearTimeout(lastTap?.timer);
    lastTap = { time: now, x: e.clientX, y: e.clientY, timer: !onImage && zoom === 1 ? setTimeout(() => { lastTap = null; close(); }, 330) : null };
  }

  function show(i) {
    if (!items.length) return;
    index = (i + items.length) % items.length;
    const item = items[index];
    zoom = 1; tx = 0; ty = 0;
    stage.classList.add('instant');
    apply();
    img.classList.add('swapping');
    spinner.classList.add('show');
    delete img.dataset.full;
    const screen = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2);
    const display = sized(item.src, [1200, 1600, 2000, 2400, 3200].find(w => w >= screen) || 3200);
    const preload = new Image();
    const done = src => {
      if (items[index] !== item) return;
      img.src = src;
      if (src === item.src) img.dataset.full = item.src;
      img.alt = item.title ? `${item.title} – Studio Thapas` : 'Studio Thapas photograph';
      img.classList.remove('swapping');
      spinner.classList.remove('show');
    };
    preload.onload = () => done(display);
    preload.onerror = () => { if (display !== item.src) { const orig = new Image(); orig.onload = orig.onerror = () => done(item.src); orig.src = item.src; } else done(item.src); };
    preload.src = display;
    const svc = item.service;
    const onThisService = PAGE === 'service' && svc && new URLSearchParams(location.search).get('s') === svc.id;
    caption.innerHTML = `<b>${esc(item.title || 'Studio Thapas')}</b>${svc && !onThisService ? `<a href="${serviceUrl(svc.id)}#work">More ${esc(svc.short_name || svc.title)} <span class="arrow">→</span></a>` : ''}`;
    counter.textContent = items.length > 1 ? `${index + 1} / ${items.length}` : '';
    prevBtn.hidden = nextBtn.hidden = items.length < 2;
    [index + 1, index - 1].forEach(n => { const next = items[(n + items.length) % items.length]; if (next && next !== item) new Image().src = sized(next.src, [1200, 1600, 2000, 2400, 3200].find(w => w >= screen) || 3200); });
  }
  function open(photos, i) {
    if (!root) build();
    items = photos.map(p => ({ ...p }));
    lastFocus = document.activeElement;
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    show(i);
    closeBtn.focus();
  }
  function close() {
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    pointers.clear();
    gesture = null;
    setTimeout(() => { if (!root.classList.contains('open')) img.removeAttribute('src'); }, 300);
    lastFocus?.focus?.({ preventScroll: true });
  }
  return { open };
})();

/* ---------- Pagination & photo grids ---------- */
function pageNumbers(current, total) {
  const keep = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach(n => keep.add(n));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach(n => keep.add(n));
  const nums = [...keep].filter(n => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push('gap'); out.push(n); });
  return out;
}
function renderPagination(el, page, pages) {
  if (!el) return;
  if (pages < 2) { el.innerHTML = ''; return; }
  el.innerHTML = `<button type="button" class="page-step" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">‹ Prev</button>${
    pageNumbers(page, pages).map(n => (n === 'gap' ? '<span class="gap" aria-hidden="true">…</span>'
      : `<button type="button" data-page="${n}" ${n === page ? 'aria-current="page"' : ''} aria-label="Page ${n}">${n}</button>`)).join('')
  }<button type="button" class="page-step" data-page="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next page">Next ›</button>`;
}
const onPageClick = (el, handler) => el?.addEventListener('click', e => {
  const button = e.target.closest('button[data-page]');
  if (button && !button.disabled) handler(Number(button.dataset.page));
});

function photoItem(photo, i, showService) {
  const svc = photo.service;
  const label = svc ? (svc.short_name || svc.title) : '';
  return `<figure class="gallery-item">
    <button class="gallery-open" type="button" data-index="${i}" aria-label="View ${esc(photo.title || 'photo')} full screen">
      <img class="gallery-photo" ${imgAttrs(photo.src, { widths: [400, 640, 960, 1280], sizes: '(max-width: 700px) 50vw, 33vw', alt: photo.title ? `${photo.title}${label ? ` – ${label}` : ''}` : 'Studio Thapas photograph' })}>
    </button>
    <figcaption class="gallery-caption"><span>${esc(photo.title || 'Studio Thapas')}</span>${showService && svc ? `<a href="${serviceUrl(svc.id)}#work">${esc(label)}</a>` : ''}</figcaption>
  </figure>`;
}
function createGallery({ grid, pagination, perPage, showService = true, emptyHtml, onPageChange }) {
  let photos = [], page = 1;
  function render() {
    const pages = Math.max(1, Math.ceil(photos.length / perPage));
    page = Math.min(Math.max(1, page), pages);
    const start = (page - 1) * perPage;
    const slice = photos.slice(start, start + perPage);
    grid.innerHTML = slice.length
      ? slice.map((p, i) => photoItem(p, start + i, showService)).join('')
      : `<p class="gallery-empty">${emptyHtml}</p>`;
    renderPagination(pagination, page, pages);
  }
  grid.addEventListener('click', e => {
    const button = e.target.closest('.gallery-open');
    if (button) Lightbox.open(photos, Number(button.dataset.index));
  });
  onPageClick(pagination, n => { page = n; render(); onPageChange?.(page); });
  return {
    set(newPhotos, newPage = 1) { photos = newPhotos; page = newPage; render(); },
    get page() { return page; },
    get pages() { return Math.max(1, Math.ceil(photos.length / perPage)); },
    get total() { return photos.length; },
    range() { return [(page - 1) * perPage + 1, Math.min(photos.length, page * perPage)]; },
  };
}
const skeletonPhotos = n => Array.from({ length: n }, (_, i) => `<div class="skeleton skeleton-photo" style="height:${[260, 340, 200, 300, 240, 380][i % 6]}px"></div>`).join('');
const skeletonPosts = n => '<div class="skeleton skeleton-post"></div>'.repeat(n);

/* ---------- Shared cards ---------- */
function serviceCard(service, number) {
  return `<a class="service-card" href="${serviceUrl(service.id)}">
    <div class="card-media"><img ${imgAttrs(service.cover, { widths: [480, 800, 1200], sizes: '(max-width: 700px) 100vw, (max-width: 950px) 50vw, 33vw', alt: service.title })}></div>
    <div class="card-body"><small>${pad(number)} / ${esc(service.tagline || '')}</small><h3>${esc(service.title)}</h3><p>${esc(service.summary || '')}</p><span class="card-link">Explore <span class="arrow">→</span></span></div>
  </a>`;
}
function packageCard(pkg, href) {
  const featured = Boolean(pkg.featured);
  return `<article class="package-card${featured ? ' featured' : ''}">
    ${featured ? '<span class="popular-tag">POPULAR CHOICE</span>' : ''}
    <p class="package-label">${esc(pkg.label || '')}</p><h3>${esc(pkg.name)}</h3><div class="price">${esc(pkg.price || '')}</div>
    <p>${esc(pkg.summary || '')}</p>
    <ul>${list(pkg.features).filter(Boolean).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    <a class="btn ${featured ? 'gold' : 'outline'} package-cta" href="${esc(href(pkg))}" data-package="${esc(pkg.name)}" data-service="${esc(pkg.service || '')}">Enquire / Book</a>
  </article>`;
}
function renderPackageGrid(grid, packages, href) {
  grid.className = `package-grid${packages.length && packages.length < 5 ? ` count-${packages.length}` : ''}`;
  grid.innerHTML = packages.map(p => packageCard(p, href)).join('');
  reveal($$('.package-card', grid), 0.07);
}
function postCard(post, { featured = false, level = 3 } = {}) {
  const h = `h${level}`;
  const media = post.cover
    ? `<img ${imgAttrs(post.cover, featured
      ? { widths: [640, 960, 1400], sizes: '(max-width: 900px) 100vw, 58vw', alt: post.cover_alt }
      : { widths: [480, 800, 1200], sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw', alt: post.cover_alt })}>`
    : '<span class="post-card-placeholder" aria-hidden="true">ST</span>';
  return `<article class="post-card${featured ? ' featured' : ''}">
    <div class="post-card-media">${media}${featured ? '<span class="post-flag">Featured</span>' : ''}</div>
    <div class="post-card-body">
      <p class="post-meta">${post.category ? `<span class="post-cat">${esc(post.category)}</span>` : ''}<time datetime="${esc(post.date)}">${esc(formatDate(post.date))}</time><span>${post.minutes} min read</span></p>
      <${h} class="post-card-title"><a href="${postUrl(post.slug)}">${esc(post.title)}</a></${h}>
      <p class="post-excerpt">${esc(post.excerpt)}</p>
      <span class="card-link" aria-hidden="true">Read the post <span class="arrow">→</span></span>
    </div>
  </article>`;
}
function renderPosts(grid, posts) {
  grid.innerHTML = posts.map(p => postCard(p)).join('');
  reveal($$('.post-card', grid), 0.07);
}

// Content renders after the browser has already jumped to #anchor, which pushes the
// target down. Re-align instantly, and keep it aligned while photos above it load,
// until the visitor scrolls by themselves.
function scrollToHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (!target) return;
  const html = document.documentElement;
  const align = () => {
    html.style.scrollBehavior = 'auto';
    target.scrollIntoView({ block: 'start' });
    html.style.scrollBehavior = '';
  };
  let userScrolled = false;
  const stop = () => { userScrolled = true; };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(type => addEventListener(type, stop, { once: true, passive: true }));
  align();
  if (!('ResizeObserver' in window)) return;
  const observer = new ResizeObserver(() => { if (!userScrolled) align(); });
  observer.observe(document.body);
  setTimeout(() => observer.disconnect(), 4000);
}

/* ---------- Home: hero slideshow ---------- */
function renderHero(raw) {
  const hero = { ...DEFAULTS.hero, ...(raw || {}) };
  let slides = heroSlides(hero);
  if (!slides.length) slides = heroSlides(DEFAULTS.hero);
  $('#heroEyebrow').textContent = hero.eyebrow || '';
  $('#heroTitle').textContent = hero.title || '';
  $('#heroEmphasis').textContent = hero.title_emphasis || '';
  $('#heroText').textContent = hero.text || '';
  $('#heroContent').classList.add('ready');

  const section = $('#home');
  const media = $('#heroMedia');
  const interval = Math.min(20, Math.max(3, Number(hero.interval) || 6)) * 1000;
  const mode = REDUCED_MOTION || hero.transition === 'fade' ? 'fade' : 'slide';
  section.dataset.transition = mode;
  section.style.setProperty('--hero-interval', `${interval}ms`);
  media.innerHTML = slides.map((s, i) => {
    let attrs = imgAttrs(s.src, { widths: [800, 1400, 2000, 2600], sizes: '100vw', lazy: false, alt: s.alt });
    // Photos after the first load just before they are needed.
    if (i > 0) attrs = attrs.replace(/^src="/, 'data-src="').replace(' srcset="', ' data-srcset="');
    return `<div class="hero-slide${i === 0 ? ' active' : ''}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}"${i ? ' aria-hidden="true"' : ''}><img ${attrs} style="object-position:${esc(s.position)}"${i === 0 ? ' fetchpriority="high"' : ''}></div>`;
  }).join('');
  const els = $$('.hero-slide', media);
  if (els.length < 2) return;

  const load = i => {
    const image = $('img', els[i]);
    if (image.dataset.src) {
      if (image.dataset.srcset) { image.srcset = image.dataset.srcset; delete image.dataset.srcset; }
      image.src = image.dataset.src;
      delete image.dataset.src;
    }
    if (image.complete && image.naturalWidth) return Promise.resolve();
    return new Promise(resolve => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 4000);
    });
  };

  const controls = $('#heroControls');
  const dots = $('#heroDots');
  const pauseBtn = $('#heroPause');
  controls.hidden = false;
  dots.innerHTML = els.map((_, i) => `<button type="button" aria-label="Show photo ${i + 1} of ${els.length}"><span><i></i></span></button>`).join('');
  const dotEls = $$('button', dots);

  let current = 0, busy = false, queued = null, timer = null, startedAt = 0, remaining = interval;
  const holds = new Set();
  const playing = () => !holds.size;
  const restartProgress = () => dotEls.forEach((d, i) => {
    d.classList.remove('run');
    if (i === current) { void d.offsetWidth; d.classList.add('run'); }
  });
  const updateDots = () => dotEls.forEach((d, i) => { d.classList.toggle('active', i === current); d.setAttribute('aria-current', i === current ? 'true' : 'false'); });
  function schedule(ms = interval) {
    clearTimeout(timer);
    remaining = ms;
    startedAt = performance.now();
    restartProgress();
    if (playing()) timer = setTimeout(() => go(current + 1, 1), ms);
    load((current + 1) % els.length);
  }
  function hold(reason) {
    if (holds.has(reason)) return;
    if (playing()) { clearTimeout(timer); remaining -= performance.now() - startedAt; section.classList.add('paused'); }
    holds.add(reason);
  }
  function release(reason) {
    if (!holds.delete(reason) || !playing()) return;
    section.classList.remove('paused');
    startedAt = performance.now();
    remaining = Math.max(400, remaining);
    timer = setTimeout(() => go(current + 1, 1), remaining);
  }
  async function go(n, direction) {
    n = (n + els.length) % els.length;
    if (busy) { queued = [n, direction]; return; } // a click mid-transition runs right after it
    if (n === current) return;
    busy = true;
    clearTimeout(timer);
    await load(n);
    const from = els[current], to = els[n];
    const dir = direction || (n > current ? 1 : -1);
    from.classList.add('leaving');
    from.classList.remove('active');
    from.setAttribute('aria-hidden', 'true');
    to.classList.add('active');
    to.removeAttribute('aria-hidden');
    current = n;
    updateDots();
    const easing = 'cubic-bezier(.77, 0, .18, 1)';
    const animations = mode === 'slide'
      ? [
        to.animate([{ transform: `translate3d(${dir * 100}%, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }], { duration: 1150, easing }),
        from.animate([{ transform: 'translate3d(0, 0, 0)', opacity: 1 }, { transform: `translate3d(${dir * -30}%, 0, 0)`, opacity: 0.55 }], { duration: 1150, easing }),
      ]
      : [to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: REDUCED_MOTION ? 500 : 1300, easing: 'ease' })];
    await Promise.all(animations.map(a => a.finished.catch(() => {})));
    from.classList.remove('leaving');
    busy = false;
    if (queued) { const [qn, qd] = queued; queued = null; if (qn !== current) { go(qn, qd); return; } }
    schedule();
  }

  updateDots();
  dots.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(dotEls.indexOf(b)); });
  dots.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (current + (e.key === 'ArrowRight' ? 1 : -1) + els.length) % els.length;
    go(n, e.key === 'ArrowRight' ? 1 : -1);
    dotEls[n].focus();
  });
  pauseBtn.addEventListener('click', () => {
    const paused = !holds.has('user');
    if (paused) hold('user'); else release('user');
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
  });
  controls.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold('hover'); });
  controls.addEventListener('pointerleave', () => release('hover'));
  controls.addEventListener('focusin', () => hold('focus'));
  controls.addEventListener('focusout', e => { if (!controls.contains(e.relatedTarget)) release('focus'); });
  document.addEventListener('visibilitychange', () => (document.hidden ? hold('hidden') : release('hidden')));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => (entry.isIntersecting ? release('offscreen') : hold('offscreen')), { threshold: 0.15 }).observe(section);
  }
  // Swipe on phones and tablets.
  let touch = null;
  section.addEventListener('touchstart', e => { if (e.touches.length === 1 && !e.target.closest('a, button')) touch = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
  section.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  }, { passive: true });
  schedule();
}

/* ---------- Home ---------- */
function initContactForm(settings, services, packages) {
  const form = $('#bookingForm');
  const serviceSelect = $('#formService');
  const packageSelect = $('#formPackage');
  serviceSelect.innerHTML = services.map(s => `<option value="${esc(s.title)}" data-id="${esc(s.id)}">${esc(s.title)}</option>`).join('') + '<option value="Other">Other</option>';
  packageSelect.innerHTML = '<option value="">Choose a package</option>' + packages
    .map(p => { const label = p.price ? `${p.name} - ${p.price}` : p.name; return `<option value="${esc(label)}" data-name="${esc(p.name)}">${esc(label)}</option>`; }).join('');

  const select = (serviceId, packageName) => {
    if (serviceId) { const o = $$('option', serviceSelect).find(opt => opt.dataset.id === serviceId); if (o) serviceSelect.value = o.value; }
    if (packageName) { const o = $$('option', packageSelect).find(opt => opt.dataset.name === packageName); if (o) packageSelect.value = o.value; }
  };
  const highlight = () => { form.classList.add('highlight'); setTimeout(() => form.classList.remove('highlight'), 1800); };
  const params = new URLSearchParams(location.search);
  if (params.get('service') || params.get('package')) { select(params.get('service'), params.get('package')); highlight(); }

  document.addEventListener('click', e => {
    const cta = e.target.closest('.package-cta');
    if (cta && cta.getAttribute('href') === '#contact') { select(cta.dataset.service, cta.dataset.package); highlight(); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(form);
    const message = `Hello Studio Thapas,\nName: ${data.get('name')}\nPhone: ${data.get('phone')}\nService: ${data.get('service')}\nPackage: ${data.get('package') || 'Not selected'}\nMessage: ${data.get('message') || ''}`;
    window.open(whatsappUrl(settings.whatsapp, message), '_blank', 'noopener');
  });

  $('#contactDetails').innerHTML = `
    <p><b>Call / WhatsApp</b><br><a href="${esc(telUrl(settings.phone))}">${esc(settings.phone)}</a> · <a href="${esc(whatsappUrl(settings.whatsapp))}" ${external}>Chat on WhatsApp ↗</a></p>
    <p><b>Visit our studio</b><br>${esc(settings.address).replace(/\n/g, '<br>')}</p>
    <p><b>Opening hours</b><br>${esc(settings.hours)}</p>`;
}

function initHomeGallery(albums, services, servicesById) {
  const grid = $('#homeGrid');
  const filters = $('#homeFilters');
  const more = $('#homeMore');
  const info = $('#homeGalleryInfo');
  const all = toPhotos(albums, servicesById);
  const counts = new Map();
  all.forEach(p => { if (p.service) counts.set(p.service.id, (counts.get(p.service.id) || 0) + 1); });
  const withPhotos = services.filter(s => counts.get(s.id));
  let active = 'all';
  const updateInfo = () => {
    const [first, last] = gallery.range();
    const svc = servicesById.get(active);
    info.textContent = gallery.total ? `Showing ${first}–${last} of ${gallery.total} ${svc ? `${svc.short_name || svc.title} ` : ''}photos` : '';
  };
  const gallery = createGallery({
    grid, pagination: $('#homePagination'), perPage: HOME_PER_PAGE, emptyHtml: 'New photographs are coming soon.',
    onPageChange: () => { updateInfo(); filters.scrollIntoView({ behavior: scrollBehavior, block: 'start' }); },
  });

  if (!all.length) {
    filters.hidden = true;
    gallery.set([]);
    more.innerHTML = '<p>Explore our services to see what we offer.</p><a class="btn dark-outline" href="#services">View Services</a>';
    return;
  }
  filters.innerHTML = `<button class="gallery-filter active" type="button" data-filter="all" aria-pressed="true">All Photos <span class="count">${all.length}</span></button>${
    withPhotos.map(s => `<button class="gallery-filter" type="button" data-filter="${esc(s.id)}" aria-pressed="false">${esc(s.short_name || s.title)} <span class="count">${counts.get(s.id)}</span></button>`).join('')}`;
  const show = id => {
    active = id;
    $$('.gallery-filter', filters).forEach(b => { const on = b.dataset.filter === id; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    if (id === 'all') {
      // A varied mix: one photo from each album in turn, newest albums first.
      gallery.set(mixPhotos(albums, servicesById));
      more.innerHTML = `<p>Open any service to see everything we've photographed for it, or browse the full gallery by category.</p>
        <a class="btn dark-outline" href="/gallery/">Open Full Gallery <span class="arrow">→</span></a>`;
    } else {
      const svc = servicesById.get(id);
      gallery.set(all.filter(p => p.service && p.service.id === id));
      const name = esc(svc.short_name || svc.title);
      more.innerHTML = `<p>Like what you see? Find out what's included and how to book.</p>
        <div class="button-row"><a class="btn gold" href="${serviceUrl(id)}">About ${name} <span class="arrow">→</span></a><a class="btn dark-outline" href="${galleryUrl(id)}">Open in Gallery</a></div>`;
    }
    updateInfo();
  };
  filters.addEventListener('click', e => { const b = e.target.closest('.gallery-filter'); if (b) show(b.dataset.filter); });
  show('all');
}

function initHome(data, settings) {
  renderHero(data.home?.hero);
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const packages = getPackages(data.packages);

  const serviceGrid = $('#serviceGrid');
  serviceGrid.innerHTML = services.map((s, i) => serviceCard(s, i + 1)).join('');
  reveal($$('.service-card', serviceGrid), 0.07);
  const note = data.home?.services_note;
  if (note) { $('#servicesNote span').textContent = note; $('#servicesNote').hidden = false; }

  $('#packagesIntro').textContent = data.home?.packages_intro || '';
  $('#packagesNote').textContent = data.home?.packages_note || '';
  renderPackageGrid($('#packageGrid'), packages, () => '#contact');
  $('#packages').hidden = !packages.length;

  initHomeGallery(sortAlbums(data.gallery), services, servicesById);

  initContactForm(settings, services, packages);
  applyMeta(pageMeta('home', data));
  scrollToHash();
}

/* ---------- Service page ---------- */
function initService(data, settings) {
  const params = new URLSearchParams(location.search);
  const id = params.get('s');
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const position = services.findIndex(s => s.id === id);
  const svc = services[position];
  applyMeta(pageMeta('service', data, params));

  if (!svc) {
    $$('#main > section').forEach(s => { s.hidden = s.id !== 'svcMissing'; });
    return;
  }
  const name = svc.short_name || svc.title;
  const heroMedia = $('#svcHeroMedia');
  heroMedia.innerHTML = svc.cover ? `<img ${imgAttrs(svc.cover, { widths: [800, 1400, 2000, 2600], sizes: '100vw', lazy: false, alt: svc.title })} fetchpriority="high">` : '';
  $('img', heroMedia)?.classList.add('active');
  $('#svcCrumb').textContent = name;
  $('#svcEyebrow').textContent = `${pad(position + 1)} / ${svc.tagline || 'Service'}`;
  $('#svcTitle').textContent = svc.title;
  $('#svcSummary').textContent = svc.summary || '';

  const book = `/?service=${encodeURIComponent(svc.id)}#contact`;
  const wa = whatsappUrl(settings.whatsapp, `Hello Studio Thapas, I'm interested in ${svc.title}.`);
  ['#svcBook', '#svcEnquire', '#ctaBook'].forEach(sel => $(sel).setAttribute('href', book));
  ['#svcWhatsapp', '#ctaWhatsapp'].forEach(sel => $(sel).setAttribute('href', wa));

  $('#svcDescription').innerHTML = paragraphs(svc.description || svc.summary);
  const highlights = list(svc.highlights).filter(Boolean);
  $('#svcHighlights').innerHTML = highlights.map(h => `<li>${esc(h)}</li>`).join('');
  if (!highlights.length) { $('#svcHighlights').hidden = true; $('.svc-aside-title').textContent = 'Plan your session'; }

  const packages = getPackages(data.packages).filter(p => p.service === svc.id);
  if (packages.length) {
    $('#svcPackages').hidden = false;
    renderPackageGrid($('#svcPackageGrid'), packages, p => `/?service=${encodeURIComponent(svc.id)}&package=${encodeURIComponent(p.name)}#contact`);
  }

  const photos = toPhotos(sortAlbums(data.gallery).filter(a => a.service === svc.id), servicesById);
  $('#workEyebrow').textContent = photos.length ? `${name} · ${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}` : name;
  $('#workTitle').innerHTML = `Our ${esc(name)} <em>work</em>`;
  $('#workInfo').textContent = photos.length ? 'Click any photo to view it full screen and zoom in.' : '';
  const workSection = $('#work');
  const gallery = createGallery({
    grid: $('#svcGrid'), pagination: $('#svcPagination'), perPage: SERVICE_PER_PAGE, showService: false,
    emptyHtml: 'Photos for this service are coming soon. <a class="text-link" href="/gallery/">Browse the full gallery <span class="arrow">→</span></a>',
    onPageChange: page => {
      const url = new URL(location.href);
      url.searchParams.set('page', page);
      url.hash = 'work';
      history.pushState({ page }, '', url);
      workSection.scrollIntoView({ behavior: scrollBehavior });
    },
  });
  gallery.set(photos, pageParam());
  addEventListener('popstate', () => gallery.set(photos, pageParam()));

  const others = services.filter(s => s.id !== svc.id);
  const start = others.findIndex(s => services.indexOf(s) > position);
  const related = Array.from({ length: Math.min(3, others.length) }, (_, i) => others[((start < 0 ? 0 : start) + i) % others.length]);
  $('#relatedGrid').innerHTML = related.map(s => serviceCard(s, services.indexOf(s) + 1)).join('');
  $('#related').hidden = !related.length;
  reveal($$('.service-card', $('#relatedGrid')), 0.08);
  scrollToHash();
}

/* ---------- Gallery page ---------- */
function initGalleryPage(data) {
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const all = toPhotos(sortAlbums(data.gallery), servicesById);
  const counts = new Map();
  all.forEach(p => { if (p.service) counts.set(p.service.id, (counts.get(p.service.id) || 0) + 1); });
  const filters = $('#galleryFilters');
  const info = $('#galleryInfo');
  const serviceLink = $('#galleryServiceLink');
  const filterSection = filters.closest('section');

  filters.innerHTML = `<button class="gallery-filter" type="button" data-filter="">All Photos <span class="count">${all.length}</span></button>${
    services.filter(s => counts.get(s.id)).map(s => `<button class="gallery-filter" type="button" data-filter="${esc(s.id)}">${esc(s.short_name || s.title)} <span class="count">${counts.get(s.id)}</span></button>`).join('')}`;
  filters.hidden = !all.length;

  const readState = () => {
    const p = new URLSearchParams(location.search);
    const service = servicesById.has(p.get('service')) ? p.get('service') : '';
    return { service, page: Math.max(1, parseInt(p.get('page'), 10) || 1) };
  };
  const writeState = state => {
    const url = new URL(location.href);
    url.search = '';
    if (state.service) url.searchParams.set('service', state.service);
    if (state.page > 1) url.searchParams.set('page', state.page);
    history.pushState(state, '', url);
  };
  let state = readState();
  const gallery = createGallery({
    grid: $('#galleryGrid'), pagination: $('#galleryPagination'), perPage: GALLERY_PER_PAGE,
    emptyHtml: 'New photographs are coming soon.',
    onPageChange: page => { state = { ...state, page }; writeState(state); update(false); filterSection.scrollIntoView({ behavior: scrollBehavior }); },
  });
  function update(rerender = true) {
    const svc = servicesById.get(state.service);
    const photos = svc ? all.filter(p => p.service && p.service.id === svc.id) : all;
    if (rerender) gallery.set(photos, state.page);
    state.page = gallery.page;
    $$('.gallery-filter', filters).forEach(b => { const on = b.dataset.filter === state.service; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    const [first, last] = gallery.range();
    info.textContent = gallery.total ? `Showing ${first}–${last} of ${gallery.total} ${svc ? `${svc.short_name || svc.title} ` : ''}photos` : '';
    serviceLink.hidden = !svc;
    if (svc) { serviceLink.href = serviceUrl(svc.id); serviceLink.innerHTML = `About ${esc(svc.short_name || svc.title)} <span class="arrow">→</span>`; }
    applyMeta(pageMeta('gallery', data, new URLSearchParams(location.search)));
  }
  filters.addEventListener('click', e => {
    const b = e.target.closest('.gallery-filter');
    if (!b) return;
    state = { service: b.dataset.filter, page: 1 };
    writeState(state);
    update();
  });
  addEventListener('popstate', () => { state = readState(); update(); });
  update();
}

/* ---------- Blog page ---------- */
function initBlogPage(data) {
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const posts = getPosts(data.blog, servicesById);
  const cats = categories(posts);
  const input = $('#blogSearch');
  const clearBtn = $('#blogSearchClear');
  const filters = $('#blogFilters');
  const info = $('#blogInfo');
  const resetBtn = $('#blogReset');
  const featuredEl = $('#blogFeatured');
  const grid = $('#blogGrid');
  const pagination = $('#blogPagination');
  const section = $('#posts');

  const readState = () => {
    const p = new URLSearchParams(location.search);
    return {
      q: text(p.get('q')),
      category: cats.some(c => c.slug === p.get('category')) ? p.get('category') : '',
      tag: text(p.get('tag')),
      page: Math.max(1, parseInt(p.get('page'), 10) || 1),
    };
  };
  const writeState = (replace = false) => {
    const url = new URL(location.href);
    url.search = '';
    if (state.q) url.searchParams.set('q', state.q);
    if (state.category) url.searchParams.set('category', state.category);
    if (state.tag) url.searchParams.set('tag', state.tag);
    if (state.page > 1) url.searchParams.set('page', state.page);
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
  };
  let state = readState();
  input.value = state.q;

  filters.innerHTML = cats.length > 1 ? `<button class="gallery-filter" type="button" data-category="">All Posts <span class="count">${posts.length}</span></button>${
    cats.map(c => `<button class="gallery-filter" type="button" data-category="${esc(c.slug)}">${esc(c.name)} <span class="count">${c.count}</span></button>`).join('')}` : '';
  filters.hidden = cats.length < 2;

  function render() {
    let found = posts;
    const cat = cats.find(c => c.slug === state.category);
    if (cat) found = found.filter(p => p.category === cat.name);
    if (state.tag) found = found.filter(p => p.tags.some(t => t.toLowerCase() === state.tag.toLowerCase()));
    found = searchPosts(found, state.q);
    const filtered = Boolean(state.q || cat || state.tag);
    let featured = null;
    if (!filtered && found.length > 1) { featured = found.find(p => p.featured) || found[0]; found = found.filter(p => p !== featured); }
    const pages = Math.max(1, Math.ceil(found.length / BLOG_PER_PAGE));
    state.page = Math.min(state.page, pages);
    const slice = found.slice((state.page - 1) * BLOG_PER_PAGE, state.page * BLOG_PER_PAGE);

    featuredEl.innerHTML = featured && state.page === 1 ? postCard(featured, { featured: true, level: 2 }) : '';
    grid.innerHTML = slice.map(p => postCard(p)).join('');
    if (!slice.length && !featuredEl.innerHTML) {
      grid.innerHTML = posts.length
        ? `<div class="blog-empty"><p class="eyebrow">NOTHING FOUND</p><h2>No posts match <em>${esc(state.q || state.tag || cat?.name || 'that')}</em></h2><p>Try a different word, or browse all posts. You can also explore our <a href="/gallery/">gallery</a> or <a href="/#services">services</a>.</p><button type="button" class="btn dark-outline" data-reset>Show All Posts</button></div>`
        : '<div class="blog-empty"><p class="eyebrow">COMING SOON</p><h2>New posts are <em>on the way</em></h2><p>In the meantime, browse our <a href="/gallery/">gallery</a> or <a href="/#services">services</a>.</p></div>';
    }
    renderPagination(pagination, state.page, pages);
    reveal([...$$('.post-card', grid), ...$$('.post-card', featuredEl)], 0.06);

    const count = found.length + (featured ? 1 : 0);
    const parts = [state.q && `matching “${esc(state.q)}”`, cat && `in ${esc(cat.name)}`, state.tag && `tagged “${esc(state.tag)}”`].filter(Boolean);
    info.innerHTML = filtered ? `<b>${count}</b> ${count === 1 ? 'post' : 'posts'} ${parts.join(' ')}` : posts.length ? `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}` : '';
    resetBtn.hidden = !filtered;
    clearBtn.hidden = !input.value;
    $$('.gallery-filter', filters).forEach(b => { const on = b.dataset.category === state.category && !state.tag; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    applyMeta(pageMeta('blog', data, new URLSearchParams(location.search)));
  }
  const reset = () => { state = { q: '', category: '', tag: '', page: 1 }; input.value = ''; writeState(); render(); };

  let typing = null;
  input.addEventListener('input', () => {
    clearBtn.hidden = !input.value;
    clearTimeout(typing);
    typing = setTimeout(() => { state = { ...state, q: text(input.value), page: 1 }; writeState(true); render(); }, 220);
  });
  $('#blogSearchForm').addEventListener('submit', e => {
    e.preventDefault();
    clearTimeout(typing);
    state = { ...state, q: text(input.value), page: 1 };
    writeState();
    render();
    input.blur();
    section.scrollIntoView({ behavior: scrollBehavior });
  });
  clearBtn.addEventListener('click', () => { input.value = ''; state = { ...state, q: '', page: 1 }; writeState(); render(); input.focus(); });
  resetBtn.addEventListener('click', reset);
  grid.addEventListener('click', e => { if (e.target.closest('[data-reset]')) reset(); });
  filters.addEventListener('click', e => {
    const b = e.target.closest('.gallery-filter');
    if (!b) return;
    state = { ...state, category: b.dataset.category, tag: '', page: 1 };
    writeState();
    render();
  });
  onPageClick(pagination, n => { state = { ...state, page: n }; writeState(); render(); section.scrollIntoView({ behavior: scrollBehavior }); });
  addEventListener('popstate', () => { state = readState(); input.value = state.q; render(); });
  render();
}

/* ---------- Blog post page ---------- */
function initPostPage(data, settings) {
  const params = new URLSearchParams(location.search);
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const posts = getPosts(data.blog, servicesById);
  const index = posts.findIndex(p => p.slug === params.get('p'));
  const post = posts[index];
  applyMeta(pageMeta('post', data, params));
  if (!post) {
    $$('#main > *').forEach(el => { el.hidden = el.id !== 'postMissing'; });
    return;
  }

  // Article
  $('#postCrumb').textContent = post.title;
  const catLink = $('#postCategory');
  catLink.textContent = post.category || 'Blog';
  catLink.href = post.category ? `/blog/?category=${encodeURIComponent(slugify(post.category))}` : '/blog/';
  $('#postTitle').textContent = post.title;
  $('#postExcerpt').textContent = post.excerpt;
  $('#postMeta').innerHTML = `<span>${esc(post.author)}</span><time datetime="${esc(post.date)}">${esc(formatDate(post.date))}</time><span>${post.minutes} min read</span>`;
  const cover = $('#postCover');
  cover.innerHTML = post.cover ? `<img ${imgAttrs(post.cover, { widths: [800, 1200, 1800, 2400], sizes: '(max-width: 1180px) 100vw, 1100px', lazy: false, alt: post.cover_alt })} fetchpriority="high">` : '';
  cover.closest('.post-cover-wrap').hidden = !post.cover;

  const body = $('#postBody');
  body.innerHTML = renderMarkdown(post.body);
  const bodyImages = $$('img', body);
  bodyImages.forEach((image, i) => {
    const src = image.getAttribute('src');
    image.dataset.fallback = src;
    if (sized(src, 800) !== src) {
      image.srcset = [640, 960, 1400].map(w => `${sized(src, w)} ${w}w`).join(', ');
      image.sizes = '(max-width: 860px) 100vw, 860px';
      image.src = sized(src, 960);
    }
    image.classList.add('zoomable');
    image.tabIndex = 0;
    image.setAttribute('role', 'button');
    image.setAttribute('aria-label', `View ${image.alt || 'photo'} full screen`);
    image.dataset.index = i;
  });
  const bodyPhotos = bodyImages.map(image => ({ src: image.dataset.fallback, title: image.alt || post.title, service: null }));
  const openBodyImage = image => Lightbox.open(bodyPhotos, Number(image.dataset.index));
  body.addEventListener('click', e => { const image = e.target.closest('img.zoomable'); if (image) openBodyImage(image); });
  body.addEventListener('keydown', e => { const image = e.target.closest('img.zoomable'); if (image && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openBodyImage(image); } });

  $('#postTags').innerHTML = post.tags.length ? `<span class="post-tags-label">Tagged</span>${post.tags.map(t => `<a href="/blog/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}` : '';

  // Share
  const pageUrl = `${location.origin}${postUrl(post.slug)}`;
  const share = $('#postShare');
  share.innerHTML = `<span class="post-tags-label">Share</span>
    <a class="share-btn" href="${esc(`https://wa.me/?text=${encodeURIComponent(`${post.title} ${pageUrl}`)}`)}" ${external} aria-label="Share on WhatsApp">${WHATSAPP_ICON}</a>
    <a class="share-btn" href="${esc(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`)}" ${external} aria-label="Share on Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.4v3.2h2.8V22h3.3Z"/></svg></a>
    <button class="share-btn" type="button" data-copy aria-label="Copy link"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    ${navigator.share ? '<button class="share-btn share-native" type="button" data-native>Share…</button>' : ''}
    <span class="share-status" role="status"></span>`;
  share.addEventListener('click', async e => {
    const status = $('.share-status', share);
    if (e.target.closest('[data-copy]')) {
      try { await navigator.clipboard.writeText(pageUrl); status.textContent = 'Link copied'; } catch { status.textContent = pageUrl; }
      setTimeout(() => { status.textContent = ''; }, 2500);
    } else if (e.target.closest('[data-native]')) {
      navigator.share({ title: post.title, text: post.excerpt, url: pageUrl }).catch(() => {});
    }
  });

  // Previous / next
  const newer = posts[index - 1], older = posts[index + 1];
  const pagerLink = (p, label, cls) => (p ? `<a class="pager-link ${cls}" href="${postUrl(p.slug)}">${p.cover ? `<img ${imgAttrs(p.cover, { widths: [240, 400], sizes: '120px', alt: '' })}>` : ''}<span><small>${label}</small><b>${esc(p.title)}</b></span></a>` : '<span></span>');
  const pager = $('#postPager');
  pager.innerHTML = pagerLink(older, '← Previous post', 'prev') + pagerLink(newer, 'Next post →', 'next');
  pager.hidden = !newer && !older;

  // The service this post is about: details, packages and photos, so readers can go on to book.
  const svc = post.service;
  if (svc) {
    const name = svc.short_name || svc.title;
    $('#postService').hidden = false;
    $('#postServiceTitle').innerHTML = `Explore <em>${esc(name)}</em>`;
    const link = $('#postServiceLink');
    link.href = serviceUrl(svc.id);
    link.innerHTML = `ABOUT ${esc(name.toUpperCase())} <span class="arrow">→</span>`;
    $('#postServiceCard').innerHTML = `
      <a class="service-feature-media" href="${serviceUrl(svc.id)}" tabindex="-1" aria-hidden="true"><img ${imgAttrs(svc.cover, { widths: [480, 800, 1200], sizes: '(max-width: 800px) 100vw, 40vw', alt: '' })}></a>
      <div class="service-feature-body">
        <p class="eyebrow">${esc(svc.tagline || 'Service')}</p>
        <h3><a href="${serviceUrl(svc.id)}">${esc(svc.title)}</a></h3>
        <p>${esc(svc.summary || '')}</p>
        ${list(svc.highlights).length ? `<ul class="check-list">${list(svc.highlights).slice(0, 4).map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
        <div class="button-row"><a class="btn gold" href="${serviceUrl(svc.id)}">See Details &amp; Photos</a><a class="btn dark-outline" href="/?service=${encodeURIComponent(svc.id)}#contact">Enquire</a></div>
      </div>`;
    const pkgs = getPackages(data.packages).filter(p => p.service === svc.id);
    if (pkgs.length) {
      // Up to three packages, centred on the "Popular choice".
      const star = Math.max(0, pkgs.findIndex(p => p.featured));
      const from = Math.max(0, Math.min(star - 1, pkgs.length - 3));
      renderPackageGrid($('#postPackages'), pkgs.slice(from, from + 3), p => `/?service=${encodeURIComponent(svc.id)}&package=${encodeURIComponent(p.name)}#contact`);
      if (pkgs.length > 3) $('#postPackages').insertAdjacentHTML('afterend', `<p class="section-foot"><a class="text-link" href="${serviceUrl(svc.id)}#svcPackages">COMPARE ALL ${pkgs.length} PACKAGES <span class="arrow">→</span></a></p>`);
    }
  }

  const albums = sortAlbums(data.gallery);
  // Photos from the post's service; if it has only a few yet, show a mix of recent work instead.
  const servicePhotos = svc ? toPhotos(albums.filter(a => a.service === svc.id), servicesById) : [];
  const useService = servicePhotos.length >= 4;
  const photos = useService ? servicePhotos
    : [...servicePhotos, ...mixPhotos(albums.filter(a => a.service !== svc?.id), servicesById, 24)].slice(0, 24);
  if (photos.length) {
    $('#postGallery').hidden = false;
    if (useService) {
      const name = svc.short_name || svc.title;
      $('#postGalleryEyebrow').textContent = `${name.toUpperCase()} · ${photos.length} ${photos.length === 1 ? 'PHOTO' : 'PHOTOS'}`;
      $('#postGalleryTitle').innerHTML = `Our ${esc(name)} <em>work</em>`;
      const link = $('#postGalleryLink');
      link.href = `${serviceUrl(svc.id)}#work`;
      link.innerHTML = `SEE ALL ${esc(name.toUpperCase())} PHOTOS <span class="arrow">→</span>`;
    }
    const strip = $('#postPhotos');
    strip.innerHTML = photos.slice(0, 8).map((p, i) => `<button type="button" class="strip-photo" data-index="${i}" aria-label="View ${esc(p.title || 'photo')} full screen"><img ${imgAttrs(p.src, { widths: [320, 480, 720], sizes: '(max-width: 700px) 50vw, 25vw', alt: p.title || 'Studio Thapas photograph' })}></button>`).join('');
    strip.addEventListener('click', e => { const b = e.target.closest('.strip-photo'); if (b) Lightbox.open(photos, Number(b.dataset.index)); });
    reveal($$('.strip-photo', strip), 0.04);
  }

  const related = relatedPosts(post, posts, 3);
  $('#postRelated').hidden = !related.length;
  renderPosts($('#relatedPosts'), related);

  $('#postBook').href = svc ? `/?service=${encodeURIComponent(svc.id)}#contact` : '/#contact';
  $('#postWhatsapp').href = whatsappUrl(settings.whatsapp, `Hello Studio Thapas, I read "${post.title}" on your website and would like to know more.`);

  // Reading progress bar under the header.
  const bar = $('#readProgress');
  const article = $('#post');
  const onScroll = () => {
    const rect = article.getBoundingClientRect();
    const total = rect.height - innerHeight * 0.6;
    bar.style.transform = `scaleX(${Math.min(1, Math.max(0, -rect.top / Math.max(1, total)))})`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();
}

/* ---------- Boot ---------- */
async function boot() {
  initHeader();
  const needs = {
    home: ['settings', 'seo', 'home', 'services', 'packages', 'gallery'],
    service: ['settings', 'seo', 'services', 'packages', 'gallery'],
    gallery: ['settings', 'seo', 'services', 'gallery'],
    blog: ['settings', 'seo', 'services', 'blog'],
    post: ['settings', 'seo', 'services', 'packages', 'gallery', 'blog'],
  }[PAGE] || ['settings'];

  if (PAGE === 'home') { $('#serviceGrid').innerHTML = '<div class="skeleton skeleton-card"></div>'.repeat(6); $('#homeGrid').innerHTML = skeletonPhotos(6); }
  if (PAGE === 'service') $('#svcGrid').innerHTML = skeletonPhotos(6);
  if (PAGE === 'gallery') $('#galleryGrid').innerHTML = skeletonPhotos(9);
  if (PAGE === 'blog') $('#blogGrid').innerHTML = skeletonPosts(3);
  reveal($$('.reveal'));

  const data = await loadAll(needs);
  const settings = getSettings(data.settings);
  renderFooter(settings);
  renderFloating(settings);
  if (PAGE === 'home') initHome(data, settings);
  else if (PAGE === 'service') initService(data, settings);
  else if (PAGE === 'gallery') initGalleryPage(data);
  else if (PAGE === 'blog') initBlogPage(data);
  else if (PAGE === 'post') initPostPage(data, settings);
}
boot();
