// Create a Paddle customer-portal session so the buyer can manage or cancel their real subscription.
// POST /api/paddle-portal {email}  → {ok, url}  (falls back to the account portal link)
const FALLBACK = 'https://customer-portal.paddle.com/cpl_01m936n2c9gw1rck9ktxvc4a39';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'post_only' }, 405);
  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!email || !env.PADDLE_API_KEY) return json({ ok: true, url: FALLBACK });

  const H = { Authorization: `Bearer ${env.PADDLE_API_KEY}`, 'Paddle-Version': '1' };
  try {
    const cRes = await fetch(`https://api.paddle.com/customers?email=${encodeURIComponent(email)}`, { headers: H });
    const cJson = await cRes.json();
    const customerId = cJson?.data?.[0]?.id;
    if (!customerId) return json({ ok: true, url: FALLBACK });

    const sRes = await fetch(`https://api.paddle.com/subscriptions?customer_id=${customerId}`, { headers: H });
    const sJson = await sRes.json();
    const subs = (sJson?.data || []).filter(s => ['active', 'trialing', 'past_due'].includes(s.status)).map(s => s.id);

    const pRes = await fetch(`https://api.paddle.com/customers/${customerId}/portal-sessions`, {
      method: 'POST',
      headers: { ...H, 'Content-Type': 'application/json' },
      body: JSON.stringify(subs.length ? { subscription_ids: subs } : {})
    });
    const pJson = await pRes.json();
    const url = pJson?.data?.urls?.general?.overview;
    return json({ ok: true, url: url || FALLBACK, subscriptions: subs.length });
  } catch {
    return json({ ok: true, url: FALLBACK });
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
