/* Builds content/blog.json from the post files in content/blog/*.md.
   Runs automatically on every deploy (see "build" in wrangler.jsonc).
   To preview locally after adding or editing a post:  node tools/build-blog.mjs

   Each post file is Markdown with a YAML header ("front matter") between --- lines.
   See docs/BLOG-GUIDE.md. A file with a problem is skipped with a message; the
   other posts are still published. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './vendor/js-yaml.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'content/blog');
const OUTPUT = path.join(ROOT, 'content/blog.json');
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const asDate = v => {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const m = String(v ?? '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};
const asText = v => (v == null ? '' : String(v).trim());
const asList = v => (Array.isArray(v) ? v : asText(v).split(',')).map(asText).filter(Boolean);
const asBool = v => v === true || /^(true|yes|1)$/i.test(asText(v));

function parse(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n(?:---|\.\.\.)\s*(?:\n|$)([\s\S]*)$/);
  if (!m) throw new Error('missing the --- header block at the top of the file');
  const data = load(m[1]) || {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('the header block is not a list of "name: value" lines');
  const body = (typeof data.body === 'string' && !m[2].trim() ? data.body : m[2]).trim();
  const fileSlug = path.basename(file, '.md');
  const slug = asText(data.slug) || (SLUG_RE.test(fileSlug) ? fileSlug : slugify(data.title || fileSlug));
  const warnings = [];
  if (!asText(data.title)) throw new Error('"title" is missing');
  if (!SLUG_RE.test(slug)) throw new Error(`"slug" must be lowercase words and dashes, e.g. family-portrait-tips (got "${slug}")`);
  if (!asDate(data.date)) warnings.push('"date" is missing or not YYYY-MM-DD; the post will be listed last');
  if (!asText(data.excerpt)) warnings.push('"excerpt" is empty; the first lines of the post are used instead');
  if (!asText(data.cover)) warnings.push('"cover" is empty; a placeholder is shown on the blog cards');
  if (!body) warnings.push('the post has no text');
  const seo = data.seo && typeof data.seo === 'object' ? data.seo : {};
  return {
    post: {
      title: asText(data.title),
      slug,
      date: asDate(data.date),
      updated: asDate(data.updated),
      category: asText(data.category),
      tags: asList(data.tags),
      service: asText(data.service),
      cover: asText(data.cover),
      cover_alt: asText(data.cover_alt),
      excerpt: asText(data.excerpt),
      author: asText(data.author) || 'Studio Thapas',
      featured: asBool(data.featured),
      draft: asBool(data.draft),
      seo: { title: asText(seo.title), description: asText(seo.description), keywords: asList(seo.keywords) },
      body,
    },
    warnings,
  };
}

const files = fs.existsSync(SOURCE)
  ? fs.readdirSync(SOURCE).filter(f => f.toLowerCase().endsWith('.md') && !f.startsWith('_') && !f.startsWith('.')).sort()
  : [];
const posts = [];
const slugs = new Map();
let problems = 0;
for (const name of files) {
  try {
    const { post, warnings } = parse(path.join(SOURCE, name));
    if (slugs.has(post.slug)) throw new Error(`same "slug" as ${slugs.get(post.slug)}; each post needs its own`);
    slugs.set(post.slug, name);
    posts.push(post);
    warnings.forEach(w => console.warn(`  note  ${name}: ${w}`));
  } catch (err) {
    problems++;
    console.error(`  SKIPPED  ${name}: ${err.message.split('\n')[0]}`);
  }
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
fs.writeFileSync(OUTPUT, `${JSON.stringify(posts, null, 2)}\n`);
const live = posts.filter(p => !p.draft).length;
console.log(`Blog: ${live} published, ${posts.length - live} draft${problems ? `, ${problems} skipped (see above)` : ''} -> content/blog.json`);
