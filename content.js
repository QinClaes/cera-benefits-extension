// Serialized by chrome.scripting into the ISOLATED world. No page reads,
// remote resources, HTML parsing, worker state, or dependency on outer scope.
export function showOfferToast({ offers, signature }) {
  const marker = 'cera-benefits-toast-v1';
  const existing = document.getElementById(marker);
  if (offers.length && existing?.dataset.signature === signature) return;
  existing?.remove();
  const safeOffers = offers.filter((offer) => {
    try {
      const url = new URL(offer.url);
      return url.protocol === 'https:' && ['voordelen.cera.coop', 'www.cera.coop'].includes(url.hostname) && !url.username && !url.password;
    } catch { return false; }
  });
  if (!safeOffers.length) return;
  const host = document.createElement('div');
  host.id = marker;
  host.dataset.signature = signature;
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = ':host{all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;width:min(320px,calc(100vw - 40px));color:#1b1b1b;font:14px/1.5 system-ui,sans-serif;color-scheme:light}section{background:#f7f5f0;border:1px solid #7b8078;border-radius:12px;padding:16px;box-shadow:0 6px 24px #0003;max-height:50vh;overflow:auto;overflow-wrap:anywhere}h2{font-size:16px;margin:0 0 8px}p{margin:6px 0}ul{padding-left:20px}a{color:#246b45;text-underline-offset:3px}button{font:inherit;color:#1b1b1b;background:#61c089;border:1px solid #246b45;border-radius:999px;min-height:32px;padding:4px 12px;cursor:pointer}button:hover{background:#7bdca4}a:focus-visible,button:focus-visible{outline:2px solid #246b45;outline-offset:3px}::selection{background:#61c089;color:#1b1b1b}@media(pointer:coarse){button{min-height:44px}}@media(forced-colors:active){section{background:Canvas;color:CanvasText;border-color:CanvasText}a{color:LinkText}button{color:ButtonText;background:ButtonFace;border-color:ButtonText}a:focus-visible,button:focus-visible{outline-color:Highlight}}';
  const section = document.createElement('section');
  section.lang = 'nl';
  const heading = document.createElement('h2');
  heading.textContent = 'Cera-verwijzing gevonden';
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  message.textContent = 'Bekijk het voordeel en de voorwaarden bij Cera.';
  const list = document.createElement('ul');
  // Keep page work bounded even if many promotions share a retailer.
  for (const offer of safeOffers.slice(0, 5)) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.textContent = offer.title;
    link.href = offer.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const restriction = document.createElement('p');
    restriction.textContent = offer.redemption;
    const status = document.createElement('p');
    status.textContent = offer.status;
    const benefit = document.createElement('p');
    benefit.textContent = offer.benefit ? `Volgens Cera: ${offer.benefit}` : '';
    item.append(link, benefit, restriction, status);
    list.append(item);
  }
  let more;
  if (safeOffers.length > 5) {
    more = document.createElement('p');
    more.textContent = 'Meer aanbiedingen vind je in de extensie.';
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Melding sluiten';
  close.addEventListener('click', async () => {
    try { await chrome.runtime.sendMessage({ type: 'dismissToast' }); } catch { /* Closing remains possible offline. */ }
    host.remove();
  });
  section.append(heading, message, list, close);
  if (more) list.after(more);
  root.append(style, section);
  // No focus stealing or reading/modifying the retailer's content.
  document.documentElement.append(host);
}
