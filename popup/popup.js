import { browseOffers, ORDERING_LABELS } from '../lib/catalogue.js';
import { matchOffers } from '../lib/matcher.js';
import { orderingState, redemptionLabel } from '../lib/offers.js';
import { practicalDetails } from './practical.js';

const byId = (id) => document.getElementById(id);
const dateTime = (value) => new Intl.DateTimeFormat('nl-BE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' }).format(new Date(value));
let data = { cache: null, savedIds: [], sync: null, feedConfigured: false };
let currentUrl = '';
let announcement;

async function request(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) throw new Error('Cera operation unavailable');
  return response.data;
}

function text(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function offerRow(offer) {
  const row = text('li', '', 'offer');
  row.append(text('h3', offer.title), text('p', offer.benefit), text('p', ORDERING_LABELS[orderingState(offer)], 'state'), text('p', redemptionLabel(offer), 'redemption'));
  if (offer.ordering.endDate) row.append(text('p', `Bestellen t/m ${offer.ordering.endDate}`, 'meta'));
  if (offer.redemption.expiresOn) row.append(text('p', `Voucher inwisselen t/m ${offer.redemption.expiresOn}`, 'meta'));
  const details = document.createElement('details');
  details.append(text('summary', 'Voorwaarden en bron'));
  details.append(text('p', offer.summary), text('p', offer.availability.reason));
  const conditions = document.createElement('ul');
  for (const value of [...offer.eligibility, ...offer.redemption.restrictions, ...offer.redemption.steps]) conditions.append(text('li', value));
  details.append(conditions);
  if (offer.practical?.length) details.append(practicalDetails(offer));
  for (const source of offer.sources) details.append(text('p', `${source.type} · waargenomen ${dateTime(source.checkedAt)}`, 'meta'));
  row.append(details);
  const actions = text('div', '', 'offer-actions');
  if (offer.detailUrl) {
    const link = text('a', 'Bekijk bij Cera');
    link.href = offer.detailUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `Bekijk bij Cera: ${offer.title}`);
    actions.append(link);
  }
  const save = text('button', data.savedIds.includes(offer.id) ? 'Bewaard' : 'Bewaren');
  save.type = 'button';
  save.setAttribute('aria-pressed', String(data.savedIds.includes(offer.id)));
  save.setAttribute('aria-label', `${save.textContent}: ${offer.title}`);
  let saving = false;
  save.addEventListener('click', async () => {
    if (saving) return;
    saving = true;
    // Native disabled blurs the focused button in Chromium. Keep the control
    // in the tab order; ARIA describes the state and this guard blocks repeats.
    save.setAttribute('aria-disabled', 'true');
    try {
      data.savedIds = await request({ type: 'save', id: offer.id, saved: !data.savedIds.includes(offer.id) });
      // Preserve keyboard focus when the same control remains in the list.
      const saved = data.savedIds.includes(offer.id);
      save.textContent = saved ? 'Bewaard' : 'Bewaren';
      save.setAttribute('aria-label', `${saved ? 'Bewaard' : 'Bewaren'}: ${offer.title}`);
      save.setAttribute('aria-pressed', String(saved));
      announce(saved ? 'Voordeel bewaard.' : 'Voordeel niet meer bewaard.');
      if (byId('scope').value === 'saved' && !saved) renderLists();
      if (!saved && byId('scope').value === 'saved') byId('scope').focus();
    } catch { announce('Bewaren is niet gelukt. Probeer opnieuw.'); }
    finally { saving = false; save.removeAttribute('aria-disabled'); }
  });
  actions.append(save);
  row.append(actions);
  return row;
}

function announce(message) {
  clearTimeout(announcement);
  announcement = setTimeout(() => { byId('status').textContent = message; }, 250);
}

function renderLists() {
  const offers = data.cache?.feed.offers ?? [];
  const matches = matchOffers(offers, currentUrl);
  byId('current-info').textContent = matches.length ? `${matches.length} Cera-verwijzing(en). Beschikbaarheid en voorwaarden staan per aanbieding.` : 'Geen bekende koppeling. Dat betekent niet dat er geen Cera-voordeel bestaat.';
  byId('current-offers').replaceChildren(...matches.map(offerRow));
  const scope = byId('scope').value;
  const results = browseOffers(offers, { query: byId('search').value, savedOnly: scope === 'saved', savedIds: data.savedIds, channel: scope === 'in_store' ? 'in_store' : '' });
  byId('count').textContent = `${results.results.length} van ${offers.length} producten en bronverwijzingen`;
  byId('offers').replaceChildren(...results.results.map(({ offer }) => offerRow(offer)));
  byId('empty').hidden = results.results.length > 0;
}

async function load() {
  data = await request({ type: 'read' });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentUrl = tab?.url ?? '';
  const { cache, feedConfigured, sync } = data;
  byId('refresh').disabled = !feedConfigured;
  byId('sync-info').textContent = !feedConfigured
    ? `Automatische feed wacht op activering.${cache ? ` Lokale momentopname: ${dateTime(cache.feed.generatedAt)}.` : ' Nog geen voordelen geladen.'}`
    : sync?.status === 'failed' ? 'Bijwerken mislukt; eerder geladen voordelen blijven zichtbaar.'
      : cache ? `Laatst ontvangen: ${dateTime(cache.receivedAt)}` : 'Nog geen voordelen ontvangen. Kies Bijwerken.';
  byId('source-info').textContent = cache ? `Broncontrole: ${cache.feed.health.sourceCheckedAt ? dateTime(cache.feed.health.sourceCheckedAt) : 'onbekend'}. Downloaden is geen nieuwe beschikbaarheidscontrole.` : 'Nog geen brongegevens. De feed wordt pas na goedkeuring geactiveerd.';
  byId('gaps').replaceChildren(...(cache?.feed.health.coverageGaps ?? []).map((gap) => text('li', gap)));
  renderLists();
}

byId('search').addEventListener('input', () => { renderLists(); announce(byId('count').textContent); });
byId('scope').addEventListener('change', () => { renderLists(); announce(byId('count').textContent); });
byId('refresh').addEventListener('click', async () => {
  byId('refresh').disabled = true;
  byId('refresh').textContent = 'Bijwerken…';
  try { await request({ type: 'refresh' }); await load(); announce('Voordelen bijgewerkt. Brondata behouden hun oorspronkelijke datum.'); }
  catch { announce('Bijwerken mislukt. Eerder geladen voordelen blijven bewaard; probeer later opnieuw.'); }
  finally { byId('refresh').disabled = !data.feedConfigured; byId('refresh').textContent = 'Bijwerken'; }
});
try { await load(); }
catch { byId('status').textContent = 'Gegevens laden is niet gelukt. Sluit de popup en probeer opnieuw.'; }
