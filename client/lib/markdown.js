/**
 * Small, safe Markdown renderer for blog articles.
 * All input is HTML-escaped first; only the tags generated here can appear in the output,
 * and links/images are limited to http(s), relative and mailto URLs.
 *
 * Supported: ## / ### headings, paragraphs, **bold**, *italic*, [link](url), ![alt](image-url),
 * - bullet lists, 1. numbered lists, > quotes, --- divider.
 */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const safeUrl = (u) => {
  const url = String(u).trim();
  return /^(https?:\/\/|\/(?!\/)|mailto:)/i.test(url) ? url : '#';
};

function inline(text) {
  let s = esc(text);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
    const u = safeUrl(src.replace(/&amp;/g, '&'));
    return u.startsWith('http') || u.startsWith('/') ? `<img src="${esc(u)}" alt="${alt}" loading="lazy" />` : '';
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const u = safeUrl(href.replace(/&amp;/g, '&'));
    const ext = /^https?:\/\//i.test(u);
    return `<a href="${esc(u)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}

export function renderMarkdown(md = '') {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let para = [];
  let list = null; // { type: 'ul' | 'ol', items: [] }
  let quote = [];

  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.type}>`); list = null; } };
  const flushQuote = () => { if (quote.length) { out.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`); quote = []; } };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if (!line) { flushAll(); continue; }
    if ((m = line.match(/^(#{2,3})\s+(.+)$/))) { flushAll(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if (/^#\s+/.test(line)) { flushAll(); out.push(`<h2>${inline(line.replace(/^#\s+/, ''))}</h2>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(line)) { flushAll(); out.push('<hr />'); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); quote.push(m[1]); continue; }
    if ((m = line.match(/^[-*]\s+(.+)$/))) { flushPara(); flushQuote(); if (list?.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^\d+[.)]\s+(.+)$/))) { flushPara(); flushQuote(); if (list?.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^!\[[^\]]*\]\([^)]+\)$/))) { flushAll(); out.push(`<figure>${inline(line)}</figure>`); continue; }
    flushList(); flushQuote();
    para.push(line);
  }
  flushAll();
  return out.join('\n');
}

export const plainText = (md = '') => String(md).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#>*_`-]/g, '').replace(/\s+/g, ' ').trim();
