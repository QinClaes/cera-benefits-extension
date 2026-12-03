import { matchOffers } from './matcher.js';
import { mayAlert, orderingState, redemptionLabel } from './offers.js';

const STATUS_LABELS = {
  orderable: 'Recent bestelbaar bevestigd · controleer de voorwaarden bij Cera',
  unconfirmed: 'Beschikbaarheid niet bevestigd · controleer bij Cera',
  ordering_closed: 'Bestelperiode afgelopen',
  upcoming: 'Bestelperiode nog niet begonnen',
  sold_out: 'Volgens de laatst gecontroleerde bron uitverkocht',
};

export function siteState(offers, url, now = new Date().toISOString()) {
  const matches = matchOffers(offers, url);
  const alerts = matches.filter((offer) => mayAlert(offer, now));
  return {
    matches, alerts,
    badge: matches.length ? String(Math.min(matches.length, 99)) : '',
    color: alerts.length ? '#21613b' : '#806000',
    title: !matches.length ? 'Cera-voordelen' : alerts.length
      ? `${matches.length} Cera-verwijzingen · ${alerts.length} recent bestelbaar bevestigd`
      : `${matches.length} Cera-verwijzingen · beschikbaarheid niet bevestigd`,
    // Recognition is not availability verification. Uncertain/store-only offers
    // still deserve a neutral reminder, with their restrictions made explicit.
    toast: matches.filter((offer) => offer.detailUrl).map((offer) => ({
      id: offer.id, title: offer.title, url: offer.detailUrl, benefit: offer.benefit,
      redemption: redemptionLabel(offer), status: STATUS_LABELS[orderingState(offer, now)],
    })),
  };
}

export function dismissalKey(tabId) { return `ceraDismissed:${tabId}`; }
export function displayedKey(tabId) { return `ceraDisplayed:${tabId}`; }
export function toastSignature(offers) { return JSON.stringify(offers.map(({ id, title, url, benefit, redemption, status }) => [id, title, url, benefit, redemption, status]).sort(([a], [b]) => a.localeCompare(b))); }
