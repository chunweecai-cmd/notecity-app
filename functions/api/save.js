// Save-my-monsters email capture. POST /api/save {email, name?, ref?} → stores one KV record per email.
// No mail is sent yet (no sending provider wired up); the list is kept for the recall emails that come next.
// Privacy: email + monster name + source only. Never notes, answers or study text.
const hits = new Map();

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'post_only' }, 405);
  if (!env.STATS) return json({ ok: false, error: 'no_store' }, 503);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now(), rec = hits.get(ip);
  if (!rec || now > rec.reset) hits.set(ip, { n: 1, reset: now + 3600e3 });
  else if (++rec.n > 5) return json({ ok: false, error: 'rate_limited' }, 429);

  const b = await request.json().catch(() => null);
  const email = String(b?.email || '').trim().toLowerCase().slice(0, 120);
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return json({ ok: false, error: 'bad_email' }, 400);
  const name = String(b?.name || '').replace(/[<>&"'`\\]/g, '').slice(0, 24);
  const ref = String(b?.ref || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20);
  const key = `lead:${email}`;
  const old = await env.STATS.get(key).then(v => v && JSON.parse(v)).catch(() => null);
  await env.STATS.put(key, JSON.stringify({ email, name, ref, first: old?.first || now, last: now, n: (old?.n || 0) + 1 }));
  return json({ ok: true });
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
