// Google Ads conversion tracking (gtag), loaded only when ads-config.json has an ID.
// Events: demo (finished the 20s demo) and purchase (paid on Paddle).
let ready = null;

export async function initAds() {
  if (ready) return ready;
  ready = (async () => {
    let c = {};
    try { c = await (await fetch('/ads-config.json', { cache: 'no-store' })).json(); } catch {}
    if (!c?.adsId) return null;
    await new Promise(res => {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(c.adsId)}`;
      s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', c.adsId);
    return c;
  })();
  return ready;
}

export async function adEvent(kind) {
  try {
    const c = await initAds();
    if (!c || !window.gtag) return;
    const label = c.labels?.[kind];
    if (!label) return;
    window.gtag('event', 'conversion', { send_to: `${c.adsId}/${label}` });
  } catch { /* tracking must never break the app */ }
}
