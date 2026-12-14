// Paddle Billing webhook: verify the signature, then record the entitlement in KV.
// POST /api/paddle-webhook   secret: env.PADDLE_WEBHOOK_SECRET   store: env.STATS (prefix ent:)
// The browser also unlocks locally on checkout.completed; this is the record that survives a device change.
import config from '../../paddle-config.json';

const MAX_BODY = 64 * 1024;

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'post_only' }, 405);
  if (!env.PADDLE_WEBHOOK_SECRET) return json({ error: 'not_configured' }, 503);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413);
  if (!(await verify(request.headers.get('Paddle-Signature'), raw, env.PADDLE_WEBHOOK_SECRET))) {
    return json({ error: 'bad_signature' }, 401);
  }
  let ev;
  try { ev = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
  const type = ev?.event_type || '';
  const data = ev?.data || {};
  const email = await resolveEmail(data, env);
  if (!email) return json({ ok: true, skipped: 'no_email' });

  try {
    if (type === 'transaction.completed') {
      // Duration comes from which tier was bought, not from guesswork: 7 / 30 / 120 / 365 days.
      const priceId = data.items?.[0]?.price?.id || '';
      // Current price ids first, then retired ones (people who bought before a price change keep their tier).
      const kind = Object.entries(config.prices).find(([, v]) => v === priceId)?.[0] || config.legacy?.[priceId] || (data.items?.[0]?.price?.billing_cycle ? 'month' : 'semester');
      const plan = kind === 'month' || kind === 'annual' ? 'pro' : 'pass';
      const until = addDays(config.days?.[kind] || 30);
      await put(env, email, { plan, until, tx: String(data.id || ''), status: 'active', at: Date.now() });
    } else if (type === 'subscription.created' || type === 'subscription.updated') {
      const active = ['active', 'trialing', 'past_due'].includes(data.status);
      const cur = await get(env, email);
      await put(env, email, { ...(cur || {}), plan: 'pro', status: active ? 'active' : data.status,
        until: data.current_billing_period?.ends_at?.slice(0, 10) || addDays(30), at: Date.now() });
    } else if (type === 'subscription.canceled') {
      const cur = await get(env, email);
      await put(env, email, { ...(cur || {}), status: 'canceled', at: Date.now() });
    }
  } catch { /* never fail a webhook on storage trouble */ }
  return json({ ok: true });
}

async function verify(header, body, secret) {
  if (!header) return false;
  const parts = Object.fromEntries(String(header).split(';').map(p => p.split('=')));
  const ts = parts.ts, h1 = parts.h1;
  if (!ts || !h1) return false;
  // Reject replays older than 5 minutes.
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${ts}:${body}`));
  const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(hex, h1);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

const addDays = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// Paddle events carry customer_id, not always the email. Look the customer up when needed,
// otherwise a paid transaction silently records nothing.
async function resolveEmail(data, env) {
  const direct = (data.customer?.email || data.customer_email || '').toLowerCase();
  if (direct) return direct;
  const id = data.customer_id;
  if (!id || !env.PADDLE_API_KEY) return '';
  try {
    const r = await fetch(`https://api.paddle.com/customers/${id}`, {
      headers: { Authorization: `Bearer ${env.PADDLE_API_KEY}`, 'Paddle-Version': '1' }
    });
    const j = await r.json();
    return String(j?.data?.email || '').toLowerCase();
  } catch {
    return '';
  }
}
const key = email => `ent:${email}`;
async function put(env, email, obj) { if (env.STATS) await env.STATS.put(key(email), JSON.stringify(obj)); }
async function get(env, email) {
  try { return env.STATS ? JSON.parse(await env.STATS.get(key(email)) || 'null') : null; } catch { return null; }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
