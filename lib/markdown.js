/* Small, safe Markdown renderer for blog posts (used by the browser and by worker.js).
   Raw HTML in the text is always escaped. Supports headings, paragraphs, bold, italic,
   strikethrough, links, images, lists (nested), quotes, code and horizontal rules. */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);

// Allows http(s), mailto, tel and relative links; blocks javascript: and other schemes.
export function safeHref(url) {
  const u = String(url || '').trim();
  const bare = u.replace(/[\u0000- ]/g, '');
  if (!bare) return '';
  if (/^(https?:|mailto:|tel:)/i.test(bare) || !/^[a-z][a-z0-9+.-]*:/i.test(bare)) return u;
  return '';
}
const isExternal = href => /^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?studiothapas\.com\.np(\/|$)/i.test(href);

const LIST_RE = /^( *)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const HEADING_RE = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;
const HR_RE = /^ {0,3}([-*_])( *\1){2,} *$/;
const QUOTE_RE = /^ {0,3}>/;
const IMAGE_ONLY_RE = /^!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)$/;
const TABLE_DIVIDER_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const isBlockStart = line => HEADING_RE.test(line) || FENCE_RE.test(line) || HR_RE.test(line) || QUOTE_RE.test(line) || LIST_RE.test(line);
const tableCells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));

// Tables: a header row, a divider row like |---|:---:|, then body rows.
function parseTable(lines, start) {
  const head = tableCells(lines[start]);
  const aligns = tableCells(lines[start + 1]).map(c => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : ''));
  const cell = (tag, text, i) => `<${tag}${aligns[i] ? ` style="text-align:${aligns[i]}"` : ''}>${inline(text)}</${tag}>`;
  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(tableCells(lines[i++]));
  const html = `<div class="table-wrap"><table><thead><tr>${head.map((c, n) => cell('th', c, n)).join('')}</tr></thead>`
    + `<tbody>${rows.map(r => `<tr>${head.map((_, n) => cell('td', r[n] ?? '', n)).join('')}</tr>`).join('')}</tbody></table></div>`;
  return [html, i];
}

function inline(text) {
  const slots = [];
  const keep = html => `\u0000${slots.push(html) - 1}\u0000`;
  let s = String(text);
  s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, __, code) => keep(`<code>${escapeHtml(code.trim())}</code>`));
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!~>|])/g, (_, c) => keep(escapeHtml(c)));
  s = s.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)/g, (_, alt, url, title) => {
    const href = safeHref(url);
    if (!href) return keep(escapeHtml(alt));
    return keep(`<img src="${escapeHtml(href)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"${title ? ` title="${escapeHtml(title)}"` : ''}>`);
  });
  s = s.replace(/\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)/g, (_, label, url, title) => {
    const href = safeHref(url);
    if (!href) return label;
    const attrs = `${title ? ` title="${escapeHtml(title)}"` : ''}${isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : ''}`;
    return `${keep(`<a href="${escapeHtml(href)}"${attrs}>`)}${label}${keep('</a>')}`;
  });
  s = s.replace(/<br\s*\/?>/gi, () => keep('<br>'));
  s = s.replace(/<((?:https?:\/\/|mailto:)[^\s>]+)>/g, (_, url) => keep(`<a href="${escapeHtml(url)}"${isExternal(url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(url)}</a>`));
  s = escapeHtml(s);
  s = s.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '<strong>$2</strong>');
  s = s.replace(/\*(?=\S)([^*]*?\S)\*/g, '<em>$1</em>');
  s = s.replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  s = s.replace(/(?: {2,}|\\)\n/g, '<br>\n');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[Number(i)]);
}

function parseList(lines, start) {
  const first = lines[start].match(LIST_RE);
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    const m = line.match(LIST_RE);
    if (m && m[1].length === indent && /\d/.test(m[2]) === ordered) { items.push({ lines: [m[3]], nested: '' }); i++; continue; }
    if (m && m[1].length > indent && items.length) { const [html, next] = parseList(lines, i); items[items.length - 1].nested += html; i = next; continue; }
    if (!line.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const n = j < lines.length ? lines[j].match(LIST_RE) : null;
      if (n && n[1].length >= indent) { i = j; continue; }
      if (j < lines.length && !n && lines[j].search(/\S/) > indent && lines[j].search(/\S/) >= 2) { i = j; continue; }
      break;
    }
    if (m) break;
    if (items.length && !isBlockStart(line.trimStart())) { items[items.length - 1].lines.push(line.trim()); i++; continue; }
    break;
  }
  const tag = ordered ? 'ol' : 'ul';
  const startNumber = parseInt(first[2], 10);
  const startAttr = ordered && startNumber !== 1 ? ` start="${startNumber}"` : '';
  return [`<${tag}${startAttr}>${items.map(item => `<li>${inline(item.lines.join('\n'))}${item.nested}</li>`).join('')}</${tag}>`, i];
}

export function slugify(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function renderMarkdown(markdown, ids = new Map()) {
  const lines = String(markdown || '').replace(/<!--[\s\S]*?-->/g, '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m = line.match(FENCE_RE);
    if (m) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(m[1])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }
    m = line.match(HEADING_RE);
    if (m) {
      // The page title is the only <h1>, so "#" and "##" both become <h2>.
      const level = Math.max(2, m[1].length);
      let id = slugify(m[2].replace(/[*_`[\]]/g, '')) || 'section';
      if (ids.has(id)) { ids.set(id, ids.get(id) + 1); id = `${id}-${ids.get(id)}`; } else ids.set(id, 1);
      out.push(`<h${level} id="${id}">${inline(m[2])}</h${level}>`);
      i++;
      continue;
    }
    if (HR_RE.test(line)) { out.push('<hr>'); i++; continue; }
    if (QUOTE_RE.test(line)) {
      const buf = [];
      while (i < lines.length && lines[i].trim()) buf.push(lines[i++].replace(/^ {0,3}> ?/, ''));
      out.push(`<blockquote>${renderMarkdown(buf.join('\n'), ids)}</blockquote>`);
      continue;
    }
    if (LIST_RE.test(line)) { const [html, next] = parseList(lines, i); out.push(html); i = next; continue; }
    if (line.includes('|') && i + 1 < lines.length && TABLE_DIVIDER_RE.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const [html, next] = parseTable(lines, i); out.push(html); i = next; continue;
    }
    const buf = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++]);
    const text = buf.join('\n').trim();
    const img = text.match(IMAGE_ONLY_RE);
    if (img && safeHref(img[2])) {
      const [, alt, src, title] = img;
      out.push(`<figure><img src="${escapeHtml(safeHref(src))}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async">${title ? `<figcaption>${escapeHtml(title)}</figcaption>` : ''}</figure>`);
    } else out.push(`<p>${inline(text)}</p>`);
  }
  return out.join('\n');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
export function plainText(markdown) {
  return renderMarkdown(markdown).replace(/<img[^>]*>/g, ' ').replace(/<\/(p|h\d|li|blockquote|pre|figure)>/g, ' ').replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e]).replace(/\s+/g, ' ').trim();
}

export function markdownImages(markdown) {
  const out = [];
  String(markdown || '').replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)/g, (_, alt, src) => { if (safeHref(src)) out.push({ src, alt }); });
  return out;
}

export const readingTime = text => Math.max(1, Math.round(String(text || '').split(/\s+/).filter(Boolean).length / 200));
