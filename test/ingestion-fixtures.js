import { PAGE_SIZE } from '../ingestion/catalogue.js';

export const CHECKED = '2026-12-03T17:00:00Z';
export function productFixture(index = 0, overrides = {}) {
  return {
    __typename: 'SimpleProductView', sku: `synthetic_${index}`, name: `Synthetic offer ${index}`,
    url: `https://voordelen.cera.coop/synthetic-${index}`, inStock: true,
    shortDescription: '<p>Synthetic ingestion fixture; not live Cera evidence.</p>', images: [],
    attributes: [
      { name: 'terms_and_conditions', value: '<p>Enkel in winkels; niet online.</p>' },
      { name: 'display_price', value: '<span>25%</span>' },
      { name: 'cera_is_salable', value: 'yes' },
      { name: 'salable_until', value: '2026-12-31 22:59:00' },
      { name: 'internal_name', value: 'Operational field must not enter normalized inventory.' },
    ], ...overrides,
  };
}

export function collectionFixture(products = [productFixture()], mode = 'search') {
  return { mode, count: products.length, pages: [], products: products.map((product) => ({ product, checkedAt: CHECKED, mode })) };
}

export function pageFixture(cp = 1, count = 25) {
  return { data: { productSearch: {
    total_count: count, page_info: { current_page: cp, total_pages: Math.ceil(count / PAGE_SIZE) },
    items: Array.from({ length: Math.min(PAGE_SIZE, count - (cp - 1) * PAGE_SIZE) }, (_, i) => ({ productView: productFixture((cp - 1) * PAGE_SIZE + i) })),
  } } };
}

export function candidateFixture(url = 'https://voordelen.cera.coop/synthetic-missing', page = 38) {
  return { url, source: { type: 'magazine', url: 'https://magazines.cera.coop/CeraSelect/NL/2026/9/synthetic.html', checkedAt: CHECKED, page, edition: 'Synthetic edition' } };
}
