/* Content helpers shared by the browser (script.js) and the Cloudflare Worker (worker.js).
   They turn the JSON written by the admin (/content/*.json) into ready-to-use lists. */
import { plainText, readingTime, slugify, escapeHtml } from './markdown.js';

export { slugify };
export const esc = escapeHtml;
export const list = value => (Array.isArray(value) ? value : []);
export const text = value => String(value ?? '').trim();

export const serviceUrl = id => `/service/?s=${encodeURIComponent(id)}`;
export const postUrl = slug => `/blog/post/?p=${encodeURIComponent(slug)}`;
export const galleryUrl = id => (id ? `/gallery/?service=${encodeURIComponent(id)}` : '/gallery/');

export function truncate(value, max = 160) {
  const s = text(value).replace(/\s+/g, ' ');
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).replace(/[\s,.;:–—-]+$/, '')}…`;
}

// "2026-11-17" -> "17 Nov 2026" (dates are calendar days, so they are read in UTC).
export function formatDate(value) {
  const d = parseDate(value);
  return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
}
export function parseDate(value) {
  const m = text(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}
export const isoDate = value => (parseDate(value) ? parseDate(value).toISOString().slice(0, 10) : '');

export const getServices = raw => list(raw).filter(s => s && s.id && s.title);
export const getPackages = raw => list(raw).filter(p => p && p.name);

export const sortAlbums = raw => list(raw)
  .map((album, i) => ({ ...album, photos: list(album?.photos).filter(Boolean), order: i }))
  .filter(album => album.photos.length)
  .sort((a, b) => text(b.date).localeCompare(text(a.date)) || a.order - b.order);

export const toPhotos = (albums, servicesById) => albums.flatMap(album => album.photos.map(src => ({
  src, title: album.title || '', date: album.date || '', service: servicesById.get(album.service) || null,
})));

// A varied selection: one photo from each album in turn, newest albums first.
export function mixPhotos(albums, servicesById, limit = Infinity) {
  const queues = albums.map(album => toPhotos([album], servicesById));
  const out = [];
  while (out.length < limit && queues.some(q => q.length)) queues.forEach(q => { if (q.length && out.length < limit) out.push(q.shift()); });
  return out;
}

// Hero photos: new "slides" list ({image, alt, position}) or the older plain "images" list.
const FOCUS = { center: 'center 42%', top: 'center 18%', bottom: 'center 82%', left: '25% center', right: '75% center' };
export function heroSlides(hero) {
  const raw = list(hero?.slides).length ? list(hero.slides) : list(hero?.images);
  return raw.map(item => (typeof item === 'string' ? { image: item } : item || {}))
    .filter(item => text(item.image))
    .map(item => ({ src: text(item.image), alt: text(item.alt), position: FOCUS[item.position] || FOCUS.center }));
}

export function getPosts(raw, servicesById = new Map()) {
  const seen = new Set();
  return list(raw)
    .filter(p => p && text(p.title) && !p.draft)
    .map((p, order) => {
      const body = text(p.body);
      const plain = plainText(body);
      const tags = (Array.isArray(p.tags) ? p.tags : text(p.tags).split(',')).map(text).filter(Boolean);
      return {
        ...p,
        title: text(p.title),
        slug: slugify(p.slug || p.title),
        date: isoDate(p.date),
        updated: isoDate(p.updated) || isoDate(p.date),
        category: text(p.category),
        tags,
        cover: text(p.cover),
        cover_alt: text(p.cover_alt) || text(p.title),
        author: text(p.author) || 'Studio Thapas',
        excerpt: text(p.excerpt) || truncate(plain, 180),
        body,
        plain,
        minutes: readingTime(plain),
        service: servicesById.get(p.service) || null,
        serviceId: text(p.service),
        seo: p.seo || {},
        order,
      };
    })
    .filter(p => p.slug && !seen.has(p.slug) && seen.add(p.slug))
    .sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order);
}

export const categories = posts => {
  const counts = new Map();
  posts.forEach(p => { if (p.category) counts.set(p.category, (counts.get(p.category) || 0) + 1); });
  return [...counts].map(([name, count]) => ({ name, slug: slugify(name), count }));
};

// Posts most like this one: same service, then category, then shared tags, then newest.
export function relatedPosts(post, posts, limit = 3) {
  const tags = new Set(post.tags.map(t => t.toLowerCase()));
  return posts.filter(p => p.slug !== post.slug)
    .map((p, i) => ({
      p, i,
      score: (post.serviceId && p.serviceId === post.serviceId ? 4 : 0)
        + (post.category && p.category === post.category ? 3 : 0)
        + p.tags.filter(t => tags.has(t.toLowerCase())).length,
    }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map(x => x.p);
}

// Search: every word must appear somewhere; matches in the title rank highest.
export function searchPosts(posts, query) {
  const words = text(query).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) return posts;
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  return posts.map((p, i) => {
    const title = norm(p.title);
    const meta = norm([p.excerpt, p.category, p.tags.join(' '), p.service?.title, p.service?.short_name].join(' '));
    const body = norm(p.plain);
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 5;
      else if (meta.includes(w)) score += 3;
      else if (body.includes(w)) score += 1;
      else return null;
    }
    return { p, i, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score || a.i - b.i).map(x => x.p);
}

// "रु. 1,20,000" -> 120000
export function priceNumber(price) {
  const m = text(price).match(/\d[\d,]*(\.\d+)?/);
  return m ? Number(m[0].replace(/,/g, '')) : null;
}
