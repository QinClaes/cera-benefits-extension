// Reviewed public identities, not redemption destinations or availability claims.
// Every binding names an exact Cera promotion. Never match names, slugs, arbitrary
// outbound links, national variants or all tenants of a shared platform at runtime.
export const MAPPING_VERSION = 2;
const REGISTRY = 'merchant_identity';
const SHOP = 'https://voordelen.cera.coop/';
const LEGACY = 'https://www.cera.coop/nl/particulieren/genieten-van-voordelen/voordelen-zoeken/';
// Before provenance metadata existed, exactly these generated identity rules
// shipped without a tag. Migrate only their full fingerprint, not direct links.
const LEGACY_FOOT_LOCKER_REASON = 'Handmatig beoordeelde Belgische Foot Locker-identiteit (3 december 2026), gekoppeld aan de expliciete winkelvoorwaarde van deze Cera-promotie. Geen online verzilvering of bevestigde beschikbaarheid; alleen deze exacte Belgische host.';
const isLegacyIdentityRule = (rule) => !rule.registry && ['footlocker.be', 'www.footlocker.be'].includes(rule.hostname)
  && rule.evidenceUrl === SHOP + 'foot-locker-1' && rule.reason === LEGACY_FOOT_LOCKER_REASON
  && rule.includeSubdomains === false && rule.relationship === 'merchant';
// Public SKU-derived stable IDs, pinned at review time. Cached runtime records
// contain the ID, not the SKU; title + URL alone must not bind another promotion.
const PRODUCT_IDS = {
  Continuo_BergHOFF: 'e1d48c63124eb5b53ab2c2952e3c9595',
  Continuo_DOMO: '110e32e46ac685c8566913277fe3c3ab',
  Continuo_Combekk: '2f69c381dea6c5bca40d66220226db16',
  Continuo_PrincessTraveller: '9f03c7ac3c6592d3a59d2b1b3c8106a8',
  '2026_09_BREND': '9adf274da7aa7c8e793f7f473a00715b',
  '2026_09_Aerts': '1c77173202c6f55e8ccc4bd92d5e5e1a',
  '2026_09_SterkstokersZeroo': '05fc6fc8d264fe913fab82c51a1d6d02',
  '2026_09_SterkstokersBoeremelk': '71e1e9c3753793badc6e4f4e2d664c0f',
  '2026_11_RayJules': '24cb8eb7c08a49daa87d504a9c7a5ab6',
  '2026_10_WaltsonChips': '4a46b5fb7211c5017582d1e2a0a9af41',
  '2026_10_Crumbel': '7b7ced217c17713620d2b2724fa6cc95',
  '2026_10_TheBetterCookie': 'c156ef96e6d680639e72e45cfe093bbf',
  '2026_10_TheBetterCookieSpeculoos': 'fe861f9c35263151d758bc3e9afad9d3',
  '2026_09_NathalieBaeten': 'cb21cd8b1bc9456b3cced9351e6101a5',
  '2026_09_GoFluo': 'f65ac37f04e025fc455da745f75cd208',
  '2026_09_DeelEenKoe': 'cc35e10d2047fe62a7621899294942f3',
  '2026_10_Riedel': 'e26ae14b3c092d9110f995891edd25ab',
  '2026_09_Aveve_walnootenolie': '3f46b765a63326d8330a9d0fc2345b65',
  '2026_09_AveveBroodmix': '426bdac1f46ed2a1c7f25fdaa4e01092',
  '2026_09_AveveKerstbomen': 'ddac6c1b48370e252c87f72cd595d818',
  '2026_09_AvaKerstartikelen': 'aca457de7d24469736b0e394e412f4b3',
  '2026_09_PrikTikTietje': 'ae44c433a5bd399a2ce42fb78cdebe2d',
  '2026_09_PrikTikSirJames': 'b2e01ceabc28f693555bb2d077426c36',
  '2026_09_OmniaTravel': '175b681465cc5b65ae855ef063a7d702',
  Continuo_KBC_Woonkrediet: '3eefc92b9859489aa1980e1a170d3b33',
  Continuo_KBC_WebinarsEnPodcasts: 'b0ed68b2304e036a0d558a6ac8efe9df',
  '2026_09_KBC_ongevallenverzekering': 'b801510501542a251e649451967c743b',
  Continuo_KBC_Plusrekening: 'bf09fa93760352dcc7ba8c8ef1ae7d40',
  '2026_09_bol': 'ae7def321b98e8499957ecfc5d2ab784',
  '2026_09_Disneyland': '1308c2865926d979846b5ac80efd341f',
  '2026_12_DisneyOnIce': '0c74fc724b627c9330c1a485b2587e9f',
  '2026_06_Cavalluna': 'a24e8b9a954048cb7d45d8c5188eba83',
  '2026_09_PlantentuinMeise': '61993cb5a3405e7900ce8e797b19b046',
  Continuo_ConcertgebouwBrugge: '876d4b3e91b0f084a72bfccb802d0a77',
  '2026_06_MuZEE_StatuettesKleinsculptuurInHuis': 'b3a6bcbfaddbd66847dac8e931b6524b',
  '2026_09_JumpingMechelen': '4ecdd98a78c2a6fc8f1582e7d297e550',
  '2026_05_Supercube': '8920c6efabc0e17cf29234725a6254c7',
  '2026_05_UrbanTrails': '1948752f04f2c2aaa6ff17e26d10b5a1',
  '2026_10_FootLocker': '0116a1bd4d105b3f53d5e9184d4257ec',
  '2026_09_ColruytBioPlanet': '388689a2a1a636744d6e60ff3aec914f',
  '2026_09_Gin': '4378a630e55ab321c10f4e719a01e5c4',
  Continuo_Bresor: '552972ea7a7f8c4b85c8eb581d7f1a0f',
  '2026_09_NunaBuggy': '69d48ce917d57e1ef57eafaacde8193f',
  '2026_09_CasaConservas': 'a9bb6a182240a9a9783e5828b6e1303f',
  '2026_09_Strandhotel': 'aa55a909631571720bf3fd35c685a584',
  '2026_09_Oesterput': 'dd1825b4189b9e5a3fe96be689634bfd',
  '2026_09_RomaSchilfertruffels': 'ed83b39889bcd3fcaa8fd958b8e1f891',
  '2026_09_CandlelightConcert': 'fd8c23e50b7dd67ff8a4bcc7d7fbcc89',
  '2026_10_MooseBarXXL': '35272df9dee867c38ac3ad4f050e7c47',
  '2026_09_AndreRieu': '74182b15f2b9b52054622297de452f63',
  '2026_09_BejartBalletLausanne': '9769b75df5f86f05d24f23310beea1e3',
  '2026_09_NerdlandVoorKleineNerds': '746bedf2e5bded0db4af10eb85f23610',
  '2027_01_HettyHelsmoortel': '26129631a5d9ccac6d1eeee8424257c2',
  '2026_09_Kruidenbox': '77edb6077c97d6b7d752e327dd051794',
  '2026_03_MusicalLichtgevoelig': '081342bde70756ad5938bfe25dd11179',
  '2027_01_ClubClassics': '199c82d52b8226efde508471cee5777c',
  '2026_10_Cupido': '7a160fb10d1f5cc21e2539cdd7a8640c',
  '2026_09_Sprookjeswandeling': 'ada8e9ebec764c467ddc1f7260c2da00',
  '2027_01_CleymansEnVanGeel': 'e7da0e383cee46a784d3a2e3b583190d',
  '2026_09_Nonkels_Ezine': '4ab44176610f24ae120264e22a8d6758',
  '2026_09_ExpoVerwevenLandschappen': '6a0a5c6a017f17d51e6817a43dd033a7',
  '2026_10_WittePaard': 'ae7bcdce5438aec050e399be349fc4d7',
  '2026_12_MIAs': '386bc038668029741c13af2c5cfd61fc',
  '2026_09_FeestVanSinterklaas': '593d80acc4d2e59a013c0a91288562c4',
  '2026_11_BotaniqueMagique': '8589bc56e245eb8b9e12d7740bd8e09f',
  '2026_12_BalSpecial': 'baa0949359a730e301aca9a13bda2b9b',
};
const product = (sku, path, title, requiredRestriction = null) => {
  if (!PRODUCT_IDS[sku]) throw new Error('Missing reviewed product ID');
  return { sku, id: `cera:sku:${PRODUCT_IDS[sku]}`, url: SHOP + path, title, requiredRestriction };
};
const ENJOY = 'https://magazines.cera.coop/Enjoy/NL/2026/5/Cera_ENJOY_2026_NL_56053567.html';
const SELECT = 'https://magazines.cera.coop/CeraSelect/NL/2026/9/CeraSelect_2026_2_NL_CJBY54V8R.html';
const REFERENCE_IDS = {
  'domo-ll_125058b9bec74b2e98766ff499ed8264': 'ac6f9714950d194b5a57cfde8579bad3',
  'prik-tik-lindemans-2026-05_e6b698ffcaf34c42aaf73cc50990be04': '5058f1a7c4b5113a7847cec16e46868e',
  'kbc-jongerenrekening_49e265063ea5437380b3bed7529cd5ae': 'f4dddd3867bd10cd8fd6ceb44ca04620',
  'kbc-woonkrediet-ll_341745db87cc4c6b8642777499a59e76': 'fea7115a9fc09c0514441febb662b609',
  'kbc-reisverzekering-2026-05_f810eac1911b4addbb584c422a73f5d9': '5d5b3e714f3d08bc02fa7adf13a8f19d',
  'bol-202605_b0b96be1a91d49d6b18cca97606f4f0c': '4d650dfa21160b6054a4124a16922c21',
  'supercube-2026_b3e4345bf28f4f7eb79f6a013d2e23f8': '558189e2201994bd02c64036db6b8cab',
  'urban-trails-2026_b4454b99fd91498db2258054c2759ebf': 'cacdc1eeb40bf427c95e77bbf6607d84',
  torfs: '1648c552c38378c1e8373a6e003fdbce',
  'zeb-pointcarre-fashionstore': '302cc4825a6dcdda3e1ce80a4efabc8b',
  'maasmechelen-village': '476ae70cbccc6eb6fc93fb31b92900e0',
  'le-pain-quotidien-brunch-voor-2': '4c38438dbec3713727de5773bf9310bf',
  'foodbag-2026_9d1f32af437c435e8e3c8d8ad02bb302': '0004fa022f2411b24d6fd058ff308739',
  'bavet-2026_d09e252c1da84e93b45eb17148566b65': '1017b0ee419e6651d2473b1945f5bb5f',
  'kinepolis-2026-05_55b103cd19e5463d8bb6767fc866d02c': 'b511fdb37eb4e8738972b9fb7fdc2c1c',
  'snowworld-202605_FEB534DFF7B84451BA1B2E37DA2362F7': 'd1f14bdcd99afabe81c40eb7b8acfd3f',
  'blue-bike-2026_313DAE845C2F4CFE885D63844D2D3219': 'f834ea508bc303394437b204ec95c0cf',
  'ritchie-2026-05_4af6af6c0bee4324921050407e4c4fa3': '0a6c9f6622f8c0ee6bd29ea880e34a6a',
  'oatly-2026_D220C2D970B74B2194250BE4EEC70A3F': '26b056d955509371e79b57baa07496f4',
  'Wondr_7253D8C1BA6E437CBDF7FB78B3E3442F': 'd0644bd60b26a9e5bcb46f730bed0da1',
  'the-park-2026-05_4f30103b1cfb432c8dd05b474103ed85': '9d307b07e91bbac7630e2f191f970e72',
  'chant-d-eole': '74f13573244c74a7775f6c5cc9dc266b',
  'tonys-chocolonely-aftelkalender': '6f4091703f83b72f4f92e123681c76a6',
  'tony-s-chocolonely-aftelkalender': '9d9190f36a14a2e39a056e035994fe5d',
  'kriket-2026-05_96227c5c41f547f08047a6ddf05abf3a': '66c5325aaf865dc226df4da70c46c2e0',
  'pureto-2026-05_65e59c6e8c8e4e8c8d07e7dfb8de9fb9': '6288763c1ca8d5644b7dd6328f9f06b1',
  'tout-bien-2026-05_06c32e0822564f539b8fcbbd9051f4ed': '6531bf9e2c13074ad66e3b5ce1e83c8a',
  'reggae-geel-2026_26c39572f97349b9bee52828ace607c6': '297a4db5bfa9b98c40ad7bae7a79fb8f',
  'Rock-Werchter-Donderdag-2-juli-2026_73DA9FF6CEFE408CB54005C48FAE1F1E': '7bb14a7741e8123bbaf022ee6a8a1961',
  'Rock-Werchter-Vrijdag-3-juli-2026_BC79C579C07647AE9361299F8B421F6E': '9fe2846cbbb5c5a43f132d0f6a230b2f',
  'paradise-city-2026-05_6e65335bbb904b0390f5507ae143423c': '787e7e5687943369a71fe6d42b808e10',
  'wecandance-2026_082e06ade17f4e5caf1bcb27bbcafba2': '5b7adba54d88abc3e793115d8942ed36',
  'voodoo-village-2026-05_86061471cf0e4ff7b941c93de7375efa': 'c07fb5b5e77d5ae383284d0a8e1d57af',
  'werchter-boutique-2026_e5bf32c096d4426cabde5e8f9e1802f0': 'd4595b83a05fb013e85f1a5d24960084',
  'doel-festival-2026_503DA87DD47749A0B470C126F98967F6': 'b49fff520ab6335dc3741d27570d99e2',
  'ronquieres-2026_81e47c33013247a197c856c87e59b478': 'd07d64f2b44683828af84a14fd3254f9',
  'kamping-kitsch-2026_c6566020b17844bdb6a022888ef354ed': '1a32bea155d6582676adc7f47eb0b47e',
  'woodwick-en-yankee-candle': '2622205c518543c7019aaadd59451881',
  'pairi-daiza-09-2026': '398b166a8f6ded283ef45e132d233b04',
  'stanley-drinkflessen-2026-05_7c9cecc39cf241a5bee4c083dd0d6681': '56385d7b1e3b9cd4a353b4fd16ec62e6',
  'jasper-steverlinck-a-new-era': '6c7b0faba65bdf6aaef883644519f5f8',
  'ezine-actie-Qallo-202605_0307CC2640D14397AD75773C8A7303DD': '8360a615e3245555db1a3543be6286e4',
  'glen-moray-whisky': 'c5a1242e676b836d3e273ca09e52cab1',
  'airbnb-2026-05_7b368c485b724d03a9132243a2def2e3': 'e0f1387d08ab223158227c15d0159edc',
  'dour-2026-05_8898f5d5550548e89923507cee5f8a7e': 'e829b275e7cabf8f1c8351466bc19a6f',
  'ostend-beach-festival-2026_67099A57E0FE482380A2CEB44F4CB26C': 'dc85c1778f518a8b996a7ecd9165c46b',
  'scopa-2026_D2B272FD7D0F4080A45558C5859E4438': '890b80ec41f29c372a3b75d7f33a5b7e',
  'the-wine-spirits-affair': '4f56a26574229cd56e8312c8af74f54b',
  'musical-dear-evan-hansen_D06DFC75F0F446E7826D4A03EE26362E': '7a164619476f84674fc1066c335403a5',
  'maurice-nora': 'e7437f646a96ba48c4c20ace363797d9',
  'cafe-recup-2026-05_b1b50b117c6a47a3aaaebce472c5bc0e': '872b55afc428197b45e99dce0a2a93ef',
  'countryside-en-holiday-expo': 'c82c971cd0efc45c087b64752c572805',
};
const REFERENCE_PAGES = {
  'domo-ll_125058b9bec74b2e98766ff499ed8264': 34,
  'prik-tik-lindemans-2026-05_e6b698ffcaf34c42aaf73cc50990be04': 28,
  'kbc-jongerenrekening_49e265063ea5437380b3bed7529cd5ae': 45,
  'kbc-woonkrediet-ll_341745db87cc4c6b8642777499a59e76': 45,
  'kbc-reisverzekering-2026-05_f810eac1911b4addbb584c422a73f5d9': 45,
  'bol-202605_b0b96be1a91d49d6b18cca97606f4f0c': 36,
  'supercube-2026_b3e4345bf28f4f7eb79f6a013d2e23f8': 40,
  'urban-trails-2026_b4454b99fd91498db2258054c2759ebf': 37,
  torfs: 52, 'zeb-pointcarre-fashionstore': 52, 'maasmechelen-village': 52,
  'foodbag-2026_9d1f32af437c435e8e3c8d8ad02bb302': 26,
  'bavet-2026_d09e252c1da84e93b45eb17148566b65': 23,
  'kinepolis-2026-05_55b103cd19e5463d8bb6767fc866d02c': 38,
  'snowworld-202605_FEB534DFF7B84451BA1B2E37DA2362F7': 38,
  'blue-bike-2026_313DAE845C2F4CFE885D63844D2D3219': 21,
};
const reference = (path, legacy = false, page = REFERENCE_PAGES[path] ?? null) => {
  if (!REFERENCE_IDS[path]) throw new Error('Missing reviewed reference ID');
  return {
    id: `cera:url:${REFERENCE_IDS[path]}`, url: (legacy ? LEGACY : SHOP) + path,
    source: page ? { type: 'magazine', url: legacy ? ENJOY : SELECT, page }
      : { type: 'sitemap', url: SHOP + 'media/sitemap/sitemap_nl.xml', page: null },
  };
};
const identity = (name, hosts, evidenceUrl, excerpt, products = [], references = [], relationship = 'merchant') => ({
  name, hosts, evidence: { url: evidenceUrl, excerpt, reviewedOn: '2026-12-04' }, products, references, relationship,
});

export const MERCHANT_IDENTITIES = [
  identity('BergHOFF Belgium', ['berghoff-belgium.be', 'www.berghoff-belgium.be'], 'https://berghoff-belgium.be/pages/algemene-voorwaarden', 'BergHOFF Belgium identifies www.berghoff-belgium.be as its webshop.', [product('Continuo_BergHOFF', 'berghoff', 'BergHOFF')]),
  identity('DOMO', ['domo-elektro.be', 'www.domo-elektro.be'], 'https://domo-elektro.be/en/disclaimer', 'DOMO terms identify www.domo-elektro.be as the webshop.', [product('Continuo_DOMO', 'domo', 'DOMO')], [reference('domo-ll_125058b9bec74b2e98766ff499ed8264', true)]),
  identity('Combekk', ['combekk.com', 'combekk.nl'], 'https://combekk.com/', 'COMBEKK cookware site explicitly links its Dutch site combekk.nl.', [product('Continuo_Combekk', 'combekk', 'Combekk')]),
  identity('Princess Traveller', ['princesstraveller.com'], 'https://princesstraveller.com/product/pt-01-evo', 'Princess Traveller describes its PT-01 luggage collection.', [product('Continuo_PrincessTraveller', 'princess-traveller', 'Princess Traveller')]),
  identity('BREND', ['brendshop.nl', 'www.brendshop.nl'], 'https://brendshop.nl/', 'BREND Shop identifies its kitchen/home products and business address in Haelen.', [product('2026_09_BREND', 'brend-2026-09', 'BREND')]),
  identity('Aerts Speculaas', ['aertsspeculaas.be'], 'https://aertsspeculaas.be/', 'Aerts identifies its family recipe since 1927 and Lokeren address.', [product('2026_09_Aerts', 'aerts-speculaas', 'Aerts Speculaas')]),
  identity('Sterkstokers', ['sterkstokers.be', 'www.sterkstokers.be'], 'https://sterkstokers.be/terms-of-s-ervice', 'Terms identify Sterkstokers BV and www.sterkstokers.be.', [product('2026_09_SterkstokersZeroo', 'sterkstokers-zeroo', 'Sterkstokers ZEROO'), product('2026_09_SterkstokersBoeremelk', 'sterkstokers-boeremelk', 'Sterkstokers: Boeremelk likeurdoos')]),
  identity('Ray & Jules', ['ray-jules.com', 'www.ray-jules.com'], 'https://ray-jules.com/en/nature-point', 'Ray & Jules identifies its Belgian solar-roasted coffee business.', [product('2026_11_RayJules', 'ray-jules-kerstpakket', 'Ray & Jules kerstpakket')]),
  identity('Waltson Chips', ['waltson.be'], 'https://waltson.be/smaken', 'Waltson describes its artisan chips and Staden contact address.', [product('2026_10_WaltsonChips', 'waltson-chips', 'Waltson Chips')]),
  identity('Crumbel', ['crumbel.be'], 'https://crumbel.be/nl/b2c/crumbel', 'Crumbel identifies its Belgian family biscuit business; not Crumbl Cookies.', [product('2026_10_Crumbel', 'crumbel-geschenkdoos', 'Crumbel Cadeaudoos')]),
  identity('The Better Cookie / KarmaKarma', ['karmakarma.be', 'www.karmakarma.be'], 'https://karmakarma.be/en/collections/healthy-cookies', 'KarmaKarma explicitly identifies The Better Cookie, organic cookies with Nutri-Score A.', [product('2026_10_TheBetterCookie', 'the-better-cookie', 'The Better Cookie'), product('2026_10_TheBetterCookieSpeculoos', 'the-better-cookie-speculoos', 'The Better Cookie Speculoos Dream')]),
  identity('Le Parfum de Nathalie', ['leparfumdenathalie.be'], 'https://leparfumdenathalie.be/over-nathalie', 'Nathalie Baeten-Coucke is identified as the founder of Le Parfum de Nathalie.', [product('2026_09_NathalieBaeten', 'nathalie-baeten', 'Le Parfum de Nathalie: geuren en verzorging')]),
  identity('GOFLUO', ['gofluo.com'], 'https://gofluo.com/', 'GOFLUO identifies its reflective apparel, Belgian address and contact@gofluo.com.', [product('2026_09_GoFluo', 'gofluo', 'GOFLUO')]),
  identity('Couvert / Deel een koe', ['couvert.be', 'www.couvert.be', 'deeleenkoe.be'], 'https://couvert.be/nl/ons-verhaal', 'Couvert explicitly says Deel een Koe became part of Couvert; deeleenkoe.be identifies the same business.', [product('2026_09_DeelEenKoe', 'deel-een-koe', 'Deel een koe')]),
  identity('RIEDEL glassware', ['riedel.com', 'www.riedel.com'], 'https://riedel.com/en-us/all-about-riedel', 'RIEDEL identifies its crystal/glassware business; not riedel.net communications.', [product('2026_10_Riedel', 'riedel-set-van-8-wijnglazen', 'RIEDEL: set van 8 wijnglazen')]),
  identity('Aveve', ['www.aveve.be'], 'https://www.aveve.be/nl', 'Aveve public shop, stores and bread mixes.', [product('2026_09_Aveve_walnootenolie', 'aveve-walnootolie', 'Cera-walnootolie bij Aveve'), product('2026_09_AveveBroodmix', 'aveve-broodmixen', 'Aveve: All-in broodmixen'), product('2026_09_AveveKerstbomen', 'aveve-kerstbomen', 'Aveve Kerstbomen')]),
  identity('AVA', ['ava.be', 'www.ava.be'], 'https://ava.be/nl/tafeldecoratie', 'Belgian AVA shop links www.ava.be; not AVA pressure washers.', [product('2026_09_AvaKerstartikelen', 'ava-kerstartikelen', 'AVA kunstkerstbomen')]),
  identity('Prik&Tik', ['prikentik.be', 'www.prikentik.be'], 'https://prikentik.be/algemene-info/algemene-voorwaarden', 'Prik & Tik CV identifies its Belgian drinks retail business.', [product('2026_09_PrikTikTietje', 'prik-tik-tietje', 'Prik&Tik Tietje'), product('2026_09_PrikTikSirJames', 'prik-tik-sir-james-mocktails', 'Prik&Tik: Sir James 101')], [reference('prik-tik-lindemans-2026-05_e6b698ffcaf34c42aaf73cc50990be04', true)]),
  identity('Omnia Travel', ['omniatravel.be', 'www.omniatravel.be'], 'https://omniatravel.be/nl/privacy-policy', 'Omnia Travel identifies its Leuven business and www.omniatravel.be.', [product('2026_09_OmniaTravel', 'omnia-travel-2026-09', 'Omnia Travel')]),
  identity('KBC', ['www.kbc.be'], 'https://www.kbc.be/particulieren/nl.html', 'KBC Bank and Insurance public Belgian consumer site; no private banking subdomains.', [product('Continuo_KBC_Woonkrediet', 'kbc-woonkrediet', 'KBC Woningkrediet'), product('Continuo_KBC_WebinarsEnPodcasts', 'kbc-webinars-en-podcasts', 'KBC-webinars en podcasts'), product('2026_09_KBC_ongevallenverzekering', 'kbc-polis-voor-uw-ongevallen', 'KBC-polis voor uw ongevallen'), product('Continuo_KBC_Plusrekening', 'gratis-kbc-plusrekening', 'KBC-Jongerenrekening')], [reference('kbc-jongerenrekening_49e265063ea5437380b3bed7529cd5ae', true), reference('kbc-woonkrediet-ll_341745db87cc4c6b8642777499a59e76', true), reference('kbc-reisverzekering-2026-05_f810eac1911b4addbb584c422a73f5d9', true)]),
  identity('bol', ['www.bol.com'], 'https://www.bol.com/be/nl/', 'Bol Belgian storefront explicitly offers its own gift cards; direct platform benefit, not a supplier listing.', [product('2026_09_bol', 'bol-2026-09', 'Bol')], [reference('bol-202605_b0b96be1a91d49d6b18cca97606f4f0c', true)], 'direct_platform_benefit'),
  identity('Disneyland Paris', ['disneylandparis.com', 'www.disneylandparis.com'], 'https://www.disneylandparis.com/market-selection', 'Official Disneyland Paris market selection includes Belgium.', [product('2026_09_Disneyland', 'disneyland-paris', 'Disneyland® Paris')]),
  identity('Disney on Ice', ['disneyonice.com', 'www.disneyonice.com'], 'https://disneyonice.com/nl-be/faq', 'Official Belgian Disney on Ice FAQ.', [product('2026_12_DisneyOnIce', 'disney-on-ice', 'Disney on Ice')]),
  identity('CAVALLUNA', ['cavalluna.com', 'www.cavalluna.com'], 'https://www.cavalluna.com/en/the-colours-of-life', 'Official CAVALLUNA 2026/27 horse show.', [product('2026_06_Cavalluna', 'cavalluna', 'CAVALLUNA')]),
  identity('Plantentuin Meise', ['plantentuinmeise.be', 'www.plantentuinmeise.be'], 'https://www.plantentuinmeise.be/nl/agenda/lichtfestival-n31f', 'Plantentuin Meise explicitly lists Floridylle.', [product('2026_09_PlantentuinMeise', 'plantentuin-meise', 'Plantentuin Meise: Floridylle')]),
  identity('Concertgebouw Brugge', ['concertgebouw.be', 'www.concertgebouw.be'], 'https://concertgebouw.be/nl/nl-contact', 'Concertgebouw Brugge identifies its address at t Zand 34 in Bruges.', [product('Continuo_ConcertgebouwBrugge', 'concertgebouw-brugge', 'Concertgebouw Brugge')]),
  identity('Mu.ZEE', ['muzee.be', 'www.muzee.be'], 'https://muzee.be/nl/museum-1', 'Mu.ZEE identifies its modern and contemporary art museum in Ostend.', [product('2026_06_MuZEE_StatuettesKleinsculptuurInHuis', 'mu-zee', 'Mu.ZEE - Statuettes. Kleinsculptuur in huis')]),
  identity('Jumping Mechelen', ['jumping-mechelen.com'], 'https://jumping-mechelen.com/en/contact', 'Jumping Mechelen vzw identifies its Belgian business and event.', [product('2026_09_JumpingMechelen', 'jumping-mechelen', 'Jumping Mechelen: JM Kids Day')]),
  identity('Supercube Belgium', ['supercube.com'], 'https://supercube.com/nl/terms-conditions', 'Supercube SRL identifies Belgian enterprise 1026702735; not the Scottish karaoke business.', [product('2026_05_Supercube', 'supercube', 'Supercube')], [reference('supercube-2026_b3e4345bf28f4f7eb79f6a013d2e23f8', true)]),
  identity('BRITA Urban Trail Series', ['urbantrailseries.be'], 'https://urbantrailseries.be/', 'Official BRITA Urban Trail Series language-selection site.', [product('2026_05_UrbanTrails', 'brita-urban-trail-series', 'BRITA Urban Trail Series')], [reference('urban-trails-2026_b4454b99fd91498db2258054c2759ebf', true)]),
  identity('Torfs', ['torfs.be', 'www.torfs.be'], 'https://www.torfs.be/nl/vp/online-shopping', 'Torfs identifies its Belgian footwear shop.', [], [reference('torfs')]),
  identity('ZEB', ['zeb.be'], 'https://zeb.be/policies/terms-of-service', 'The Fashion Society identifies ZEB e-shop.', [], [reference('zeb-pointcarre-fashionstore')]),
  identity('PointCarré', ['pointcarre.be', 'www.pointcarre.be'], 'https://pointcarre.be/', 'PointCarré identifies its Belgian multibrand fashion shop.', [], [reference('zeb-pointcarre-fashionstore')]),
  identity('The Fashion Store', ['thefashionstore.be'], 'https://thefashionstore.be/', 'The Fashion Store Belgian multibrand clothing shop.', [], [reference('zeb-pointcarre-fashionstore')]),
  identity('Maasmechelen Village', ['maasmechelenvillage.com', 'www.maasmechelenvillage.com'], 'https://maasmechelenvillage.com/en/frequently-asked-questions', 'Maasmechelen Village identifies its gift-card and shopping site. Separate tombola is deliberately not included.', [], [reference('maasmechelen-village')]),
  identity('Le Pain Quotidien', ['lepainquotidien.com', 'www.lepainquotidien.com'], 'https://lepainquotidien.com/be/en/contact', 'Le Pain Quotidien Belgium identifies its Brussels business.', [], [reference('le-pain-quotidien-brunch-voor-2')]),
  identity('Foodbag', ['foodbag.be', 'www.foodbag.be'], 'https://foodbag.be/fr/legal/conditions-generales', 'Foodbag is a product of Smartmat NV, Ghent.', [], [reference('foodbag-2026_9d1f32af437c435e8e3c8d8ad02bb302', true)]),
  identity('BAVET', ['bavet.eu'], 'https://bavet.eu/', 'BAVET identifies its Belgian spaghetti restaurants.', [], [reference('bavet-2026_d09e252c1da84e93b45eb17148566b65', true)]),
  identity('Kinepolis Belgium', ['kinepolis.be'], 'https://kinepolis.com/', 'Kinepolis market selection explicitly links kinepolis.be for Belgium.', [], [reference('kinepolis-2026-05_55b103cd19e5463d8bb6767fc866d02c', true)]),
  identity('SnowWorld', ['snowworld.com', 'www.snowworld.com'], 'https://snowworld.com/nl/antwerpen', 'SnowWorld identifies its Belgian Antwerp ski venue.', [], [reference('snowworld-202605_FEB534DFF7B84451BA1B2E37DA2362F7', true)]),
  identity('Blue-bike', ['blue-bike.be'], 'https://blue-bike.be/over-ons', 'Blue-bike identifies its Belgian shared-bike service.', [], [reference('blue-bike-2026_313DAE845C2F4CFE885D63844D2D3219', true)]),
  identity('Foot Locker Belgium', ['footlocker.be', 'www.footlocker.be'], 'https://www.footlocker.be/', 'Belgian Foot Locker site; this exact Cera promotion explicitly restricts redemption to Belgian physical stores.', [product('2026_10_FootLocker', 'foot-locker-1', 'Foot Locker', 'enkel inwisselbaar in Belgische Foot Locker-winkels (niet via de online store)')]),
  identity('Colruyt', ['www.colruyt.be'], 'https://www.colruyt.be/nl/over-colruyt', 'Colruyt identifies its Belgian supermarket business; no automatic Collect&Go or group-wide mapping.', [product('2026_09_ColruytBioPlanet', 'colruyt-bioplanet', 'Colruyt en Bio-Planet: dubbel voordeel')]),
  identity('Bio-Planet', ['www.bioplanet.be'], 'https://www.bioplanet.be/nl', 'Bio-Planet public Belgian shop, products and stores.', [product('2026_09_ColruytBioPlanet', 'colruyt-bioplanet', 'Colruyt en Bio-Planet: dubbel voordeel')]),
  identity('The Gardener Gin', ['the-gardener.com'], 'https://the-gardener.com/en-us/pages/our-story-fp', 'The Gardener identifies its French Riviera gin and founders, not an unrelated gardening business.', [product('2026_09_Gin', 'the-gardener-gin', 'The Gardener: French Riviera Gin')]),
  identity('Brésor', ['bresor.be'], 'https://bresor.be/', 'Brésor identifies its coffee and Paul Van Himst family business.', [product('Continuo_Bresor', 'bresor', 'Brésor')]),
  identity('Nuna Europe', ['nunababy.eu'], 'https://nunababy.eu/en/all-products', 'Public Nuna EU catalogue identifies its pushchairs and car seats; page content also indexed publicly, direct request returned 403.', [product('2026_09_NunaBuggy', 'nuna-buggy', 'Nuna en Joie')]),
  identity('Joie', ['joiebaby.com'], 'https://joiebaby.com/eu', 'Public Joie catalogue identifies its baby car seats and pushchairs; direct request returned 403.', [product('2026_09_NunaBuggy', 'nuna-buggy', 'Nuna en Joie')]),
  identity('Casa Conservas', ['casaconservas.be'], 'https://casaconservas.be/algemene-voorwaarden', 'Casa Conservas identifies its Antwerp and Geel restaurants and gift shop.', [product('2026_09_CasaConservas', 'casa-conservas', 'Casa Conservas')]),
  identity('Strandhotel Cadzand-Bad', ['www.strandhotel.eu'], 'https://www.strandhotel.eu/en/booking-conditions/', 'Official Strandhotel Cadzand-Bad booking conditions; Cera retained location identifies Boulevard de Wielingen 49 in Cadzand.', [product('2026_09_Strandhotel', 'strandhotel', 'Strandhotel')]),
  identity('De Oesterput Blankenberge', ['www.oesterput.com'], 'https://www.oesterput.com/', 'De Oesterput Devriendt restaurant in Blankenberge; Cera retained location identifies Wenduinse Steenweg 16.', [product('2026_09_Oesterput', 'oesterput', 'Oesterput: zeevruchtenfestijn')]),
  identity('Chocolaterie Roma', ['www.roma.be'], 'https://www.roma.be/', 'Belgian Chocolaterie Roma produces schilfertruffels since 1966; not a travel or city portal.', [product('2026_09_RomaSchilfertruffels', 'roma-schilfertruffels', 'Roma Schilfertruffels')]),
  identity('Candlelight', ['candlelightexperience.com'], 'https://candlelightexperience.com/', 'Official Candlelight concert identity; general Fever ticketing and venue domains deliberately excluded.', [product('2026_09_CandlelightConcert', 'candlelight', 'Candlelight')]),
  identity('Moose Bar XXL', ['www.moosebar.com', 'moosebar.com'], 'https://www.moosebar.com/', 'Official Moose Bar site identifies the 23 January 2027 XXL event; no generic AFAS venue mapping.', [product('2026_10_MooseBarXXL', 'moose-bar-xxl', 'Moose Bar XXL')]),
  identity('André Rieu', ['www.andrerieu.com'], 'https://www.andrerieu.com/en', 'Official André Rieu artist, tour and shop website.', [product('2026_09_AndreRieu', 'andre-rieu', 'André Rieu')]),
  identity('Béjart Ballet Lausanne', ['www.bejart.ch'], 'https://www.bejart.ch/en/', 'Official Béjart Ballet Lausanne company, repertoire and agenda.', [product('2026_09_BejartBalletLausanne', 'bejart-ballet-lausanne', 'Béjart Ballet Lausanne')]),
  identity('Nerdland', ['nerdland.be'], 'https://nerdland.be/', 'Nerdland Universe BV explicitly lists Nerdland voor Kleine Nerds 2026.', [product('2026_09_NerdlandVoorKleineNerds', 'nerdland-voor-kleine-nerds', 'Nerdland voor Kleine Nerds 2026')]),
  identity('Hetty Helsmoortel', ['www.hettyhelsmoortel.be'], 'https://www.hettyhelsmoortel.be/', 'Official artist site explicitly lists Missie 2026 and its tour.', [product('2027_01_HettyHelsmoortel', 'hetty-helsmoortel-missie-2026', 'Hetty Helsmoortel: Missie 2026')]),
  identity('Team Felix / Hof te Rhode', ['hofterhode.be'], 'https://hofterhode.be/webshop/kruidenbox/', 'Hof te Rhode sells the exact Team Felix six-spice box developed with STOP Spices; not unrelated Team Felix companies.', [product('2026_09_Kruidenbox', 'team-felix-kruidenbox', 'Team Felix: Kruidenbox')]),
  identity('Ritchie', ['www.drinkritchie.com'], 'https://drinkritchie.com/en', 'Official Ritchie Belgian soft-drinks site; identity only, historical May promotion not renewed.', [], [reference('ritchie-2026-05_4af6af6c0bee4324921050407e4c4fa3', true, 29)]),
  identity('Oatly', ['oatly.com'], 'https://oatly.com/nl-nl', 'Official Oatly oat-drink and food-products site.', [], [reference('oatly-2026_D220C2D970B74B2194250BE4EEC70A3F', true, 28)]),
  identity('WONDR care', ['wondr.care'], 'https://wondr.care/', 'WONDR vegan hair, body and skincare; not the unrelated wondr.be website.', [], [reference('Wondr_7253D8C1BA6E437CBDF7FB78B3E3442F', true, 35)]),
  identity('The Park Playground', ['theparkplayground.com'], 'https://theparkplayground.com/nl-be', 'Official The Park VR experience site lists its Belgian locations.', [], [reference('the-park-2026-05_4f30103b1cfb432c8dd05b474103ed85', true, 40)]),
  identity('Domaine du Chant d’Éole', ['www.chantdeole.be'], 'https://www.chantdeole.be/en_GB/contact', 'Official Belgian vineyard, cuvees, guided tours and contact site.', [], [reference('chant-d-eole')]),
  identity('Tony’s Chocolonely', ['tonyschocolonely.com', 'nl.tonyschocolonely.com', 'be.tonyschocolonely.com'], 'https://tonyschocolonely.com/pages/tonys-super-store', 'Official Tony’s site explicitly links Dutch and Belgian shops; both Cera URL references retained separately.', [], [reference('tonys-chocolonely-aftelkalender'), reference('tony-s-chocolonely-aftelkalender')]),
  identity('Lichtgevoelig', ['lichtgevoelig.live'], 'https://lichtgevoelig.live/', 'Official Flemish musical site describes its story and links its own ticket page; shared SumUp shop excluded.', [product('2026_03_MusicalLichtgevoelig', '2026-03-musicallichtgevoelig', 'Musical Lichtgevoelig')]),
  identity('Club Classics Belgium', ['www.clubclassics.be'], 'https://www.clubclassics.be/', 'Official Club Classics site identifies the 13 March 2027 Lotto Arena orchestral show; venue and Ticketmaster excluded.', [product('2027_01_ClubClassics', 'club-classics-2027', 'Club Classics 2027')]),
  identity('Cupido musical', ['cupidomusical.be'], 'https://cupidomusical.be/tickets/', 'Official Cupido musical ticket page identifies its 2027 AED Theater production; shared Paylogic host excluded.', [product('2026_10_Cupido', 'cupido-de-musical', 'Cupido - De musical')]),
  identity('Deep Bridge / Sprookjeswandeling', ['deepbridge.be'], 'https://deepbridge.be/shows/sprookjeswandeling-deschorre-2026/', 'Producer explicitly identifies the Alice in Wonderland walk in De Schorre from 19 December 2026; not the venue or shared ticket platform.', [product('2026_09_Sprookjeswandeling', 'sprookjeswandeling', 'Sprookjeswandeling')]),
  identity('Cleymans & Van Geel', ['www.cleymansenvangeel.be'], 'https://www.cleymansenvangeel.be/', 'Official band site identifies Jelle Cleymans and Jonas Van Geel and links their Lotto Arena concert.', [product('2027_01_CleymansEnVanGeel', 'cleymans-van-geel', 'Cleymans & Van Geel')]),
  identity('KRIKET', ['kriket.be'], 'https://kriket.be/', 'Official Belgian cricket-protein snack producer and shop.', [], [reference('kriket-2026-05_96227c5c41f547f08047a6ddf05abf3a', true, 27)]),
  identity('Pureto', ['pureto.be'], 'https://pureto.be/', 'Pureto identifies its Belgian mashed-potato restaurants, foodtrucks and company BE1006295222; delivery platforms excluded.', [], [reference('pureto-2026-05_65e59c6e8c8e4e8c8d07e7dfb8de9fb9', true, 25)]),
  identity('Tout Bien Pils', ['toutbienpils.com'], 'https://toutbienpils.com/pages/privacy', 'Tout Bien identifies this exact shop domain and its Belgian Merelbeke-Melle address.', [], [reference('tout-bien-2026-05_06c32e0822564f539b8fcbbd9051f4ed', true, 30)]),
  identity('Reggae Geel', ['www.reggaegeel.com'], 'https://www.reggaegeel.com/nl', 'Official festival site and 2026 programme; historical Cera reference not renewed for later editions.', [], [reference('reggae-geel-2026_26c39572f97349b9bee52828ace607c6', true, 15)]),
  identity('Rock Werchter', ['www.rockwerchter.be'], 'https://www.rockwerchter.be/en/', 'Official festival identity; 2026 Thursday and Friday references stay separate and do not establish a 2027 benefit.', [], [reference('Rock-Werchter-Donderdag-2-juli-2026_73DA9FF6CEFE408CB54005C48FAE1F1E', true, 14), reference('Rock-Werchter-Vrijdag-3-juli-2026_BC79C579C07647AE9361299F8B421F6E', true, 14)]),
  identity('Paradise City', ['www.paradisecity.be'], 'https://www.paradisecity.be/en/', 'Official festival site identifies Steenokkerzeel and company 0422500029; current edition is not a renewed Cera promotion.', [], [reference('paradise-city-2026-05_6e65335bbb904b0390f5507ae143423c', true, 16)]),
  identity('WECANDANCE', ['www.wecandance.be'], 'https://www.wecandance.be/', 'Official festival site identifies company BE0834429929 and its 2026 archive.', [], [reference('wecandance-2026_082e06ade17f4e5caf1bcb27bbcafba2', true, 17)]),
  identity('Voodoo Village', ['www.voodoovillage.be'], 'https://www.voodoovillage.be/', 'Official festival site and contact; 2027 preregistration is not evidence of a renewed 2026 Cera offer.', [], [reference('voodoo-village-2026-05_86061471cf0e4ff7b941c93de7375efa', true, 17)]),
  identity('Werchter Boutique', ['www.werchterboutique.be'], 'https://www.werchterboutique.be/en/', 'Official Live Nation festival site; separate from Rock Werchter and generic Ticketmaster.', [], [reference('werchter-boutique-2026_e5bf32c096d4426cabde5e8f9e1802f0', true, 14)]),
  identity('Doel Festival', ['www.doelfestival.be'], 'https://www.doelfestival.be/', 'Official Doel music and art festival site and archive; ticketing platform excluded.', [], [reference('doel-festival-2026_503DA87DD47749A0B470C126F98967F6', true, 16)]),
  identity('Ronquières Festival', ['ronquieresfestival.be'], 'https://ronquieresfestival.be/en/', 'Official Ronquières festival identity and 2026 archive images; later edition does not renew the Cera promotion.', [], [reference('ronquieres-2026_81e47c33013247a197c856c87e59b478', true, 19)]),
  identity('Standaard Boekhandel', ['www.standaardboekhandel.be'], 'https://www.standaardboekhandel.be/', 'Official Belgian bookshop; retained Cera delivery terms explicitly name it as the Nonkels voucher collection partner, not online redemption.', [product('2026_09_Nonkels_Ezine', 'nonkels', 'Nonkels: gratis stripalbum', 'Standaard Boekhandel')]),
  identity('Museum PARCUM / Abdij van Park', ['www.parcum.be', 'www.abdijvanpark.be'], 'https://www.abdijvanpark.be/museum-parcum', 'PARCUM links this museum site, which explicitly lists Verweven Landschappen; not a generic venue relationship.', [product('2026_09_ExpoVerwevenLandschappen', 'expo-verweven-landschappen', 'Expo Verweven Landschappen')]),
  identity('Het Witte Paard', ['witte-paard.be'], 'https://witte-paard.be/blankenberge', 'Official producer identifies its Blankenberge shows and Colisee Theatre; not the unrelated unhyphenated domain.', [product('2026_10_WittePaard', 'het-witte-paard', 'Het Witte Paard')]),
  identity('Kamping Kitsch Club Belgium', ['www.kampingkitschclub.be'], 'https://www.kampingkitschclub.be/', 'Official Belgian festival site; Dutch and Pattaya editions and shared ticketing hosts are not mapped.', [], [reference('kamping-kitsch-2026_c6566020b17844bdb6a022888ef354ed', true, 18)]),
  identity('WoodWick / Yankee Candle', ['woodwick.yankeecandle.com', 'www.yankeecandle.com', 'woodwick.yankeecandle.co.uk', 'www.yankeecandle.co.uk'], 'https://woodwick.yankeecandle.com/', 'Official WoodWick site links Yankee Candle and the UK/international shop; UK WoodWick site explicitly identifies Yankee Candle Company Europe. Identity only, not Belgian shipping or voucher acceptance.', [], [reference('woodwick-en-yankee-candle')]),
  identity('Pairi Daiza', ['www.pairidaiza.eu'], 'https://www.pairidaiza.eu/nl', 'Official Pairi Daiza park site; separate historical URL reference not merged with the SKU-backed promotion.', [], [reference('pairi-daiza-09-2026', false, 18)]),
  identity('Stanley 1913 drinkware', ['www.stanley1913.com', 'eu.stanley1913.com'], 'https://www.stanley1913.com/', 'Official Stanley 1913 drinkware site explicitly links its European shop; not Stanley tools.', [], [reference('stanley-drinkflessen-2026-05_7c9cecc39cf241a5bee4c083dd0d6681', true, 36)]),
  identity('Jasper Steverlinck', ['www.jaspersteverlinck.com'], 'https://www.jaspersteverlinck.com/about', 'Official Belgian artist biography and tour site; historical show title does not prove a current concert benefit.', [], [reference('jasper-steverlinck-a-new-era')]),
  identity('Qallo', ['qallo.com'], 'https://qallo.com/nl-be', 'Official Belgian water-flavouring shop identifies its Kontich business address; support platform excluded.', [], [reference('ezine-actie-Qallo-202605_0307CC2640D14397AD75773C8A7303DD', true, 9)]),
  identity('Glen Moray', ['www.glenmoray.com'], 'https://www.glenmoray.com/', 'Official Glen Moray distillery and whisky collections; not a reseller or guessed distributor.', [], [reference('glen-moray-whisky', false, 38)]),
  identity('Airbnb Belgium', ['www.airbnb.be'], 'https://www.airbnb.be/', 'Official Belgian Airbnb storefront explicitly links gift cards; direct platform promotion, not every property supplier.', [], [reference('airbnb-2026-05_7b368c485b724d03a9132243a2def2e3', true, 20)], 'direct_platform_benefit'),
  identity('Dour Festival', ['www.dourfestival.eu'], 'https://www.dourfestival.eu/en/homepage/', 'Official Dour Festival site; separate 2026 Cera reference retained, shared Paylogic excluded.', [], [reference('dour-2026-05_8898f5d5550548e89923507cee5f8a7e', true, 19)]),
  identity('Music Industry Awards', ['mias.vrt.be'], 'https://mias.vrt.be/', 'Official MIA site redirects to VRT and identifies 3 February 2027 at ING Arena. Only the dedicated MIA host is included, not all VRT pages or the venue.', [product('2026_12_MIAs', 'mia-s-2026', 'MIA’s 2026')]),
  identity('House of Entertainment / Feest van Sinterklaas', ['houseofentertainment.be'], 'https://houseofentertainment.be/cera-presenteert-het-feest-van-sinterklaas', 'Producer explicitly names Cera and the 2026 Lommel, Wieze and Roeselare shows, matching the retained Cera locations. No wildcard over ticketing subdomains.', [product('2026_09_FeestVanSinterklaas', 'feest-van-sinterklaas', 'Feest van Sinterklaas')]),
  identity('Wintertijd Leuven / Botanique Magique', ['wintertijdleuven.be'], 'https://wintertijdleuven.be/botanique-magique', 'City festival site identifies the exact Botanique Magique light walk in the Leuven Kruidtuin. Cera explicitly excludes discounted tickets from its generic Ticketmatic link.', [product('2026_11_BotaniqueMagique', 'botanique-magique', 'Botanique Magique')]),
  identity('Bal Special Genk', ['balspecial.be'], 'https://balspecial.be/', 'Official inclusive indoor festival lists 5 February 2027 at Limburghal Genk; not the unrelated balspecial.org dance organisation.', [product('2026_12_BalSpecial', 'bal-special', 'Bal Special')]),
  identity('Ostend Beach', ['www.ostendbeach.be'], 'https://www.ostendbeach.be/', 'Official Ostend Beach festival at Klein Strand Oostende; 2026 recap and later edition do not renew the historical Cera promotion.', [], [reference('ostend-beach-festival-2026_67099A57E0FE482380A2CEB44F4CB26C', true, 18)]),
  identity('Scopa Focacceria', ['scopafoca.it'], 'https://scopafoca.it/', 'Scopa identifies its Italian focaccia restaurants and Belgian Brussels/Jourdan locations. Ordering subdomain and delivery platforms not inferred.', [], [reference('scopa-2026_D2B272FD7D0F4080A45558C5859E4438', true, 24)]),
  identity('The Wine & Spirits Affair', ['thewineaffair.be'], 'https://thewineaffair.be/', 'Official wine, spirits and art event identifies Manhattan Leuven and its 2026 aftermovie; future dates are not a renewed Cera offer.', [], [reference('the-wine-spirits-affair', false, 37)]),
  identity('InTeam Producties / Dear Evan Hansen', ['www.inteam-producties.be'], 'https://www.inteam-producties.be/dearevanhansen', 'Producer identifies the Flemish Dear Evan Hansen production in September 2026 at Fakkeltheater; not Deep Bridge or an overseas production.', [], [reference('musical-dear-evan-hansen_D06DFC75F0F446E7826D4A03EE26362E', true, 39)]),
  identity('Maurice & Nora', ['mauricenora.be'], 'https://mauricenora.be/nl/about', 'Belgian service explicitly connects students with older adults and families. Private portal subdomain excluded.', [], [reference('maurice-nora', false, 13)]),
  identity('Cafe Recup', ['www.caferecup.eu'], 'https://www.caferecup.eu/', 'Official restaurant site lists Hopland Antwerp, Nederkouter Ghent and Jourdan Etterbeek, also identified in the historical public Cera promotion; delivery platforms excluded.', [], [reference('cafe-recup-2026-05_b1b50b117c6a47a3aaaebce472c5bc0e', true, 22)]),
  identity('Countryside / Holiday Expo Gent', ['countrysidegent.be', 'www.countrysidegent.be', 'holiday-expo.gent'], 'https://countrysidegent.be/', 'Countryside explicitly integrates Holiday Expo and links holiday-expo.gent; Holiday Expo links www.countrysidegent.be back. Shared Flanders Expo venue and Fairtix excluded.', [], [reference('countryside-en-holiday-expo')]),
];

export function identityMappings(offer, { sku } = {}) {
  const result = [];
  for (const entry of MERCHANT_IDENTITIES) {
    const boundProduct = entry.products.some((p) => p.id === offer.id && p.url === offer.detailUrl && p.title === offer.title && (sku === undefined || p.sku === sku)
      && (!p.requiredRestriction || offer.redemption.restrictions.some((text) => text.includes(p.requiredRestriction)))) && offer.sources.some((s) => s.type === 'catalogue' && s.url === offer.detailUrl);
    const referenceSource = entry.references.flatMap((r) => r.id === offer.id && r.url === offer.detailUrl ? offer.sources.filter((s) => s.type === r.source.type && s.url === r.source.url && (s.page ?? null) === r.source.page) : [])[0];
    const boundReference = !sku && referenceSource && !offer.sources.some((s) => s.type === 'catalogue');
    if (!boundProduct && !boundReference) continue;
    const evidenceUrl = boundProduct ? offer.detailUrl : referenceSource.url;
    for (const hostname of entry.hosts) result.push({
      hostname, includeSubdomains: false, relationship: entry.relationship, evidenceUrl, registry: REGISTRY, mappingVersion: MAPPING_VERSION,
      reason: `${boundReference ? 'Historische Cera-bronverwijzing naar' : 'Gecontroleerde identiteit van'} ${entry.name}; beoordeeld ${entry.evidence.reviewedOn} via ${entry.evidence.url}. Alleen websiteherkenning, geen bevestigde beschikbaarheid, online verzilvering of samenvoeging van promoties.`,
    });
  }
  return result;
}

// Runtime overlay: leave the validated downloaded snapshot and its identity,
// delivery/source timestamps, ETag and saved IDs untouched. No I/O or cache write.
export function withOfferIdentityMappings(offer, options) {
  // Registry rules are replaceable derived data: withdrawn bindings/hosts must
  // disappear even from previously downloaded feeds. Preserve direct-link rules.
  const rules = new Map((offer.matching ?? []).filter((rule) => rule.registry !== REGISTRY && !isLegacyIdentityRule(rule)).map((rule) => [rule.hostname, rule]));
  for (const rule of identityMappings(offer, options)) if (!rules.has(rule.hostname) && rules.size < 20) rules.set(rule.hostname, rule);
  return { ...offer, matching: [...rules.values()] };
}

export function withIdentityMappings(feed) {
  return { ...feed, offers: feed.offers.map((offer) => withOfferIdentityMappings(offer)) };
}

export function websiteCoverage(offers) {
  const mapped = offers.filter((o) => o.matching?.length).length;
  return { total: offers.length, mapped, unresolved: offers.length - mapped };
}
