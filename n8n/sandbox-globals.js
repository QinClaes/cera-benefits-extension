// n8n's Code sandbox has TextEncoder/Decoder but no WHATWG URL constructor.
// Bundle the implementation locally; do not fetch runtime dependencies.
// Use the maintained WHATWG parser, without WebIDL's browser-global registry
// (which assumes SharedArrayBuffer exists in n8n's restricted sandbox).
const parser = require('whatwg-url/lib/url-state-machine.js');
const encoded = require('whatwg-url/lib/urlencoded.js');

export class URL {
  constructor(input, base) {
    const baseURL = base === undefined ? null : parser.basicURLParse(String(base));
    if (base !== undefined && !baseURL) throw new TypeError('Invalid base URL');
    this.value = parser.basicURLParse(String(input), { baseURL });
    if (!this.value) throw new TypeError('Invalid URL');
  }
  get href() { return parser.serializeURL(this.value); }
  get origin() { return parser.serializeURLOrigin(this.value); }
  get protocol() { return `${this.value.scheme}:`; }
  get username() { return this.value.username; }
  get password() { return this.value.password; }
  get hostname() { return this.value.host === null ? '' : parser.serializeHost(this.value.host); }
  get port() { return this.value.port === null ? '' : String(this.value.port); }
  get pathname() { return parser.serializePath(this.value); }
  set pathname(value) {
    if (parser.hasAnOpaquePath(this.value)) return;
    this.value.path = [];
    parser.basicURLParse(String(value), { url: this.value, stateOverride: 'path start' });
  }
  get search() { return this.value.query ? `?${this.value.query}` : ''; }
  set search(value) {
    this.value.query = value === '' ? null : '';
    if (value !== '') parser.basicURLParse(String(value).replace(/^\?/, ''), { url: this.value, stateOverride: 'query' });
  }
  get hash() { return this.value.fragment ? `#${this.value.fragment}` : ''; }
  set hash(value) {
    this.value.fragment = value === '' ? null : '';
    if (value !== '') parser.basicURLParse(String(value).replace(/^#/, ''), { url: this.value, stateOverride: 'fragment' });
  }
  get searchParams() {
    const pairs = encoded.parseUrlencodedString(this.value.query ?? '');
    return { has: (key) => pairs.some(([name]) => name === key), keys: () => pairs.map(([name]) => name).values() };
  }
  toString() { return this.href; }
  toJSON() { return this.href; }
}
