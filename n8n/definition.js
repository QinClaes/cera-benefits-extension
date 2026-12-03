import { PUBLIC_HEADERS } from '../ingestion/http.js';
import { LIVE_TABLE_ID, LIVE_SNAPSHOT_BYTES, LEASE_MS, planLiveRun, prepareLiveCommit } from './bounded.js';
import historicalSitemap from '../artifacts/public-sitemap-browser-sample.json' with { type: 'json' };

// The ID is the actual output of manual setup execution 1443. Data Table has
// no credential; MCP's credential-required resource picker cannot resolve it.
export const CERA_TABLE_ID = 'XjPWDAt446Kz9VAu';
const table = { __rl: true, mode: 'list', value: LIVE_TABLE_ID, cachedResultName: 'cera_runtime_v1' };
const code = (name, jsCode, x, y = 0) => ({ name, type: 'n8n-nodes-base.code', typeVersion: 2, parameters: { mode: 'runOnceForAllItems', jsCode }, position: [x, y] });
const read = (name, x) => ({ name, type: 'n8n-nodes-base.dataTable', typeVersion: 1.1, parameters: { resource: 'row', operation: 'get', dataTableId: table, returnAll: false, limit: 1, orderBy: true, orderByColumn: 'generation_started_at', orderByDirection: 'DESC' }, position: [x, 0], alwaysOutputData: true });
const gate = (name, field, x) => ({ name, type: 'n8n-nodes-base.if', typeVersion: 2.3, parameters: { conditions: { options: { caseSensitive: true, typeValidation: 'strict', version: 2 }, conditions: [{ leftValue: `={{ $json.${field} }}`, operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} }, position: [x, 0] });
const filter = (keyName, keyValue, condition = 'eq') => ({ keyName, condition, keyValue });
const update = (name, conditions, value, x) => ({ name, type: 'n8n-nodes-base.dataTable', typeVersion: 1.1, parameters: { resource: 'row', operation: 'update', dataTableId: table, matchType: 'allConditions', filters: { conditions }, columns: { mappingMode: 'defineBelow', value, schema: Object.keys(value).map(id => ({ id, displayName: id, type: 'string', display: true })) }, options: {} }, position: [x, 0], alwaysOutputData: true });

export function ingestionNodes(runtime) {
  const nodes = [
    { name: 'Manual Cera retrieval', type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, parameters: {}, position: [0, 0] },
    { name: 'Daily due-source check', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.4, parameters: { rule: { interval: [{ field: 'days', daysInterval: 1, triggerAtHour: 4, triggerAtMinute: 0 }] }, misfirePolicy: 'coalesce' }, position: [0, 200] },
    code('Prepare Cera lease', `const startedAt=new Date().toISOString(); return [{json:{startedAt,leaseToken:"cera:"+$execution.id,leaseUntil:new Date(Date.parse(startedAt)+${LEASE_MS}).toISOString()}}];`, 240),
    update('Acquire exclusive Cera lease', [filter('slot', 'lease'), filter('lease_until', '={{ $json.startedAt }}', 'lt')], { lease_token: '={{ $json.leaseToken }}', lease_until: '={{ $json.leaseUntil }}' }, 480),
    code('Check Cera lease ownership', 'const row=$input.first().json; const plan=$("Prepare Cera lease").first().json; return [{json:{acquired:row.lease_token===plan.leaseToken && row.lease_until===plan.leaseUntil}}];', 600),
    gate('Cera lease acquired?', 'acquired', 720),
    { ...read('Read latest complete Cera snapshot', 960), parameters: { resource: 'row', operation: 'get', dataTableId: table, returnAll: false, limit: 5 } },
    code('Initialize independent refresh state', `const LEASE_MS=${LEASE_MS}; ${planLiveRun.toString()} const plan=planLiveRun($input.all().map(i=>i.json),$execution.id,$("Prepare Cera lease").first().json.startedAt); if(!plan.previous.sources.some(s=>s.type==="historical_browser_sitemap")) plan.previous.sources.push({type:"historical_browser_sitemap",...${JSON.stringify(historicalSitemap)}}); return [{json:plan}];`, 1200),
    code('Cera retrieval already running', 'return [{json:{stored:false,skipped:true,reason:"Another Cera retrieval owns the lease"}}];', 960, -200),
    code('Advance shared Cera ingestion', runtime, 720),
    gate('Complete generation?', 'done', 960),
    code('Prepare allowlisted source request', 'const state=$input.first().json; const p=state.pending; if(!p || typeof p.url!=="string") throw new Error("No pending Cera source"); return [{json:{...state,url:p.url,isCatalogue:!!p.body,method:p.body ? "POST" : "GET",requestBody:p.body ? JSON.stringify(p.body) : ""}}];', 1200, 250),
    gate('Catalogue request?', 'isCatalogue', 1320),
    { name: 'Fetch public Cera catalogue', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.5, parameters: { method: 'POST', url: 'https://catalog-service.adobe.io/graphql', authentication: 'none', sendHeaders: true, specifyHeaders: 'json', jsonHeaders: JSON.stringify(PUBLIC_HEADERS), sendBody: true, contentType: 'raw', rawContentType: 'application/json', body: '={{ $json.requestBody }}', options: { timeout: 25000, batching: { batch: { batchSize: 1, batchInterval: 1000 } }, redirect: { redirect: { followRedirects: false } }, response: { response: { fullResponse: true, neverError: true, responseFormat: 'text', outputPropertyName: 'data' } } } }, position: [1440, 250] },
    { name: 'Fetch public magazine or sitemap', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.5, parameters: { method: 'GET', url: '={{ $json.url }}', authentication: 'none', sendHeaders: true, headerParameters: { parameters: [{ name: 'Accept', value: 'text/html,application/xml,text/xml' }] }, options: { timeout: 25000, batching: { batch: { batchSize: 1, batchInterval: 1000 } }, redirect: { redirect: { followRedirects: false } }, response: { response: { fullResponse: true, neverError: true, responseFormat: 'text', outputPropertyName: 'data' } } } }, position: [1440, 500] },
    code('Retain dated source evidence', 'const state=$("Prepare allowlisted source request").item.json; const r=$input.first().json; const body=r.data ?? r.body; if(typeof body!=="string" || new TextEncoder().encode(body).byteLength>4194304) throw new Error("Invalid source body"); const responses=[...state.responses,{request:state.pending,response:{status:r.statusCode,contentType:r.headers?.["content-type"] ?? "",body,checkedAt:new Date().toISOString()}}]; if(responses.length>90) throw new Error("Cera request budget"); return [{json:{startedAt:state.startedAt,previous:state.previous,responses}}];', 1680, 250),
    gate('No refresh due?', 'skipped', 1200),
    code('Validate bounded Cera commit', `const LIVE_SNAPSHOT_BYTES=${LIVE_SNAPSHOT_BYTES}; ${prepareLiveCommit.toString()} return [{json:prepareLiveCommit($input.first().json,$("Initialize independent refresh state").first().json)}];`, 1440),
    update('Rotate complete Cera generation', [filter('id', '={{ $json.slotId }}'), filter('generation_started_at', '={{ $json.slotGeneration }}')], { generation_started_at: '={{ $json.generation_started_at }}', snapshot_json: '={{ $json.snapshot_json }}' }, 1680),
    code('Confirm atomic Cera commit', 'const row=$input.first().json; const expected=$("Validate bounded Cera commit").first().json; if(row.id!==expected.slotId || row.generation_started_at!==expected.generation_started_at || row.snapshot_json!==expected.snapshot_json) throw new Error("Cera slot compare-and-swap failed"); return [{json:{committed:true}}];', 1920),
    update('Release Cera lease', [filter('slot', 'lease'), filter('lease_token', '={{ $("Prepare Cera lease").first().json.leaseToken }}')], { lease_token: '', lease_until: '1970-01-01T00:00:00.000Z' }, 2160),
    code('Cera retrieval summary', 'const s=$("Advance shared Cera ingestion").item.json; return [{json:{stored:!s.skipped,snapshotBytes:s.snapshot_json ? new TextEncoder().encode(s.snapshot_json).byteLength : 0,...s.summary}}];', 1680),
  ];
  const layout = {
    'Prepare Cera lease': [240, 0], 'Acquire exclusive Cera lease': [480, 0],
    'Check Cera lease ownership': [720, 0], 'Cera lease acquired?': [960, 0],
    'Read latest complete Cera snapshot': [1200, 0], 'Initialize independent refresh state': [1440, 0],
    'Cera retrieval already running': [1200, -250],
    'Advance shared Cera ingestion': [1800, 0], 'Complete generation?': [2040, 0],
    'Prepare allowlisted source request': [2280, 250], 'Catalogue request?': [2520, 250],
    'Fetch public Cera catalogue': [2760, 250], 'Fetch public magazine or sitemap': [2760, 500],
    'Retain dated source evidence': [3000, 250],
    'No refresh due?': [3360, 0], 'Validate bounded Cera commit': [3600, 200],
    'Rotate complete Cera generation': [3840, 200], 'Confirm atomic Cera commit': [4080, 200],
    'Release Cera lease': [4320, 0], 'Cera retrieval summary': [4560, 0],
  };
  return nodes.map(n => ({ ...n, position: layout[n.name] ?? n.position }));
}

export const ingestionEdges = [
  ['Manual Cera retrieval', 'Prepare Cera lease'], ['Daily due-source check', 'Prepare Cera lease'],
  ['Prepare Cera lease', 'Acquire exclusive Cera lease'], ['Acquire exclusive Cera lease', 'Check Cera lease ownership'], ['Check Cera lease ownership', 'Cera lease acquired?'], ['Cera lease acquired?', 'Read latest complete Cera snapshot', 0], ['Cera lease acquired?', 'Cera retrieval already running', 1],
  ['Read latest complete Cera snapshot', 'Initialize independent refresh state'], ['Initialize independent refresh state', 'Advance shared Cera ingestion'],
  ['Advance shared Cera ingestion', 'Complete generation?'], ['Complete generation?', 'No refresh due?', 0], ['Complete generation?', 'Prepare allowlisted source request', 1],
  ['Prepare allowlisted source request', 'Catalogue request?'], ['Catalogue request?', 'Fetch public Cera catalogue', 0], ['Catalogue request?', 'Fetch public magazine or sitemap', 1], ['Fetch public Cera catalogue', 'Retain dated source evidence'], ['Fetch public magazine or sitemap', 'Retain dated source evidence'], ['Retain dated source evidence', 'Advance shared Cera ingestion'],
  ['No refresh due?', 'Release Cera lease', 0], ['No refresh due?', 'Validate bounded Cera commit', 1], ['Validate bounded Cera commit', 'Rotate complete Cera generation'], ['Rotate complete Cera generation', 'Confirm atomic Cera commit'], ['Confirm atomic Cera commit', 'Release Cera lease'], ['Release Cera lease', 'Cera retrieval summary'],
];

export function feedNodes(runtime) {
  return [
    { name: 'Cera feed request', type: 'n8n-nodes-base.webhook', typeVersion: 2.2, parameters: { httpMethod: 'GET', path: 'cera-benefits-v1', authentication: 'none', responseMode: 'responseNode', options: {} }, position: [0, 0] },
    read('Read complete Cera generation', 240),
    code('Validate public Cera feed', runtime, 480),
    code('Summarize feed delivery', 'return [{json:{status:$json.status,etag:$json.etag,offers:$json.body?.offers?.length ?? 0,generatedAt:$json.body?.generatedAt ?? null,sourceCheckedAt:$json.body?.health?.sourceCheckedAt ?? null}}];', 720, 200),
    { name: 'Respond with Cera feed', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.5, parameters: { respondWith: 'text', responseBody: '={{ $json.body === null ? "" : JSON.stringify($json.body) }}', options: { responseCode: '={{ $json.status }}', responseHeaders: { entries: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }, { name: 'Cache-Control', value: 'no-cache' }, { name: 'ETag', value: '={{ $json.etag }}' }, { name: 'X-Content-Type-Options', value: 'nosniff' }] }, enableStreaming: false } }, position: [720, 0] },
  ];
}
export const feedEdges = [['Cera feed request', 'Read complete Cera generation'], ['Read complete Cera generation', 'Validate public Cera feed'], ['Validate public Cera feed', 'Respond with Cera feed'], ['Validate public Cera feed', 'Summarize feed delivery']];

// SDK code remains a static graph. The large locally bundled normalizer is
// attached afterwards using updateNodeParameters, never executed at build time.
export function sdkDefinition(nodes, edges, { id, name, groups = [] }) {
  const lines = ["import { workflow, node, trigger, expr } from '@n8n/workflow-sdk';"];
  const variables = new Map(nodes.map((n, i) => [n.name, `n${i}`]));
  function serialize(value) {
    if (typeof value === 'string' && value.startsWith('={{')) return `expr(${JSON.stringify(value.slice(1))})`;
    if (Array.isArray(value)) return `[${value.map(serialize).join(',')}]`;
    if (value && typeof value === 'object') return `{${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}:${serialize(v)}`).join(',')}}`;
    return JSON.stringify(value);
  }
  for (const n of nodes) {
    const { type, typeVersion: version, ...config } = n;
    const factory = /(?:manualTrigger|scheduleTrigger|\.webhook)$/.test(type) ? 'trigger' : 'node';
    const sample = { done: false, skipped: false, acquired: true, startedAt: '2026-12-03T00:00:00.000Z', leaseToken: 'cera:sample', leaseUntil: '2026-12-03T00:20:00.000Z', slotId: 3, slotGeneration: '', isCatalogue: true, url: 'https://catalog-service.adobe.io/graphql', requestBody: '{}', generation_started_at: '2026-12-03T00:00:00.000Z', snapshot_json: '{}', status: 200, body: null, etag: '"sample"' };
    lines.push(`const ${variables.get(n.name)} = ${factory}(${serialize({ type, version, config, output: [sample] })});`);
  }
  let graph = `export default workflow(${JSON.stringify(id)},${JSON.stringify(name)},{settings:{timezone:'Europe/Brussels',executionTimeout:600,saveDataSuccessExecution:'none',saveDataErrorExecution:'none',saveManualExecutions:false}})`;
  for (const [from, to, index = 0] of edges) graph += `.add(${variables.get(from)}.output(${index}).to(${variables.get(to)}))`;
  for (const group of groups) graph += `.group(${JSON.stringify(group.name)},[${group.nodes.map((n) => variables.get(n)).join(',')}],{description:${JSON.stringify(group.description)}})`;
  return lines.join('\n') + '\n' + graph + ';\n';
}
