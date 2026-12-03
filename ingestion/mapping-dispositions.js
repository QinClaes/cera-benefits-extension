// Reviewed non-mappings are deliberate outcomes, not discarded inventory. These
// decisions classify the review queue only; they never create runtime host rules.
// Pin ID + SKU (or exact URL basename) so a new seasonal offer is reviewed afresh.
const decisions = [
  ['016fb64f04a7d701c4b86a613d1c9c69', '2026_09_SweetNuttyMoments', 'multiple_producers', 'Walnut assortment with multiple producers; On Time is the carrier, not a merchant identity.'],
  ['234aabfa42419a90fca9936c96643597', '2026_03_Lekkers_uit_je_buurt-waardebonnen', 'participant_network', 'Cera voucher network with many local producers; a map or Cera ticket portal cannot stand in for the participating sellers.'],
  ['2cb25a6be4bec2e8a1fe4afaffe0c986', '2026_09_Nieuwjaarsconcert', 'cera_event', 'Cera-owned concert; Aula Magna is a venue and the ticket destination is first-party.'],
  ['3557dcc04b6156f28d191919908e8c58', '2026_05_COT_JazzBrak_ZwangereGuy', 'cera_event', 'Exclusive Cera on Tour event; artist or VIERNULVIER venue pages do not establish redemption of this event.'],
  ['3de9f204b971f260472bdbd56141f9ae', '2026_09_CeraChristmasTourAntwerpen', 'cera_event', 'Cera city tour with several stops; ZOO Antwerpen and Cafe Local are start points, not reviewed sellers.'],
  ['514b247e44a88f21b93802d906f15d7a', '2026_09_Wijn_WitBubbels', 'supplier_unknown', 'Wine selection lacks a retained supplier/order destination; the delivery carrier is insufficient.'],
  ['56fe2df7b6a8e7d97c4d9ca1018a1460', '2026_09_FrankSinatra', 'producer_unknown', 'Tribute by Gene Bervoets; Concertgebouw is only the retained venue and Ticketmatic is a shared platform, not evidence for Sinatra estate domains.'],
  ['646c51fc7f98c46539aa627f4f3dee38', 'Continuo_Dopper', 'gift_identity_unconfirmed', 'Welcome gift has no retained description/terms confirming a present-day Dopper offer; an operational SKU is not enough.'],
  ['a65fd7ff4dc5ed25063fba33c83c4312', '2026_09_Wijn_Box', 'supplier_unknown', 'Mixed wine/port boxes have no reviewed supplier or order destination; do not map to arbitrary wineries.'],
  ['b0e70c138e7a3c25c227af499ba43295', '2026_05_Vinylplatenspeler', 'order_destination_missing', 'Delivery text mentions a partner order button, but the retained evidence lacks its destination and provider identity.'],
  ['b9fd5b8cb48cacf6cb9412b0301ca213', '2026_11_Kalenders', 'supplier_unknown', 'Generic calendars with delivery by On Time; publisher/manufacturer/order partner is not identified.'],
  ['ca8d7a4fefb8868c34bcb190f8c61d8e', '2026_11_KerstTakeAway', 'pickup_only', 'Several pickup locations are named; pickup alone does not prove who makes/sells the Christmas meal boxes.'],
  ['ce9383d0df52dcf8ecf5928010d76c26', '2026_10_FCDeKampioenen', 'supplier_unknown', 'Comic series title does not identify the seller of this eight-album package; carrier is not the publisher or merchant.'],
  ['e71c9ef49986e1c7e890e30be0369f9b', '2026_09_Wijn_Rood', 'supplier_unknown', 'Multi-country red wine selection lacks a retained supplier/order partner; no winery inferred.'],
  ['f94faf534543cf22034e4490e14dff2a', '2026_09_CeraBier', 'cera_product', 'Cera-branded beer ordered through Cera; carrier and an assumed brewery are not reviewed merchant identities.'],
  ['02d7b5a2955cd224a4839614a6679b97', 'bites-and-heights-2026_863CC906FCF1481A8E077D702EC62E03', 'provider_unidentified', 'Historical magazine reference lacks readable provider/order evidence; name alone does not identify an operator.'],
  ['0dc70099c30b981803af2d2de99c045e', 'jachtfestijn', 'provider_unidentified', 'Sitemap-only generic dining event; restaurant or organiser cannot be determined from this title.'],
  ['24708a66d9aa0191d4e2691bc392f3ca', 'flanders-technology-innovation', 'event_binding_unconfirmed', 'Public VLAIO evidence distinguishes the FTI festival from the FTI company; image-only Cera reference does not yet establish the exact event/product.'],
  ['25fcf1f496cd6a409b6a60dcdf7972d5', 'foot-locker-2026-05_0bf46f51710c47e5a9827ea685f6a32a', 'historical_terms_unread', 'Separate May Foot Locker reference; do not copy the autumn voucher restrictions or merge the two promotions without its terms.'],
  ['55e8cde40613295e15c72626fce2d541', 'cera-on-tour-jazz-brak-en-zwangere-guy-2026_3498D892740F432BB4BE2B1698ABA387', 'cera_event', 'Historical Cera on Tour reference stays separate from the SKU-backed event; no artist, venue or ticket-platform catch-all.'],
  ['60118b63305624514e040fe39fd5df28', 'cera-on-tour-valkyrie-2026_17e252ff4b454bc0a0f617b6ad9ca091', 'cera_event', 'Cera on Tour reference; artist identity is not a reviewed seller for the exclusive Cera event.'],
  ['688b3c2c3ddd6ac1312b0bd7640a6945', 'gezelschapsspellen-mastermind-en-codenames-2026_4E8DC528C60E4C1E9E9C7BA26F341494', 'multiple_producers', 'Two different game titles; publisher/retailer of the Cera bundle is not established.'],
  ['6c953cec2cc64c518fe9b05e925b3a9b', 'tombola-2026-05_36c0d274259e4979a346e7890e4f506b', 'competition_not_discount', 'Cera tombola is not a general merchant discount, even when its prize names a retailer.'],
  ['7c8afaf98c87b02960a6f99fe1305e09', 'average-rob-2026-05_77979730c7814fdcb88c2ac6a4e4a3bf', 'order_destination_missing', 'Historical knitwear reference needs its actual merchandise shop/brand destination; an artist/social account is insufficient.'],
  ['7f6b86cb1c3178779c664ab287d427fe', 'cera-presents-music-friends', 'cera_event', 'Cera presents event reference with unread conditions; no generic artist, venue or ticketing rule.'],
  ['877664217668e5069de36ce722266a0b', 'veldrijden-namen', 'event_binding_unconfirmed', 'Cyclocross reference needs exact edition and organiser evidence; broad Flanders Classics/UCI or venue domains would overmatch.'],
  ['8b3c260d92dd539a21bec1de48fcc907', 'exclusieve-kunstdag', 'provider_unidentified', 'Sitemap-only art day without a retained museum/organiser identity; generic title is insufficient.'],
  ['8dd64b740ba05102f71bd0c9a41990e6', 'j-bally-rum', 'brand_without_dedicated_site', 'La Martiniquaise confirms J. Bally rum, but its multi-brand corporate/distributor sites are too broad for a dedicated merchant rule.'],
  ['9431c887c526a6fa72453e7459bc8111', 'vinylplatenspeler-2026-05_c6154e6ef48b44d296c961ef8ff29335', 'order_destination_missing', 'Historical turntable reference has no retained seller link; do not merge by name with Beleef vinyl.'],
  ['9932b60885e33458c11203c1c81eae7d', 'cera-comedy-nights-2026_450e67160ba444659d62b7caf9f5f342', 'cera_event', 'Cera comedy event series; performers, venues and shared ticketing are not merchant identities for this reference.'],
  ['a7d3829b797e10f6c3113691486e3234', 'tombola-maasmechelen-village', 'competition_not_discount', 'Prize draw naming Maasmechelen Village must not become an ordinary shopping benefit or merge with its separate voucher.'],
  ['bdc7d5c3b2f6892754010cf85eab8484', 'notenkrakken-familiedagen', 'cera_event', 'Cera family-day reference; a hosted Cera event does not establish a general ZOO/venue discount.'],
  ['ca65e6e24cd6e998a9fe6516bd7a5977', 'wijn-2026-05_83a6448eef7f46a6b53ecc6ec00887a0', 'supplier_unknown', 'Historical generic wine reference lacks provider and conditions; not reconciled with autumn wine selections.'],
  ['f3b56b8d8f9ddd4ac545db87f842d28f', 'cera-on-tour-goldband-2026_de9870cde070403d8c23c2161c55a403', 'cera_event', 'Exclusive Cera concert reference; generic band/Lotto Arena/Ticketmaster matching is not appropriate.'],
];

export function mappingDisposition(offer, evidence) {
  const key = evidence.sku || new URL(offer.detailUrl).pathname.split('/').at(-1);
  const kind = evidence.sku ? 'sku' : 'url';
  const decision = decisions.find(([id, binding]) => offer.id === `cera:${kind}:${id}` && binding === key);
  return decision ? { category: decision[2], explanation: decision[3], reviewedOn: '2026-12-04' } : null;
}
