import { setTimeout as delay } from 'node:timers/promises';
import { collectCatalogue } from './catalogue.js';
import { requestPublic, MAGAZINE_INDEX, SITEMAP_URL } from './http.js';
import { parseSitemap, discoverEditions, discoverMagazine, DISCOVERY_VERSION } from './discovery.js';
import { buildInventory, digest } from './inventory.js';
import { promotionUrl } from './content.js';
import { instant, isBefore } from '../lib/dates.js';
import { refreshPlan, magazineFamily, allowedSource, SOURCE_POLICY_VERSION, MAGAZINES } from './policy.js';
import { NORMALIZER_VERSION } from './conditions.js';
import { MAPPING_VERSION } from '../lib/merchant-identities.js';

function previousRefreshState(previous) {
  if (previous?.refreshState) return structuredClone(previous.refreshState);
  const health = previous?.inventory.sourceHealth ?? [];
  const state = {};
  if (previous) state.webshop = previous.inventory.feed.health.sourceCheckedAt;
  for (const family of MAGAZINES) {
    const editions = health.filter((s) => s.type === 'magazine' && magazineFamily(s.url) === family);
    const checks = editions.filter((s) => s.status === 'links_extracted').map((s) => s.checkedAt).sort();
    if (checks.length && checks.length === editions.length) state[family] = checks[0];
  }
  return state;
}

async function cachedCollections(previous) {
  if (previous.collections?.every((collection) => Array.isArray(collection.products))) return previous.collections;
  // Upgrade the original staging generation using its retained, successful source
  // bodies. Replay normal pagination validation; never relabel these as fresh.
  const storedCollections = previous.collections;
  if (storedCollections && (storedCollections.length !== 2 || storedCollections[0].mode !== 'category' || storedCollections[1].mode !== 'search')) throw new Error('Invalid cached catalogue collections');
  const pages = (previous.sources ?? []).filter((s) => s.url === 'https://catalog-service.adobe.io/graphql');
  let index = 0;
  const collections = [];
  for (const mode of ['category', 'search']) {
    const stored = storedCollections?.find((collection) => collection.mode === mode);
    let pageIndex = 0;
    if (stored && (!Array.isArray(stored.pages) || !stored.pages.length)) throw new Error('Missing cached catalogue evidence');
    const collection = await collectCatalogue(mode, { request: async () => {
      const page = stored ? stored.pages[pageIndex++] : pages[index++];
      if (!page) throw new Error('Missing cached catalogue evidence');
      if (page.url !== 'https://catalog-service.adobe.io/graphql' || page.status !== 200) throw new Error('Invalid cached catalogue source');
      return page;
    }, pause: async () => {} });
    if (stored && (pageIndex !== stored.pages.length || collection.count !== stored.count)) throw new Error('Invalid cached catalogue count or unused pages');
    collections.push(collection);
  }
  if (!storedCollections && index !== pages.length) throw new Error('Unused cached catalogue pages');
  return collections;
}

export async function ingestWithStore(store, { request = requestPublic, pause = delay, intervalMs = 1000, sitemapEvidence = null, dueOnly = true, refreshMagazines = false, reprocessCached = false, now = new Date().toISOString(), runtime = 'Manual local Node HTTP/stored evidence; not an n8n execution or published feed.' } = {}) {
    const previous = await store.read();
    const refreshState = previousRefreshState(previous);
    const plan = refreshPlan({ now, lastSuccess: refreshState });
    const fetchWebshop = !dueOnly || plan.webshop.due;
    const magazineFamilies = MAGAZINES.filter((family) => refreshMagazines || plan.magazines[family].due);
    const discoveryChanged = previous && previous.inventory.discoveryVersion !== DISCOVERY_VERSION;
    const policyChanged = previous && (reprocessCached || discoveryChanged || previous.inventory.sourcePolicyVersion !== SOURCE_POLICY_VERSION || previous.inventory.normalizerVersion !== NORMALIZER_VERSION || previous.inventory.mappingVersion !== MAPPING_VERSION || previous.inventory.healthPolicyVersion !== 1);
    if (!fetchWebshop && !magazineFamilies.length && !policyChanged && !sitemapEvidence) return { skipped: true, reason: 'No source refresh due', plan };
    const sourceHealth = (previous?.inventory.sourceHealth ?? []).filter((s) => s.type !== 'magazine' || magazineFamily(s.url)).map((s) => {
      if (s.type !== 'magazine_index' || !Number.isInteger(s.editions)) return { ...s, reused: true };
      const { editions, ...health } = s;
      return { ...health, reused: true, historicalUnscopedEditions: editions, scope: 'Historical index count predates the approved-family filter; not an active edition count.' };
    });
    const sources = (previous?.sources ?? []).filter((s) => !s.url?.startsWith('https://magazines.cera.coop/') || magazineFamily(s.url));
    const gaps = [];
    let requestCount = 0;
    let sourceBytes = 0;
    const boundedRequest = async (url, options) => {
      if (++requestCount > 90) throw new Error('Run request budget exceeded');
      if (requestCount > 1) await pause(intervalMs);
      const response = await request(url, options);
      sourceBytes += Buffer.byteLength(response.body);
      if (sourceBytes > 32 * 1024 * 1024) throw new Error('Run source-byte budget exceeded');
      sources.push({ ...response, sha256: digest(response.body) });
      return response;
    };
    // A partial category/search run must never replace the last good inventory.
    const collections = fetchWebshop ? [] : await cachedCollections(previous);
    if (fetchWebshop) for (const mode of ['category', 'search']) {
      const collection = await collectCatalogue(mode, { request: boundedRequest, pause: async () => {} });
      collections.push(collection);
      const oldIndex = sourceHealth.findIndex((s) => s.type === mode);
      if (oldIndex !== -1) sourceHealth.splice(oldIndex, 1);
      sourceHealth.push({ type: mode, status: 'complete', count: collection.count, pages: collection.pages.length });
    }
    // Measure the next interval from the oldest observation, not the final page.
    if (fetchWebshop) refreshState.webshop = collections.flatMap((c) => c.products.map((p) => p.checkedAt)).sort()[0];
    for (const collection of collections) {
      const priorCount = previous?.inventory.sourceHealth.find((s) => s.type === collection.mode)?.count;
      if (priorCount && collection.count < priorCount * 0.75) throw new Error('Large catalogue-count drop; inspect before replacing the last good inventory');
    }
    const category = new Set(collections[0].products.map((o) => o.product.sku));
    const search = new Set(collections[1].products.map((o) => o.product.sku));
    const categoryOnly = [...category].filter((sku) => !search.has(sku));
    const searchOnly = [...search].filter((sku) => !category.has(sku));
    if (categoryOnly.length || searchOnly.length) gaps.push(`Categorie en publieke zoekindex verschillen: ${searchOnly.length} alleen in zoeken, ${categoryOnly.length} alleen in categorie; de unie is bewaard.`);

    const candidates = previous ? previous.inventory.feed.offers.flatMap((offer) => offer.sources.filter((s) => ['magazine', 'sitemap'].includes(s.type) && allowedSource(s)).map((source) => ({ url: offer.detailUrl, source }))).filter((c) => c.url) : [];
    // A parser repair must also recover links from stored successful responses.
    // This is reprocessing, not a new source observation or refresh success.
    if (discoveryChanged) for (const response of sources.filter((s) => magazineFamily(s.url) && typeof s.body === 'string')) {
      const parsed = discoverMagazine(response.body, response.url, response.checkedAt);
      candidates.push(...parsed.candidates);
      sourceHealth.push({ type: 'magazine', url: response.url, status: 'links_extracted', checkedAt: response.checkedAt, candidates: parsed.candidates.length, malformedLinks: parsed.malformedLinks, reused: true });
    }
    const pending = fetchWebshop ? [SITEMAP_URL] : [];
    const visited = new Set();
    while (pending.length) {
      const url = pending.shift();
      if (visited.has(url)) continue;
      if (visited.size >= 10) throw new Error('Sitemap traversal budget exceeded');
      visited.add(url);
      try {
        const response = await boundedRequest(url);
        const parsed = parseSitemap(response.body, url, response.checkedAt);
        candidates.push(...parsed.candidates);
        pending.push(...parsed.children);
        sourceHealth.push({ type: 'sitemap', url, status: 'complete', checkedAt: response.checkedAt, candidates: parsed.candidates.length, excluded: parsed.excluded });
      } catch (error) {
        sourceHealth.push({ type: 'sitemap', url, status: 'unreachable_or_invalid', reason: error.message });
        gaps.push('Niet alle publieke sitemaps konden opnieuw worden gecontroleerd.');
      }
    }
    if (sitemapEvidence) {
      if (sitemapEvidence.status !== 200 || sitemapEvidence.sourceUrl !== SITEMAP_URL || !Array.isArray(sitemapEvidence.urls) || sitemapEvidence.urls.length > 5000) throw new Error('Invalid imported sitemap evidence');
      instant(sitemapEvidence.checkedAt);
      if (isBefore(new Date().toISOString(), sitemapEvidence.checkedAt)) throw new Error('Imported sitemap observation is in the future');
      for (const entry of sitemapEvidence.urls) {
        const url = promotionUrl(entry.url);
        if (url) candidates.push({ url, source: { type: 'sitemap', url: SITEMAP_URL, checkedAt: sitemapEvidence.checkedAt, excerpt: 'Eerdere lokale browserwaarneming van de sitemap; niet bijgewerkt door deze ronde.' } });
      }
      sourceHealth.push({ type: 'imported_sitemap', status: 'historical_evidence', checkedAt: sitemapEvidence.checkedAt, entries: sitemapEvidence.urls.length });
      sources.push({ type: 'historical_browser_sitemap', ...sitemapEvidence });
      gaps.push('Eerdere sitemapwaarneming meegelezen met de oorspronkelijke datum; dit is geen verse servercontrole.');
    }

    if (magazineFamilies.length) try {
      const index = await boundedRequest(MAGAZINE_INDEX);
      const editions = discoverEditions(index.body, MAGAZINE_INDEX).filter((url) => magazineFamilies.includes(magazineFamily(url)));
      const complete = new Set(magazineFamilies);
      for (const family of magazineFamilies) if (!editions.some((url) => magazineFamily(url) === family)) complete.delete(family);
      for (const family of magazineFamilies) {
        const latestPeriod = editions.filter((url) => magazineFamily(url) === family).map((url) => {
          const [, , , year, month] = new URL(url).pathname.split('/');
          return `${year}-${month.padStart(2, '0')}`;
        }).sort().at(-1);
        // Re-reading the previous issue on publication day cannot fulfil the new
        // slot. Keep it due, e.g. when the publisher releases a few days later.
        if (!latestPeriod || latestPeriod < plan.magazines[family].latestScheduledDate.slice(0, 7)) complete.delete(family);
      }
      sourceHealth.push({ type: 'magazine_index', status: 'complete', checkedAt: index.checkedAt, requestedFamilies: magazineFamilies, requestedEditionCount: editions.length });
      for (const url of editions) {
        try {
          const response = await boundedRequest(url);
          const parsed = discoverMagazine(response.body, url, response.checkedAt);
          candidates.push(...parsed.candidates);
          sourceHealth.push({ type: 'magazine', url, status: 'links_extracted', checkedAt: response.checkedAt, candidates: parsed.candidates.length, malformedLinks: parsed.malformedLinks });
          if (parsed.malformedLinks) gaps.push(`Magazine ${new URL(url).pathname.split('/').at(-1)} bevat ${parsed.malformedLinks} ongeldige webshoplinks; niet automatisch gerepareerd.`);
        } catch (error) {
          complete.delete(magazineFamily(url));
          sourceHealth.push({ type: 'magazine', url, status: 'unreachable_or_invalid', reason: error.message });
          gaps.push('Niet alle geïndexeerde magazine-edities konden worden gelezen.');
        }
      }
      for (const family of complete) refreshState[family] = index.checkedAt;
      if (complete.size !== magazineFamilies.length) gaps.push('Niet alle toegestane magazinefamilies zijn volledig gecontroleerd; verversing blijft verschuldigd.');
    } catch (error) {
      sourceHealth.push({ type: 'magazine_index', status: 'unreachable_or_invalid', reason: error.message });
      gaps.push('Magazine-index kon niet volledig worden gelezen.');
    }
    gaps.push('Alleen CeraSelect en ENJOY zijn opgenomen; magazinecontrole omvat links, geen historische backfill of OCR van beeldvoorwaarden.');
    const generatedAt = new Date().toISOString();
    if (previous && isBefore(generatedAt, previous.inventory.feed.generatedAt)) throw new Error('Clock precedes the last inventory generation');
    const currentHealth = [...new Map(sourceHealth.map((s) => [`${s.type}:${s.url ?? ''}`, s])).values()];
    if (currentHealth.some((s) => s.type === 'sitemap' && s.status === 'unreachable_or_invalid')) gaps.push('Niet alle publieke sitemaps konden opnieuw worden gecontroleerd.');
    if (currentHealth.some((s) => ['magazine', 'magazine_index'].includes(s.type) && s.status === 'unreachable_or_invalid')) gaps.push('Een magazinebron bleef onbereikbaar; eerdere waarnemingen zijn niet opnieuw bevestigd.');
    if (currentHealth.some((s) => s.type === 'imported_sitemap')) gaps.push('Eerdere sitemapwaarneming met oorspronkelijke datum bewaard; dit is geen verse servercontrole.');
    if (currentHealth.some((s) => s.type === 'magazine' && s.malformedLinks)) gaps.push('Een toegestaan magazine bevat ongeldige webshoplinks; die zijn niet automatisch gerepareerd.');
    const inventory = buildInventory({ collections, candidates, sourceHealth: currentHealth, gaps, previous: previous?.inventory, generatedAt });
    inventory.healthPolicyVersion = 1;
    inventory.discoveryVersion = DISCOVERY_VERSION;
    // Keep only the newest raw response per URL/product page; older complete
    // snapshots retain history without growing every subsequent generation.
    const latestSources = new Map();
    for (const source of sources.filter((s) => s.url !== 'https://catalog-service.adobe.io/graphql')) {
      latestSources.set(source.url ?? source.type, source);
    }
    // Category and search can have identical totals and page numbers but different
    // contents. Their mode is part of source identity, never their reported count.
    for (const collection of collections) for (const [index, page] of collection.pages.entries()) {
      latestSources.set(`catalogue:${collection.mode}:${index + 1}`, { ...page, catalogueMode: collection.mode, sha256: digest(page.body) });
    }
    const file = await store.commit({ runtime, inventory, collections, refreshState, sources: [...latestSources.values()] });
    return {
      file, requestCount, sourceBytes, plan, products: new Set(collections.flatMap((c) => c.products.map((p) => p.product.sku))).size,
      offers: inventory.feed.offers.length, discoveryOnly: inventory.evidence.filter((e) => !e.sku).length,
      verified: inventory.feed.offers.filter((o) => o.availability.verification === 'verified').length,
      categoryOnly, searchOnly, sourceHealth: currentHealth, coverageGaps: inventory.feed.health.coverageGaps,
    };
}
