// Restore a purchase on a new device: email + last 4 characters of the Paddle transaction id.
// POST /api/entitlement {email, tail} → {ok, plan, until} | {ok:false, error}
const hits = new Map();

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'post_only' }, 405);
  if (!env.STATS) return json({ ok: false, error: 'no_store' }, 503);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (overLimit(ip)) return json({ ok: false, error: 'rate_limited' }, 429);

  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  const tail = String(body?.tail || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: 'bad_email' }, 400);
  if (tail.length < 4) return json({ ok: false, error: 'bad_tail' }, 400);

  const rec = await env.STATS.get(`ent:${email}`).then(v => v && JSON.parse(v)).catch(() => null);
  // Compare only the tail so we never echo the full transaction id back.
  if (!rec || !String(rec.tx || '').toLowerCase().endsWith(tail)) return json({ ok: false, error: 'not_found' }, 404);
  if (rec.status && rec.status !== 'active') return json({ ok: false, error: 'not_active' }, 403);
  return json({ ok: true, plan: rec.plan, until: rec.until, email });
}

function overLimit(ip) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now > rec.reset) { hits.set(ip, { n: 1, reset: now + 60000 }); return false; }
  rec.n += 1;
  if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
  return rec.n > 10;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
