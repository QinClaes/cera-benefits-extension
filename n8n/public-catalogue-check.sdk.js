import { workflow, node, trigger, expr } from '@n8n/workflow-sdk';

// Reproducible diagnostic, not production ingestion. All pages are bounded.
// The x-api-key below is Cera's public storefront application identifier,
// observed in page JavaScript, not a personal credential or privileged API key.
const categoryQuery = 'query GetCategoryProducts($path: String!, $bust: [String!]!, $ps: Int!, $cp: Int!, $ctx: QueryContextInput) { productSearch(phrase: "", filter: [{ attribute: "categoryPath", eq: $path }, { attribute: "categoryPath", in: $bust }], sort: [{ attribute: "position", direction: ASC }], page_size: $ps, current_page: $cp, context: $ctx) { total_count page_info { current_page total_pages } items { productView { __typename sku name url inStock shortDescription images { url label roles } attributes { name value } } } } }';
const searchQuery = 'query PublicStoreSearch($phrase: String!, $ps: Int!, $cp: Int!) { productSearch(phrase: $phrase, filter: [{ attribute: "visibility", in: ["Search", "Catalog, Search"] }], sort: [{ attribute: "relevance", direction: DESC }], page_size: $ps, current_page: $cp, context: null) { total_count page_info { current_page total_pages } items { productView { __typename sku name url inStock shortDescription images { url label roles } attributes { name value } } } } }';
const start = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Manual retrieval check', position: [0, 0] }, output: [{}] });
const targets = node({
  type: 'n8n-nodes-base.set', version: 3.5,
  config: {
    name: 'Public source targets', position: [240, 0], parameters: {
      mode: 'raw', jsonOutput: expr('{{ { targets: [ ...[1,2,3,4].map(cp => ({label: "category page " + cp, url: "https://catalog-service.adobe.io/graphql", body: {query: ' + JSON.stringify(categoryQuery) + ', variables: {path: "alle-voordelen", bust: ["alle-voordelen"], ps: 24, cp, ctx: null}}})), ...[1,2,3,4].map(cp => ({label: "public search empty page " + cp, url: "https://catalog-service.adobe.io/graphql", body: {query: ' + JSON.stringify(searchQuery) + ', variables: {phrase: "", ps: 24, cp}}})), ...["bol", "J. Bally", "Glen Moray"].map(phrase => ({label: "public search " + phrase, url: "https://catalog-service.adobe.io/graphql", body: {query: ' + JSON.stringify(searchQuery) + ', variables: {phrase, ps: 24, cp: 1}}})) ] } }}')
    }
  },
  output: [{ targets: [{ label: 'category page 1', url: 'https://catalog-service.adobe.io/graphql', body: {} }] }]
});
const split = node({
  type: 'n8n-nodes-base.splitOut', version: 1.1,
  config: { name: 'One source at a time', position: [480, 0], parameters: { fieldToSplitOut: 'targets', include: 'noOtherFields', options: {} } },
  output: [{ label: 'category page 1', url: 'https://catalog-service.adobe.io/graphql', body: {} }]
});
const fetchSource = node({
  type: 'n8n-nodes-base.httpRequest', version: 4.5,
  config: {
    name: 'Fetch public source', position: [720, 0], onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: expr('{{ $json.url }}'), authentication: 'none', sendHeaders: true,
      headerParameters: { parameters: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'x-api-key', value: '746f5ea3516b4daabcea44479b9869d3' },
        { name: 'Magento-Environment-Id', value: '0baf9799-80e7-49f9-9311-2fb7ab3a0322' },
        { name: 'Magento-Website-Code', value: 'cera_nl' },
        { name: 'Magento-Store-Code', value: 'cera_nl_store' },
        { name: 'Magento-Store-View-Code', value: 'nl' }
      ] },
      sendBody: true, contentType: 'json', specifyBody: 'json', jsonBody: expr('{{ $json.body }}'),
      options: {
        timeout: 25000, batching: { batch: { batchSize: 1, batchInterval: 1000 } },
        redirect: { redirect: { followRedirects: false } },
        response: { response: { fullResponse: true, neverError: true, responseFormat: 'json' } }
      }
    }
  },
  output: [{ statusCode: 200, body: { data: { productSearch: { total_count: 1, page_info: { current_page: 1, total_pages: 1 }, items: [] } } } }]
});
const evidence = node({
  type: 'n8n-nodes-base.set', version: 3.5,
  config: {
    name: 'Retrieval evidence', position: [960, 0], parameters: {
      mode: 'raw', jsonOutput: expr('{{ { label: $("One source at a time").item.json.label, checkedAt: $now.toISO(), statusCode: $json.statusCode ?? null, errors: $json.body?.errors ?? null, totalCount: $json.body?.data?.productSearch?.total_count ?? null, pageInfo: $json.body?.data?.productSearch?.page_info ?? null, products: ($json.body?.data?.productSearch?.items ?? []).map(i => ({ sku: i.productView.sku, name: i.productView.name, url: i.productView.url, inStock: i.productView.inStock, termsLength: (i.productView.attributes ?? []).find(a => a.name === "terms_and_conditions")?.value.length ?? 0 })), error: $json.error ?? null } }}')
    }
  },
  output: [{ label: 'category page 1', statusCode: 200, totalCount: 1, products: [] }]
});

export default workflow('cera-public-catalogue-check', 'Cera — Public catalogue check', {
  settings: { timezone: 'Europe/Brussels', executionTimeout: 300, saveManualExecutions: true, saveDataSuccessExecution: 'all', saveDataErrorExecution: 'all' }
}).add(start).to(targets).to(split).to(fetchSource).to(evidence);
