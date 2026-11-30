/* Studio Thapas Cloudflare Worker.
   Runs only for the page addresses listed under "run_worker_first" in wrangler.jsonc;
   photos, CSS, JS and content files are served directly as before.
   For each page it fills in the title, description, social sharing tags and Google
   structured data from /content/*.json (so they always match the admin), and adds the
   main text to the HTML. It also serves /sitemap.xml and /blog/feed.xml.
   If anything goes wrong, the plain page is served unchanged. */
import { pageMeta, shareImage, absUrl, SITE, SITE_NAME } from './lib/seo.js';
import { renderMarkdown, markdownImages } from './lib/markdown.js';
import {
  esc, list, text, getServices, sortAlbums, toPhotos, getPosts, heroSlides, formatDate,
  serviceUrl, postUrl, galleryUrl,
} from './lib/content.js';

const CONTENT = ['settings', 'home', 'services', 'packages', 'gallery', 'blog', 'seo'];
const PAGES = { '/': 'home', '/index.html': 'home', '/service/': 'service', '/gallery/': 'gallery', '/blog/': 'blog', '/blog/post/': 'post' };

// Content only changes with a new deploy, and each deploy starts fresh copies of the Worker,
// so it is safe to keep the loaded content in memory.
let cached = null;
async function loadContent(env, origin) {
  if (cached) return cached;
  const results = await Promise.all(CONTENT.map(async name => {
    const res = await env.ASSETS.fetch(new Request(`${origin}/content/${name}.json`));
    if (res.status === 404) return [name, null, true];
    if (!res.ok) return [name, null, false];
    return [name, await res.json(), true];
  }));
  const data = Object.fromEntries(results.map(([name, value]) => [name, value]));
  if (results.every(([, , ok]) => ok)) cached = data;
  return data;
}

const json = value => JSON.stringify(value).replace(/</g, '\\u003c');

function headHtml(meta) {
  const image = shareImage(meta.image);
  const place = meta.place || {};
  const metaTag = (attr, key, value) => (text(value) ? `<meta ${attr}="${key}" content="${esc(value)}">` : '');
  const tags = [
    // Search engines
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    meta.keywords?.length && `<meta name="keywords" content="${esc(meta.keywords.join(', '))}">`,
    `<meta name="robots" content="${esc(meta.robots)}">`,
    `<meta name="googlebot" content="${esc(meta.robots)}">`,
    `<link rel="canonical" href="${esc(meta.canonical)}">`,
    `<link rel="alternate" hreflang="en" href="${esc(meta.canonical)}"><link rel="alternate" hreflang="x-default" href="${esc(meta.canonical)}">`,
    meta.googleVerification && `<meta name="google-site-verification" content="${esc(meta.googleVerification)}">`,
    `<meta name="author" content="${esc(meta.article?.author || SITE_NAME)}">`,
    `<meta name="publisher" content="${SITE_NAME}">`,
    `<meta name="copyright" content="${SITE_NAME}">`,
    `<meta name="application-name" content="${SITE_NAME}"><meta name="apple-mobile-web-app-title" content="${SITE_NAME}">`,
    `<meta name="referrer" content="strict-origin-when-cross-origin">`,
    // Location (local search)
    metaTag('name', 'geo.region', place.region),
    metaTag('name', 'geo.placename', place.locality || place.country),
    place.lat != null && `<meta name="geo.position" content="${place.lat};${place.lng}"><meta name="ICBM" content="${place.lat}, ${place.lng}">`,
    // Sharing (WhatsApp, Facebook, Messenger, LinkedIn, Viber...)
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="en_GB">`,
    `<meta property="og:type" content="${meta.type}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    `<meta property="og:url" content="${esc(meta.canonical)}">`,
    `<meta property="og:image" content="${esc(image.url)}"><meta property="og:image:secure_url" content="${esc(image.url)}">`,
    image.width && `<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="${image.width}"><meta property="og:image:height" content="${image.height}">`,
    `<meta property="og:image:alt" content="${esc(meta.imageAlt)}">`,
    `<link rel="image_src" href="${esc(image.url)}">`,
    ...(meta.type === 'website' ? [
      metaTag('property', 'business:contact_data:street_address', place.street),
      metaTag('property', 'business:contact_data:locality', place.locality),
      metaTag('property', 'business:contact_data:country_name', place.country),
      metaTag('property', 'business:contact_data:phone_number', place.phone),
      metaTag('property', 'business:contact_data:website', `${SITE}/`),
      place.lat != null && `<meta property="place:location:latitude" content="${place.lat}"><meta property="place:location:longitude" content="${place.lng}">`,
    ] : []),
    // X / Twitter
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(meta.title)}">`,
    `<meta name="twitter:description" content="${esc(meta.description)}">`,
    `<meta name="twitter:image" content="${esc(image.url)}">`,
    `<meta name="twitter:image:alt" content="${esc(meta.imageAlt)}">`,
    ...(meta.article ? [
      meta.article.published && `<meta property="article:published_time" content="${esc(meta.article.published)}">`,
      meta.article.modified && `<meta property="article:modified_time" content="${esc(meta.article.modified)}">`,
      meta.article.section && `<meta property="article:section" content="${esc(meta.article.section)}">`,
      ...list(meta.article.tags).map(t => `<meta property="article:tag" content="${esc(t)}">`),
      `<meta property="article:author" content="${esc(meta.article.author)}">`,
      `<meta property="article:publisher" content="${SITE}/">`,
      `<meta name="twitter:label1" content="Reading time"><meta name="twitter:data1" content="${esc(meta.article.minutes)} min read">`,
    ] : []),
    `<link rel="alternate" type="application/rss+xml" title="Studio Thapas Blog" href="${SITE}/blog/feed.xml">`,
    meta.jsonld.length && `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': meta.jsonld })}</script>`,
  ];
  return tags.filter(Boolean).join('\n  ');
}

// Puts HTML inside an empty element with the given id, e.g. <h1 id="postTitle"></h1>.
const fill = (html, id, inner) => (inner ? html.replace(new RegExp(`(<([a-z0-9]+)\\b[^>]*\\bid="${id}"[^>]*>)\\s*(</\\2>)`), (_, open, __, close) => `${open}${inner}${close}`) : html);
const paragraphs = value => text(value).split(/\n\s*\n/).filter(Boolean).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');

function prerender(page, html, meta, data) {
  if (page === 'home') {
    const hero = data.home?.hero || {};
    html = fill(html, 'heroEyebrow', esc(hero.eyebrow));
    html = fill(html, 'heroTitle', esc(hero.title));
    html = fill(html, 'heroEmphasis', esc(hero.title_emphasis));
    html = fill(html, 'heroText', esc(hero.text));
  } else if (page === 'service' && meta.entity) {
    const svc = meta.entity;
    html = fill(html, 'svcCrumb', esc(svc.short_name || svc.title));
    html = fill(html, 'svcEyebrow', esc(svc.tagline));
    html = fill(html, 'svcTitle', esc(svc.title));
    html = fill(html, 'svcSummary', esc(svc.summary));
    html = fill(html, 'svcDescription', paragraphs(svc.description || svc.summary));
    html = fill(html, 'svcHighlights', list(svc.highlights).filter(Boolean).map(h => `<li>${esc(h)}</li>`).join(''));
  } else if (page === 'post' && meta.entity) {
    const post = meta.entity;
    html = fill(html, 'postCrumb', esc(post.title));
    html = fill(html, 'postCategory', esc(post.category || 'Blog'));
    html = fill(html, 'postTitle', esc(post.title));
    html = fill(html, 'postExcerpt', esc(post.excerpt));
    html = fill(html, 'postMeta', `<span>${esc(post.author)}</span><time datetime="${esc(post.date)}">${esc(formatDate(post.date))}</time><span>${post.minutes} min read</span>`);
    html = fill(html, 'postBody', renderMarkdown(post.body));
  }
  return html;
}

async function renderPage(request, env, page, url) {
  // Ask for the full file every time: the template rarely changes but the content does.
  const headers = new Headers(request.headers);
  headers.delete('if-none-match');
  headers.delete('if-modified-since');
  const asset = await env.ASSETS.fetch(new Request(url.href, { headers, method: 'GET' }));
  if (asset.status !== 200 || !(asset.headers.get('content-type') || '').includes('text/html')) return asset;
  const data = await loadContent(env, url.origin);
  const meta = pageMeta(page, data, url.searchParams);
  let html = await asset.text();
  html = html.replace(/<!-- SEO -->[\s\S]*?<!-- \/SEO -->/, headHtml(meta));
  html = prerender(page, html, meta, data);
  const out = new Headers(asset.headers);
  ['content-length', 'etag', 'last-modified', 'content-encoding'].forEach(h => out.delete(h));
  out.set('content-type', 'text/html; charset=utf-8');
  out.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(request.method === 'HEAD' ? null : html, { status: meta.status || 200, headers: out });
}

/* ---------- Sitemap and RSS ---------- */
const xml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const latest = dates => dates.filter(Boolean).sort().pop() || '';

function sitemap(data) {
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const albums = sortAlbums(data.gallery);
  const posts = getPosts(data.blog, servicesById);
  const photosOf = id => toPhotos(albums.filter(a => !id || a.service === id), servicesById);
  const albumDate = id => latest(albums.filter(a => !id || a.service === id).map(a => text(a.date).slice(0, 10)));
  const urls = [
    { loc: '/', lastmod: latest([albumDate(), posts[0]?.date]), priority: '1.0', images: [...heroSlides(data.home?.hero).map(s => s.src), ...services.map(s => s.cover)] },
    ...services.map(s => ({ loc: serviceUrl(s.id), lastmod: albumDate(s.id), priority: '0.9', images: [s.cover, ...photosOf(s.id).map(p => p.src)] })),
    { loc: '/gallery/', lastmod: albumDate(), priority: '0.8', images: photosOf().map(p => p.src) },
    ...services.filter(s => photosOf(s.id).length).map(s => ({ loc: galleryUrl(s.id), lastmod: albumDate(s.id), priority: '0.6', images: [] })),
    ...(posts.length ? [{ loc: '/blog/', lastmod: latest(posts.map(p => p.updated)), priority: '0.8', images: [] }] : []),
    ...posts.map(p => ({ loc: postUrl(p.slug), lastmod: p.updated, priority: '0.7', images: [p.cover, ...markdownImages(p.body).map(i => i.src)] })),
  ];
  const body = urls.map(u => {
    const images = [...new Set(u.images.filter(Boolean).map(absUrl))].slice(0, 1000);
    return `<url><loc>${xml(absUrl(u.loc))}</loc>${u.lastmod ? `<lastmod>${xml(u.lastmod)}</lastmod>` : ''}<priority>${u.priority}</priority>${images.map(i => `<image:image><image:loc>${xml(i)}</image:loc></image:image>`).join('')}</url>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`;
}

function rss(data) {
  const services = getServices(data.services);
  const posts = getPosts(data.blog, new Map(services.map(s => [s.id, s]))).slice(0, 30);
  const rfc = d => (d ? new Date(`${d}T00:00:00Z`).toUTCString() : '');
  const items = posts.map(p => `<item><title>${xml(p.title)}</title><link>${xml(absUrl(postUrl(p.slug)))}</link><guid isPermaLink="true">${xml(absUrl(postUrl(p.slug)))}</guid>${p.date ? `<pubDate>${rfc(p.date)}</pubDate>` : ''}${p.category ? `<category>${xml(p.category)}</category>` : ''}<description>${xml(p.excerpt)}</description>${p.cover ? `<enclosure url="${xml(absUrl(p.cover))}" type="image/${/\.png$/i.test(p.cover) ? 'png' : /\.jpe?g$/i.test(p.cover) ? 'jpeg' : 'webp'}" length="0"/>` : ''}</item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Studio Thapas Blog</title><link>${SITE}/blog/</link><description>${xml(text(data.seo?.blog_description) || 'Photography tips, guides and stories from Studio Thapas, Kathmandu.')}</description><language>en</language><atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>${posts[0] ? `<lastBuildDate>${rfc(posts[0].updated)}</lastBuildDate>` : ''}\n${items}\n</channel></rss>\n`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/sitemap.xml' || url.pathname === '/blog/feed.xml') {
        const data = await loadContent(env, url.origin);
        const isMap = url.pathname === '/sitemap.xml';
        return new Response(request.method === 'HEAD' ? null : isMap ? sitemap(data) : rss(data), {
          headers: { 'content-type': `${isMap ? 'application/xml' : 'application/rss+xml'}; charset=utf-8`, 'cache-control': 'public, max-age=3600' },
        });
      }
      const page = PAGES[url.pathname];
      if (page && (request.method === 'GET' || request.method === 'HEAD')) return await renderPage(request, env, page, url);
    } catch (err) {
      console.error('Page enhancement failed; serving the plain page.', err);
    }
    return env.ASSETS.fetch(request);
  },
};
