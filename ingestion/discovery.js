import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { promotionUrl, sourceLink, walkHtml } from './content.js';
import { transportKind } from './http.js';

export const DISCOVERY_VERSION = 1;

const xmlParser = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true, parseTagValue: false, processEntities: false, isArray: (name) => ['url', 'sitemap'].includes(name) });

export function parseSitemap(xml, sourceUrl, checkedAt) {
  if (typeof xml !== 'string' || xml.length > 4 * 1024 * 1024 || /<!\s*(?:DOCTYPE|ENTITY)/i.test(xml)) throw new Error('Unsafe or excessive sitemap XML');
  if (transportKind(sourceUrl) !== 'sitemap' || XMLValidator.validate(xml) !== true) throw new Error('Invalid sitemap');
  const doc = xmlParser.parse(xml);
  if (doc.sitemapindex) {
    const entries = doc.sitemapindex.sitemap;
    if (!Array.isArray(entries) || !entries.length || entries.length > 20) throw new Error('Invalid sitemap index');
    return { candidates: [], children: entries.map((entry) => {
      if (typeof entry.loc !== 'string' || transportKind(entry.loc) !== 'sitemap') throw new Error('Unapproved child sitemap');
      return entry.loc;
    }), excluded: 0 };
  }
  const entries = doc.urlset?.url;
  if (!Array.isArray(entries) || !entries.length || entries.length > 5000) throw new Error('Empty or invalid sitemap URL set');
  const candidates = [];
  let excluded = 0;
  for (const entry of entries) {
    if (typeof entry.loc !== 'string') throw new Error('Missing sitemap URL');
    const url = promotionUrl(entry.loc);
    if (url) candidates.push({ url, source: { type: 'sitemap', url: sourceUrl, checkedAt, page: null, edition: null, excerpt: 'Publieke sitemapverwijzing; geen bewijs van bestelbaarheid.' } });
    else excluded++;
  }
  return { candidates, children: [], excluded };
}

export function discoverEditions(html, sourceUrl) {
  const urls = new Set();
  walkHtml(html, (node, attrs) => {
    if (node.tagName !== 'a') return;
    const url = sourceLink(attrs.href, sourceUrl);
    if (url && transportKind(url) === 'magazine') urls.add(url);
  });
  if (!urls.size || urls.size > 24) throw new Error('Empty or excessive magazine edition index');
  return [...urls].sort();
}

export function discoverMagazine(html, sourceUrl, checkedAt) {
  if (transportKind(sourceUrl) !== 'magazine') throw new Error('Unapproved magazine edition');
  const candidates = [];
  const seen = new Set();
  let malformedLinks = 0;
  walkHtml(html, (node, attrs, page) => {
    if (node.tagName !== 'a') return;
    const resolved = sourceLink(attrs.href, sourceUrl);
    if (!resolved && attrs.href?.includes('voordelen.cera.coop')) malformedLinks++;
    const url = resolved && promotionUrl(resolved);
    if (!url || seen.has(`${url}:${page}`)) return;
    seen.add(`${url}:${page}`);
    candidates.push({ url, source: { type: 'magazine', url: sourceUrl, checkedAt, page, edition: new URL(sourceUrl).pathname.split('/').slice(1, 5).join('/'), excerpt: 'Link in digitaal magazine; voorwaarden kunnen in afbeeldingen staan en zijn nog niet volledig uitgelezen.' } });
  });
  if (candidates.length > 1000) throw new Error('Excessive magazine candidates');
  return { candidates, malformedLinks };
}
