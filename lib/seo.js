/* Search engine and social sharing details for every page, built from /content/*.json.
   worker.js writes these into the HTML before it is sent (so Google, WhatsApp and Facebook
   see them without running JavaScript); script.js uses the same function to keep the
   title and description correct while visitors filter or page through content. */
import {
  list, text, truncate, getServices, getPackages, sortAlbums, toPhotos, getPosts, heroSlides, categories,
  serviceUrl, postUrl, galleryUrl, priceNumber, slugify,
} from './content.js';

export const SITE = 'https://studiothapas.com.np';
export const SITE_NAME = 'Studio Thapas';
const DEFAULT_DESCRIPTION = 'Studio Thapas in Kathmandu, Nepal: wedding photography and films, family and newborn portraits, graduation photos, photo printing, custom frames and personalised gifts.';
const DEFAULT_IMAGE = '/apple-touch-icon.png';

export const absUrl = path => { try { return new URL(path || '/', SITE).href; } catch { return `${SITE}/`; } };

// Share photos: a 1200×630 JPEG made by Cloudflare from photos hosted on this site.
export function shareImage(src) {
  if (!src) return { url: absUrl(DEFAULT_IMAGE) };
  let u;
  try { u = new URL(src, SITE); } catch { return { url: absUrl(DEFAULT_IMAGE) }; }
  if (/(^|\.)studiothapas\.com\.np$/.test(u.hostname) && /\.(webp|jpe?g|png|avif)$/i.test(u.pathname)) {
    return { url: `${SITE}/cdn-cgi/image/width=1200,height=630,fit=cover,quality=82,format=jpeg${u.pathname}`, width: 1200, height: 630 };
  }
  return { url: u.href };
}

function business(data, settings, services, packages, seo) {
  const address = text(settings.address).split('\n').map(text).filter(Boolean);
  const prices = packages.map(p => priceNumber(p.price)).filter(n => n);
  const hours = text(settings.hours);
  const times = [...hours.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)].map(([, h, m, ap]) => `${String((+h % 12) + (/pm/i.test(ap) ? 12 : 0)).padStart(2, '0')}:${m || '00'}`);
  const everyDay = /every\s*day|daily|7 days|seven days/i.test(hours);
  const phone = text(settings.phone).replace(/[^\d+]/g, '');
  const slides = heroSlides(data.home?.hero);
  const lat = parseFloat(seo.latitude), lng = parseFloat(seo.longitude);
  return {
    '@type': ['LocalBusiness', 'ProfessionalService'],
    '@id': `${SITE}/#business`,
    name: SITE_NAME,
    url: `${SITE}/`,
    description: text(seo.description) || DEFAULT_DESCRIPTION,
    logo: absUrl('/apple-touch-icon.png'),
    image: [seo.share_image, ...slides.map(s => s.src)].filter(Boolean).slice(0, 5).map(absUrl),
    ...(phone && { telephone: phone }),
    ...(address.length && {
      address: {
        '@type': 'PostalAddress',
        streetAddress: address.join(', '),
        ...(/kathmandu/i.test(address.join(' ')) && { addressLocality: 'Kathmandu', addressRegion: 'Bagmati' }),
        addressCountry: 'NP',
      },
    }),
    ...(Number.isFinite(lat) && Number.isFinite(lng) && { geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng } }),
    ...(everyDay && times.length === 2 && {
      openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: times[0], closes: times[1],
      }],
    }),
    ...(prices.length && { priceRange: `NPR ${Math.min(...prices).toLocaleString('en-IN')} – ${Math.max(...prices).toLocaleString('en-IN')}`, currenciesAccepted: 'NPR' }),
    areaServed: { '@type': 'City', name: 'Kathmandu' },
    sameAs: list(settings.socials).map(s => text(s?.url)).filter(u => /^https?:/i.test(u)),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Photography, film and printing services',
      itemListElement: services.map(s => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: s.title, description: text(s.summary), url: absUrl(serviceUrl(s.id)) },
      })),
    },
  };
}

const breadcrumbs = items => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absUrl(path) })),
});

const offers = (packages, serviceId) => packages.filter(p => !serviceId || p.service === serviceId).map(p => ({
  '@type': 'Offer',
  name: `${p.name} package`,
  description: [text(p.summary), ...list(p.features)].filter(Boolean).join(' · '),
  ...(priceNumber(p.price) && { price: priceNumber(p.price), priceCurrency: 'NPR' }),
  url: absUrl(serviceId ? `${serviceUrl(serviceId)}#svcPackages` : '/#packages'),
}));

// Studio location and contact details for the geo and business meta tags.
function placeOf(settings, seo) {
  const address = text(settings.address).split('\n').map(text).filter(Boolean);
  const lat = parseFloat(seo.latitude), lng = parseFloat(seo.longitude);
  return {
    street: address.join(', '),
    locality: /kathmandu/i.test(address.join(' ')) ? 'Kathmandu' : '',
    region: /kathmandu/i.test(address.join(' ')) ? 'NP-P3' : 'NP', // ISO 3166-2 code for Bagmati Province
    country: 'Nepal',
    phone: text(settings.phone),
    email: text(settings.email),
    ...(Number.isFinite(lat) && Number.isFinite(lng) && { lat, lng }),
  };
}

const keywordList = (...groups) => [...new Set(groups.flat().map(text).filter(Boolean))].slice(0, 25);

/**
 * page: 'home' | 'service' | 'gallery' | 'blog' | 'post' | '404'
 * data: { settings, home, services, packages, gallery, blog, seo } (any may be missing)
 * params: URLSearchParams of the page address
 */
export function pageMeta(page, data = {}, params = new URLSearchParams()) {
  const seo = data.seo || {};
  const settings = data.settings || {};
  const services = getServices(data.services);
  const servicesById = new Map(services.map(s => [s.id, s]));
  const packages = getPackages(data.packages);
  const albums = sortAlbums(data.gallery);
  const posts = getPosts(data.blog, servicesById);
  const siteKeywords = list(seo.keywords);
  const biz = { '@id': `${SITE}/#business` };
  const meta = {
    title: text(seo.site_title) || 'Studio Thapas | Photography, Films & Printing in Kathmandu',
    description: text(seo.description) || DEFAULT_DESCRIPTION,
    keywords: keywordList(siteKeywords),
    image: seo.share_image || heroSlides(data.home?.hero)[0]?.src || '',
    imageAlt: 'Studio Thapas photography',
    canonical: absUrl('/'),
    robots: 'index, follow, max-image-preview:large',
    type: 'website',
    status: 200,
    jsonld: [],
    googleVerification: text(seo.google_verification),
    place: placeOf(settings, seo),
  };

  if (page === 'home') {
    meta.keywords = keywordList(siteKeywords, services.map(s => s.title));
    meta.jsonld.push(
      { ...business(data, settings, services, packages, seo), makesOffer: offers(packages) },
      { '@type': 'WebSite', '@id': `${SITE}/#website`, name: SITE_NAME, url: `${SITE}/`, publisher: biz, inLanguage: 'en' },
    );
  } else if (page === 'service') {
    const svc = servicesById.get(params.get('s'));
    if (!svc) return { ...meta, title: 'Service Not Found | Studio Thapas', description: 'This service could not be found. See everything Studio Thapas offers.', robots: 'noindex, follow', status: 404, canonical: absUrl('/#services') };
    const photos = toPhotos(albums.filter(a => a.service === svc.id), servicesById);
    const svcSeo = svc.seo || {};
    Object.assign(meta, {
      entity: svc,
      title: text(svcSeo.title) || `${svc.title} in Kathmandu | Studio Thapas`,
      description: truncate(text(svcSeo.description) || `${text(svc.summary)} ${truncate(svc.description, 120)}`, 160),
      keywords: keywordList(list(svcSeo.keywords), [svc.title, svc.short_name, `${svc.short_name || svc.title} Kathmandu`, `${svc.short_name || svc.title} Nepal`], list(svc.highlights), siteKeywords.slice(0, 5)),
      image: svc.cover || photos[0]?.src || meta.image,
      imageAlt: svc.title,
      canonical: absUrl(serviceUrl(svc.id)),
    });
    const serviceOffers = offers(packages, svc.id);
    meta.jsonld.push({
      '@type': 'Service',
      '@id': `${absUrl(serviceUrl(svc.id))}#service`,
      name: svc.title,
      serviceType: svc.short_name || svc.title,
      description: text(svc.description) || text(svc.summary),
      url: absUrl(serviceUrl(svc.id)),
      image: [svc.cover, ...photos.slice(0, 8).map(p => p.src)].filter(Boolean).map(absUrl),
      provider: { '@type': 'LocalBusiness', '@id': `${SITE}/#business`, name: SITE_NAME, url: `${SITE}/` },
      areaServed: { '@type': 'City', name: 'Kathmandu' },
      ...(list(svc.highlights).length && {
        hasOfferCatalog: { '@type': 'OfferCatalog', name: "What's included", itemListElement: list(svc.highlights).map(h => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: h } })) },
      }),
      ...(serviceOffers.length && { offers: serviceOffers }),
    }, breadcrumbs([['Home', '/'], ['Services', '/#services'], [svc.title, serviceUrl(svc.id)]]));
  } else if (page === 'gallery') {
    const svc = servicesById.get(params.get('service'));
    const photos = toPhotos(svc ? albums.filter(a => a.service === svc.id) : albums, servicesById);
    const pageNo = Math.max(1, parseInt(params.get('page'), 10) || 1);
    const name = svc ? svc.short_name || svc.title : '';
    Object.assign(meta, {
      title: svc ? `${name} Photos | Studio Thapas Gallery` : 'Photo Gallery | Studio Thapas, Kathmandu',
      description: truncate(svc
        ? `Browse ${photos.length} ${name} photographs by Studio Thapas in Kathmandu. ${text(svc.summary)}`
        : text(seo.gallery_description) || 'Browse the Studio Thapas photo gallery: weddings, portraits, newborn and maternity, graduation, products and more, photographed in Kathmandu, Nepal.', 160),
      keywords: keywordList(svc ? [`${name} photos`, `${name} photography Kathmandu`] : services.map(s => `${s.short_name || s.title} photos`), siteKeywords.slice(0, 6)),
      image: photos[0]?.src || meta.image,
      imageAlt: svc ? `${name} photography by Studio Thapas` : 'Studio Thapas gallery',
      canonical: absUrl(`${galleryUrl(svc?.id)}${pageNo > 1 ? `${svc ? '&' : '?'}page=${pageNo}` : ''}`),
    });
    meta.jsonld.push({
      '@type': 'ImageGallery',
      name: svc ? `${name} photos by Studio Thapas` : 'Studio Thapas photo gallery',
      url: meta.canonical,
      author: biz,
      image: photos.slice(0, 30).map(p => ({ '@type': 'ImageObject', contentUrl: absUrl(p.src), caption: p.title || name || SITE_NAME, creator: { '@type': 'Organization', name: SITE_NAME }, creditText: SITE_NAME })),
    }, breadcrumbs([['Home', '/'], ['Gallery', '/gallery/'], ...(svc ? [[name, galleryUrl(svc.id)]] : [])]));
  } else if (page === 'blog') {
    const cat = categories(posts).find(c => c.slug === params.get('category'));
    const tag = text(params.get('tag'));
    const pageNo = Math.max(1, parseInt(params.get('page'), 10) || 1);
    const filtered = Boolean(cat || tag || text(params.get('q')));
    Object.assign(meta, {
      title: cat ? `${cat.name} | Studio Thapas Blog` : tag ? `Posts tagged “${tag}” | Studio Thapas Blog` : 'Blog | Photography Tips, Guides & Stories | Studio Thapas',
      description: truncate(text(seo.blog_description) || 'Photography tips, wedding and session planning guides, printing advice and stories from recent shoots by Studio Thapas in Kathmandu, Nepal.', 160),
      keywords: keywordList(categories(posts).map(c => c.name), posts.flatMap(p => p.tags).slice(0, 10), siteKeywords.slice(0, 5)),
      image: posts[0]?.cover || meta.image,
      canonical: absUrl(cat ? `/blog/?category=${cat.slug}` : `/blog/${!filtered && pageNo > 1 ? `?page=${pageNo}` : ''}`),
      robots: text(params.get('q')) || tag ? 'noindex, follow' : meta.robots,
    });
    meta.jsonld.push({
      '@type': 'Blog',
      '@id': `${SITE}/blog/#blog`,
      name: 'Studio Thapas Blog',
      url: absUrl('/blog/'),
      description: meta.description,
      publisher: biz,
      inLanguage: 'en',
      blogPost: posts.slice(0, 20).map(p => ({
        '@type': 'BlogPosting', headline: truncate(p.title, 110), url: absUrl(postUrl(p.slug)), datePublished: p.date, dateModified: p.updated,
        ...(p.cover && { image: absUrl(p.cover) }), description: p.excerpt,
      })),
    }, breadcrumbs([['Home', '/'], ['Blog', '/blog/'], ...(cat ? [[cat.name, `/blog/?category=${cat.slug}`]] : [])]));
  } else if (page === 'post') {
    const post = posts.find(p => p.slug === params.get('p'));
    if (!post) return { ...meta, title: 'Post Not Found | Studio Thapas Blog', description: 'This blog post could not be found. Browse all Studio Thapas stories and guides.', robots: 'noindex, follow', status: 404, canonical: absUrl('/blog/') };
    const postSeo = post.seo || {};
    const url = absUrl(postUrl(post.slug));
    Object.assign(meta, {
      entity: post,
      title: text(postSeo.title) || `${post.title} | Studio Thapas Blog`,
      description: truncate(text(postSeo.description) || post.excerpt, 160),
      keywords: keywordList(list(postSeo.keywords), post.tags, post.category, post.service ? [post.service.title] : [], siteKeywords.slice(0, 4)),
      image: post.cover || post.service?.cover || meta.image,
      imageAlt: post.cover_alt,
      canonical: url,
      type: 'article',
      article: { published: post.date, modified: post.updated, section: post.category, tags: post.tags, author: post.author, minutes: post.minutes },
    });
    const orgAuthor = /studio thapas/i.test(post.author);
    meta.jsonld.push({
      '@type': 'BlogPosting',
      '@id': `${url}#post`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      headline: truncate(post.title, 110),
      description: meta.description,
      ...(post.cover && { image: [absUrl(post.cover)] }),
      datePublished: post.date,
      dateModified: post.updated,
      author: orgAuthor ? { '@type': 'Organization', name: SITE_NAME, url: `${SITE}/` } : { '@type': 'Person', name: post.author },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: `${SITE}/`, logo: { '@type': 'ImageObject', url: absUrl('/apple-touch-icon.png') } },
      ...(post.category && { articleSection: post.category }),
      ...(post.tags.length && { keywords: post.tags.join(', ') }),
      ...(post.service && { about: { '@type': 'Service', name: post.service.title, url: absUrl(serviceUrl(post.service.id)) } }),
      wordCount: post.plain.split(/\s+/).filter(Boolean).length,
      articleBody: post.plain,
      inLanguage: 'en',
      isPartOf: { '@id': `${SITE}/blog/#blog` },
    }, breadcrumbs([['Home', '/'], ['Blog', '/blog/'], ...(post.category ? [[post.category, `/blog/?category=${slugify(post.category)}`]] : []), [post.title, postUrl(post.slug)]]));
  } else {
    Object.assign(meta, { title: 'Page Not Found | Studio Thapas', description: 'This page could not be found.', robots: 'noindex, follow', status: 404 });
  }
  return meta;
}
