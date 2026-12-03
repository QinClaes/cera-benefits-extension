import { setTimeout as delay } from 'node:timers/promises';
import { CATALOGUE_ENDPOINT, requestPublic } from './http.js';
import { promotionUrl } from './content.js';
import { instant } from '../lib/dates.js';

export const PAGE_SIZE = 24;
const FIELDS = 'total_count page_info { current_page total_pages } items { productView { __typename sku name url inStock shortDescription images { url label roles } attributes { name value } } }';
const QUERIES = {
  category: `query PublicCategory($cp: Int!, $ps: Int!) { productSearch(phrase: "", filter: [{attribute: "categoryPath", eq: "alle-voordelen"}, {attribute: "categoryPath", in: ["alle-voordelen"]}], sort: [{attribute: "position", direction: ASC}], page_size: $ps, current_page: $cp, context: null) { ${FIELDS} } }`,
  search: `query PublicSearch($cp: Int!, $ps: Int!) { productSearch(phrase: "", filter: [{attribute: "visibility", in: ["Search", "Catalog, Search"]}], sort: [{attribute: "relevance", direction: DESC}], page_size: $ps, current_page: $cp, context: null) { ${FIELDS} } }`,
};

function string(value, max, field) {
  if (typeof value !== 'string' || value.length > max) throw new TypeError(`Invalid product ${field}`);
  return value;
}

export function readProduct(product) {
  if (!product || typeof product !== 'object' || !Array.isArray(product.attributes) || product.attributes.length > 200) throw new TypeError('Invalid product shape');
  const sku = string(product.sku, 256, 'SKU');
  const name = string(product.name, 1000, 'name');
  if (!sku.trim() || !name.trim() || /[\u0000-\u001f]/.test(sku)) throw new TypeError('Empty or invalid product identity');
  const url = promotionUrl(product.url);
  if (!url || new URL(url).origin !== 'https://voordelen.cera.coop') throw new TypeError('Invalid product URL');
  if (typeof product.inStock !== 'boolean') throw new TypeError('Invalid stock flag');
  const attributes = new Map();
  for (const attribute of product.attributes) {
    const key = string(attribute?.name, 200, 'attribute name');
    const value = string(attribute?.value, 300000, 'attribute value');
    if (attributes.has(key)) throw new TypeError('Duplicate product attribute');
    attributes.set(key, value);
  }
  return { sku, name, url, inStock: product.inStock, shortDescription: string(product.shortDescription ?? '', 100000, 'description'), attributes };
}

export async function collectCatalogue(mode, { request = requestPublic, pause = delay, intervalMs = 1000, maxPages = 30 } = {}) {
  if (!Object.hasOwn(QUERIES, mode)) throw new TypeError('Unknown catalogue mode');
  const pages = [];
  const products = [];
  const seen = new Set();
  let expectedCount;
  let totalPages;
  for (let cp = 1; cp <= (totalPages ?? 1); cp++) {
    if (cp > 1) await pause(intervalMs);
    const response = await request(CATALOGUE_ENDPOINT, { body: { query: QUERIES[mode], variables: { ps: PAGE_SIZE, cp } } });
    instant(response.checkedAt);
    const json = JSON.parse(response.body);
    if (json.errors !== undefined && (!Array.isArray(json.errors) || json.errors.length)) throw new Error('Public catalogue GraphQL errors');
    const data = json.data?.productSearch;
    if (!data || !Number.isInteger(data.total_count) || data.total_count < 1 || data.total_count > PAGE_SIZE * maxPages) throw new Error('Empty or excessive catalogue count; review required');
    if (!data.page_info || data.page_info.current_page !== cp || data.page_info.total_pages !== Math.ceil(data.total_count / PAGE_SIZE)) throw new Error('Invalid catalogue pagination');
    if (cp === 1) { expectedCount = data.total_count; totalPages = data.page_info.total_pages; }
    if (data.total_count !== expectedCount || data.page_info.total_pages !== totalPages) throw new Error('Catalogue changed during pagination');
    const expectedLength = cp === totalPages ? expectedCount - PAGE_SIZE * (cp - 1) : PAGE_SIZE;
    if (!Array.isArray(data.items) || data.items.length !== expectedLength) throw new Error('Incomplete catalogue page');
    for (const item of data.items) {
      const product = readProduct(item?.productView);
      if (seen.has(product.sku)) throw new Error('Duplicate SKU across catalogue pages');
      seen.add(product.sku);
      products.push({ product: item.productView, checkedAt: response.checkedAt, mode });
    }
    pages.push(response);
  }
  if (products.length !== expectedCount) throw new Error('Incomplete catalogue inventory');
  return { mode, products, pages, count: expectedCount };
}
