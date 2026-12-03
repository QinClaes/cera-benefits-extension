import { workflow, node, trigger, expr } from '@n8n/workflow-sdk';

const start = trigger({
  type: 'n8n-nodes-base.manualTrigger', version: 1,
  config: { name: 'Manual retrieval check', position: [0, 0] }, output: [{}]
});
const targets = node({
  type: 'n8n-nodes-base.set', version: 3.5,
  config: {
    name: 'Public source targets', position: [240, 0],
    parameters: { mode: 'raw', jsonOutput: JSON.stringify({ targets: [
      { label: 'webshop robots', url: 'https://voordelen.cera.coop/robots.txt' },
      { label: 'catalogue page 1', url: 'https://voordelen.cera.coop/alle-voordelen?p=1' },
      { label: 'catalogue page 2', url: 'https://voordelen.cera.coop/alle-voordelen?p=2' },
      { label: 'webshop sitemap', url: 'https://voordelen.cera.coop/media/sitemap/sitemap_nl.xml' },
      { label: 'store-only Foot Locker', url: 'https://voordelen.cera.coop/foot-locker-1' },
      { label: 'sold-out Airbnb example', url: 'https://voordelen.cera.coop/airbnb' },
      { label: 'missing rum example', url: 'https://voordelen.cera.coop/j-bally-rum' },
      { label: 'bol catalogue omission', url: 'https://voordelen.cera.coop/bol-2026-09' },
      { label: 'magazine index', url: 'https://www.cera.coop/nl/particulieren/genieten-van-voordelen/magazines' },
      { label: 'CeraSelect edition', url: 'https://magazines.cera.coop/CeraSelect/NL/2026/9/CeraSelect_2026_2_NL_CJBY54V8R.html' },
      { label: 'ENJOY edition', url: 'https://magazines.cera.coop/Enjoy/NL/2026/5/Cera_ENJOY_2026_NL_56053567.html' },
      { label: 'magazine condition asset', url: 'https://magazines.cera.coop/Enjoy/NL/2026/5/assets/images/item_5498.png' }
    ] }) }
  },
  output: [{ targets: [{ label: 'webshop robots', url: 'https://voordelen.cera.coop/robots.txt' }] }]
});
const split = node({
  type: 'n8n-nodes-base.splitOut', version: 1.1,
  config: { name: 'One source at a time', position: [480, 0], parameters: { fieldToSplitOut: 'targets', include: 'noOtherFields', options: {} } },
  output: [{ label: 'webshop robots', url: 'https://voordelen.cera.coop/robots.txt' }]
});
const fetchSource = node({
  type: 'n8n-nodes-base.httpRequest', version: 4.5,
  config: {
    name: 'Fetch public source', position: [720, 0], onError: 'continueRegularOutput',
    parameters: {
      method: 'GET', url: expr('{{ $json.url }}'), authentication: 'none', sendHeaders: true,
      headerParameters: { parameters: [
        { name: 'User-Agent', value: 'CeraBenefitsIndexer/0.1 (independent member-benefit index; public sources only)' },
        { name: 'Accept', value: 'text/html,application/xml,text/plain,image/png;q=0.9,*/*;q=0.5' }
      ] },
      options: {
        timeout: 20000, batching: { batch: { batchSize: 1, batchInterval: 800 } },
        redirect: { redirect: { followRedirects: false } },
        response: { response: { fullResponse: true, neverError: true, responseFormat: 'text', outputPropertyName: 'data' } }
      }
    }
  },
  output: [{ statusCode: 200, headers: { 'content-type': 'text/plain' }, data: 'User-agent: *' }]
});
const evidence = node({
  type: 'n8n-nodes-base.set', version: 3.5,
  config: {
    name: 'Retrieval evidence', position: [960, 0],
    parameters: {
      mode: 'raw',
      jsonOutput: expr('{{ { label: $("One source at a time").item.json.label, url: $("One source at a time").item.json.url, checkedAt: $now.toISO(), statusCode: $json.statusCode ?? null, contentType: $json.headers?.["content-type"] ?? null, redirect: $json.headers?.location ?? null, length: String($json.data ?? $json.body ?? "").length, title: (String($json.data ?? $json.body ?? "").match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i) ?? [])[1] ?? null, hasOfferConditions: /voorwaarden|aanbod geldig|uitverkocht/i.test(String($json.data ?? $json.body ?? "")), excerpt: String($json.data ?? $json.body ?? "").slice(0, 350), error: $json.error?.message ?? $json.error ?? null } }}')
    }
  },
  output: [{ label: 'webshop robots', statusCode: 200, contentType: 'text/plain', length: 4000 }]
});

export default workflow('cera-retrieval-check', 'Cera — Public source retrieval check', {
  settings: { timezone: 'Europe/Brussels', executionTimeout: 300, saveManualExecutions: true, saveDataSuccessExecution: 'all', saveDataErrorExecution: 'all' }
}).add(start).to(targets).to(split).to(fetchSource).to(evidence);
