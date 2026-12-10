// Create a Paddle transaction server-side and hand back the hosted checkout URL.
// POST /api/paddle-checkout  {kind:'starter'|'month'|'semester'|'annual', email?}  → {ok, url} | {ok:false, error, detail}
// This path gives us Paddle's exact API error instead of the overlay's generic message.
import config from '../../paddle-config.json';

const API = 'https://api.paddle.com';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'post_only' }, 405);
  if (!env.PADDLE_API_KEY) return json({ ok: false, error: 'not_configured', detail: 'PADDLE_API_KEY is missing' }, 503);

  const body = await request.json().catch(() => null);
  const kind = ['starter', 'month', 'semester', 'annual'].includes(body?.kind) ? body.kind : 'month';
  const priceId = config?.prices?.[kind];
  if (!priceId) return json({ ok: false, error: 'no_price', detail: `No price configured for ${kind}` }, 400);

  const payload = {
    items: [{ price_id: priceId, quantity: 1 }],
    collection_mode: 'automatic',
    checkout: { success_url: `https://notecity.app/?paid=1&kind=${kind}` }
  };
  const email = String(body?.email || '').trim().toLowerCase();
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) payload.customer = { email };

  let r, data;
  try {
    r = await fetch(`${API}/transactions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.PADDLE_API_KEY}`,
        'Content-Type': 'application/json',
        'Paddle-Version': '1'
      },
      body: JSON.stringify(payload)
    });
    data = await r.json().catch(() => ({}));
  } catch (e) {
    return json({ ok: false, error: 'network', detail: String(e.message || e) }, 502);
  }

  if (!r.ok || !data?.data?.checkout?.url) {
    const err = data?.error || {};
    return json({
      ok: false,
      status: r.status,
      error: err.code || 'create_failed',
      detail: err.detail || JSON.stringify(data).slice(0, 400)
    }, 200);
  }

  return json({ ok: true, url: data.data.checkout.url, id: data.data.id });
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
