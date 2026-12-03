export const NOW = '2026-12-03T17:00:00Z';

export function offerFixture(overrides = {}) {
  return {
    id: 'fixture:foot-locker-autumn-2026',
    title: 'Foot Locker', merchant: 'Foot Locker', language: 'nl', type: 'voucher',
    summary: 'Research fixture, not a live availability claim.',
    benefit: '25% korting via een Cera-voucher',
    categories: ['Winkelen'], aliases: [],
    detailUrl: 'https://voordelen.cera.coop/foot-locker-1',
    ordering: { startDate: '2026-10-05', endDate: '2026-12-31', timeZone: 'Europe/Brussels' },
    redemption: {
      channels: ['in_store'], countries: ['BE'],
      steps: ['Bestel eerst de voucher bij Cera.'],
      restrictions: ['Alleen in Belgische winkels, niet online.'], expiresOn: null,
    },
    eligibility: ['Voor Cera-vennoten; bekijk de voorwaarden.'],
    availability: { ordering: 'open', stock: 'unknown', verification: 'verified', checkedAt: NOW, reason: 'Synthetic test observation of the research example.' },
    sources: [{ type: 'webshop', url: 'https://voordelen.cera.coop/foot-locker-1', checkedAt: NOW, excerpt: 'Fixture only.' }],
    ...overrides,
  };
}

export function feedFixture(offers = [offerFixture()]) {
  return {
    schemaVersion: 1, snapshotId: 'fixture-2026-12-03', generatedAt: NOW,
    health: { status: 'degraded', sourceCheckedAt: NOW, coverageGaps: ['Test fixture only; not a production feed.'] },
    offers,
  };
}
