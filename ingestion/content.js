import { parseFragment } from 'parse5';
import { safeHttpsUrl, publicSourceUrl } from '../lib/urls.js';

const OMIT = new Set(['script', 'style', 'template', 'noscript', 'svg', 'math', 'iframe', 'object', 'embed', 'canvas']);
const BLOCK = new Set(['p', 'div', 'br', 'li', 'h1', 'h2', 'h3', 'h4', 'section', 'article', 'tr', 'td', 'ul', 'ol']);
const UTILITY = /^(?:alle-voordelen|voordelen-in-de-kijker(?:-fr)?|de-voordelen-in-de-kijker|enjoy|privacy-policy-cookie-restriction-mode|service-unavailable|private-sales|reward-points|cookies?-settings-(?:nl|fr|de))$/i;

export function walkHtml(html, visit, leave = () => {}) {
  if (typeof html !== 'string' || html.length > 4 * 1024 * 1024) throw new RangeError('HTML exceeds input limit');
  const stack = [{ node: parseFragment(html), page: null }];
  let count = 0;
  while (stack.length) {
    if (++count > 150000) throw new RangeError('HTML exceeds node limit');
    const { node, page: inheritedPage, exiting } = stack.pop();
    if (OMIT.has(node.tagName)) continue;
    if (exiting) { leave(node); continue; }
    const attrs = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
    const page = node.tagName === 'li' && (attrs.class ?? '').split(/\s+/).includes('page')
      ? (/^\d{1,4}$/.test(attrs['data-name']) ? Number(attrs['data-name']) || null : null) : inheritedPage;
    visit(node, attrs, page);
    stack.push({ node, exiting: true });
    for (let i = (node.childNodes?.length ?? 0) - 1; i >= 0; i--) stack.push({ node: node.childNodes[i], page });
  }
}

export function sourceLink(value, base) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  // Do not silently repair malformed magazine URLs into a different host/path.
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^https:\/\//i.test(value)) return null;
  try { return safeHttpsUrl(new URL(value, base).href); } catch { return null; }
}

export function content(html, base = 'https://voordelen.cera.coop/') {
  const parts = [];
  const links = new Set();
  walkHtml(html, (node, attrs) => {
    if (node.nodeName === '#text') parts.push(node.value);
    else if (BLOCK.has(node.tagName)) parts.push('\n');
    if (node.tagName === 'a') {
      const url = sourceLink(attrs.href, base);
      if (url) links.add(url);
    }
  }, (node) => { if (BLOCK.has(node.tagName) && node.tagName !== 'br') parts.push('\n'); });
  const text = parts.join('').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length > 100000 || links.size > 500) throw new RangeError('Extracted content exceeds limit');
  return { text, links: [...links] };
}

export function promotionUrl(candidate) {
  const safe = publicSourceUrl(candidate);
  if (!safe) return null;
  const url = new URL(safe);
  const slug = decodeURIComponent(url.pathname).replace(/^\/|\/$/g, '');
  const isWebshop = url.origin === 'https://voordelen.cera.coop' && slug && !slug.includes('/') && !UTILITY.test(slug) && !/\.(?:xml|txt|html?|pdf)$/i.test(slug);
  // Older magazines link to first-party legacy benefit pages. Keep these as separate
  // candidates; do not guess a new webshop slug or merge by a similar brand name.
  const isLegacy = url.origin === 'https://www.cera.coop' && /^nl\/particulieren\/genieten-van-voordelen\/voordelen-zoeken\/[^/]+$/.test(slug);
  if (!isWebshop && !isLegacy) return null;
  for (const key of [...url.searchParams.keys()]) {
    if (!/^utm_(?:source|medium|campaign|content|term|id)$/i.test(key)) return null;
  }
  url.search = '';
  url.hash = '';
  url.pathname = `/${slug}`;
  return url.href;
}
