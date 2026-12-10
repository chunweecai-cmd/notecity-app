// Leaderboard for the same exam only. The server stores a level number and a nickname — never a note,
// a question, or any study text. One KV key per exam bucket keeps this at one read/write per call.
const LIMIT = 200;
const hits = new Map();

export async function onRequest({ request, env }) {
  if (!env.STATS) return json({ ok: false, error: 'no_store' }, 503);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (overLimit(ip)) return json({ ok: false, error: 'rate_limited' }, 429);
  const url = new URL(request.url);

  if (request.method === 'GET') {
    const exam = bucket(url.searchParams.get('exam'));
    const id = String(url.searchParams.get('id') || '').slice(0, 16);
    const list = await read(env, exam);
    const top = list.slice(0, 10).map((e, i) => ({ rank: i + 1, name: e.name, level: e.level }));
    const me = list.findIndex(e => e.id === id);
    return json({ ok: true, exam, total: list.length, top, me: me < 0 ? null : { rank: me + 1, level: list[me].level } });
  }

  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const b = await request.json().catch(() => null);
  const id = String(b?.id || '').slice(0, 16);
  const name = clean(b?.name);
  const exam = bucket(b?.exam);
  const level = Math.max(0, Math.min(4, Number(b?.level) || 0));
  if (!id || !name) return json({ ok: false, error: 'bad_input' }, 400);

  const list = await read(env, exam);
  const i = list.findIndex(e => e.id === id);
  const rec = { id, name, level, ts: Date.now() };
  if (i < 0) list.push(rec); else list[i] = rec;
  list.sort((a, b2) => a.level - b2.level || a.ts - b2.ts);
  await env.STATS.put('pet:' + exam, JSON.stringify(list.slice(0, LIMIT)));
  return json({ ok: true });
}

async function read(env, exam) {
  try {
    const v = await env.STATS.get('pet:' + exam);
    return v ? JSON.parse(v) : [];
  } catch { return []; }
}
function clean(s) {
  return String(s || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Student';
}
function bucket(s) {
  return (String(s || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24)) || 'general';
}
function overLimit(ip) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now > rec.reset) { hits.set(ip, { n: 1, reset: now + 60000 }); return false; }
  rec.n += 1;
  if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
  return rec.n > 30;
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
