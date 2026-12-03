import { orderingState } from './offers.js';

const collator = new Intl.Collator('nl-BE', { sensitivity: 'base', numeric: true });
export const ORDERING_LABELS = Object.freeze({ orderable: 'Bestelbaar bevestigd', unconfirmed: 'Niet bevestigd', upcoming: 'Binnenkort', sold_out: 'Uitverkocht bevestigd', ordering_closed: 'Bestelperiode voorbij' });
export const searchText = (value) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('nl-BE').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function browseOffers(offers, { query = '', category = '', channel = '', status = '', type = '', savedOnly = false, savedIds = [], sort = 'relevance', now = new Date().toISOString() } = {}) {
  const words = searchText(query).split(' ').filter(Boolean);
  const saved = new Set(savedIds);
  const counts = Object.fromEntries(Object.keys(ORDERING_LABELS).map((key) => [key, 0]));
  const result = [];
  for (const offer of offers) {
    const state = orderingState(offer, now);
    counts[state]++;
    if ((category && !offer.categories.includes(category)) || (channel && !offer.redemption.channels.includes(channel)) || (status && status !== state) || (type && type !== offer.type) || (savedOnly && !saved.has(offer.id))) continue;
    const title = searchText(`${offer.title} ${offer.merchant} ${offer.aliases.join(' ')}`);
    const searchable = searchText([title, offer.summary, offer.benefit, ...offer.categories, ...offer.eligibility, ...offer.redemption.restrictions, ...(offer.practical ?? []).map((entry) => entry.text)].join(' '));
    if (!words.every((word) => searchable.includes(word))) continue;
    result.push({ offer, state, score: words.reduce((sum, word) => sum + (title.includes(word) ? 5 : 1), 0), saved: saved.has(offer.id) });
  }
  result.sort((a, b) => {
    if (sort === 'deadline') {
      const deadline = (a.offer.ordering.endDate ?? '9999').localeCompare(b.offer.ordering.endDate ?? '9999');
      if (deadline) return deadline;
    } else if (sort === 'relevance' && a.score !== b.score) return b.score - a.score;
    return collator.compare(a.offer.title, b.offer.title) || a.offer.id.localeCompare(b.offer.id);
  });
  return { results: result, total: offers.length, counts, missingSavedIds: savedIds.filter((id) => !offers.some((o) => o.id === id)) };
}
