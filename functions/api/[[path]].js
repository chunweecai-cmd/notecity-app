// NoteCity AI proxy as a Pages Function, served on the same origin as the site.
// Same guards as cloudflare/worker.js: server-side key, rate limit, size caps, fixed model.
// Routes: POST /api/chat , GET /api/health , POST /api/hit , GET /api/stats
// Why both: *.workers.dev is DNS-blocked on some networks; /api/* always matches the site's own domain.

const MAX_BODY = 60 * 1024;
const MAX_MESSAGES = 24;
const MAX_CHARS = 24 * 1024;

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');

  if (path.endsWith('/health')) return json({ ok: true, service: 'notecity-ai' });
  if (path.endsWith('/hit')) return hit(request, env);
  if (path.endsWith('/stats')) return stats(request, env);
  if (!path.endsWith('/chat')) return json({ error: 'not_found' }, 404);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' } });
  if (request.method !== 'POST') return json({ error: 'post_only' }, 405);
  if (request.headers.get('Origin') && !sameOrigin(request)) return json({ error: 'origin_not_allowed' }, 403);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (overLimit(ip, Number(env.LIMIT_PER_MIN || 20))) return json({ error: 'rate_limited', retryAfter: 60 }, 429, { 'Retry-After': '60' });

  const raw = await request.text();
  if (!raw) return json({ error: 'bad_json' }, 400);
  if (raw.length > MAX_BODY) return json({ error: 'body_too_large' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }

  const messages = cleanMessages(body?.messages);
  if (!messages) return json({ error: 'bad_messages' }, 400);
  if (!env.AI_API_KEY) return json({ error: 'server_not_configured' }, 503);
  if (await overDailyCap(env)) return json({ error: 'daily_cap' }, 429, { 'Retry-After': '3600' });

  // Two provider dialects behind one route: OpenAI-compatible chat/completions (default)
  // and Anthropic's messages API, selected by AI_PROVIDER=anthropic.
  const anthropic = (env.AI_PROVIDER || '').toLowerCase() === 'anthropic';
  const base = (env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = env.AI_MODEL || (anthropic ? 'claude-opus-5-5' : 'gpt-4.1-mini');

  let upstream;
  try {
    if (anthropic) {
      const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
      const turns = messages.filter(m => m.role !== 'system').map(m => ({ role: m.role, content: m.content }));
      const system = [sys, body?.json ? 'Reply with a single JSON object only.' : ''].filter(Boolean).join('\n');
      upstream = await fetch(`${base}/v1/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': env.AI_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: 1200, temperature: 0.4, ...(system ? { system } : {}), messages: turns })
      });
    } else {
      const payload = { model, messages, temperature: 0.4, max_tokens: 1200 };
      if (body?.json) payload.response_format = { type: 'json_object' };
      upstream = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AI_API_KEY}` },
        body: JSON.stringify(payload)
      });
    }
  } catch {
    return json({ error: 'upstream_unreachable' }, 502);
  }
  if (!upstream.ok) {
    // Only the provider's error type/code is echoed — never its message, which can name the account.
    const e = await upstream.json().catch(() => null);
    return json({ error: 'upstream_error', status: upstream.status, type: e?.error?.type || '', code: e?.error?.code || '' }, 502);
  }

  const data = await upstream.json().catch(() => null);
  const content = anthropic
    ? (data?.content || []).filter(c => c.type === 'text').map(c => c.text).join('')
    : data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return json({ error: 'empty_completion' }, 502);
  return json({ content, model: data.model });
}

function sameOrigin(request) {
  try { return new URL(request.headers.get('Origin')).host === new URL(request.url).host; } catch { return false; }
}

const hits = new Map();
function overLimit(ip, limit) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now > rec.reset) { hits.set(ip, { n: 1, reset: now + 60000 }); return false; }
  rec.n++;
  if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
  return rec.n > limit;
}

// Site-wide ceiling on upstream calls per UTC day, so a busy day or abuse can't drain the provider balance.
// KV free tier allows ~1000 writes/day shared with /hit, so only ~1 in 5 calls writes (adding 5): the count
// stays right on average with a fifth of the writes. KV errors fail open; the per-IP limit still applies.
async function overDailyCap(env) {
  const key = `ai:${new Date().toISOString().slice(0, 10)}`;
  try {
    if (env.DB) { // D1: exact count, 100k writes/day free (KV only allows 1000)
      const row = await env.DB.prepare('INSERT INTO counters (k,n) VALUES (?,1) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n').bind(key).first();
      return (row?.n || 0) > Number(env.AI_DAILY_CAP || 500);
    }
    if (!env.STATS) return false;
    const n = Number(await env.STATS.get(key)) || 0;
    if (n >= Number(env.AI_DAILY_CAP || 500)) return true;
    if (Math.random() < 0.2) await env.STATS.put(key, String(n + 5), { expirationTtl: 3 * 86400 });
  } catch {}
  return false;
}

function cleanMessages(msgs) {
  if (!Array.isArray(msgs) || !msgs.length || msgs.length > MAX_MESSAGES) return null;
  let chars = 0;
  const out = [];
  for (const m of msgs) {
    if (!m || typeof m.content !== 'string') return null;
    const role = ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user';
    if (m.content.length > MAX_CHARS) return null;
    chars += m.content.length;
    if (chars > MAX_CHARS) return null;
    out.push({ role, content: m.content });
  }
  return out;
}

// --- lightweight, privacy-free visit counting (no IP, no cookie, aggregate only) ---
// POST /api/hit {t:'view'|'note'|'quiz'|'demo'|'demo_done'|'capture'|'return'}   GET /api/stats?token=…
// demo = demo opened past step 1; demo_done = landed on the monster reveal; return = came back a day later.
// exam_set = set an exam countdown; dare / card = shared a misconception challenge or monster card.
// Funnel steps, split by device (_m phone / _d desktop): saw the first question → picked an answer →
// tapped a starter subject → tapped Build → note generated. Added 2026-12-11 to find where people drop.
const STEPS = ['q_seen', 'q_pick', 'subj_pick', 'build_click', 'gen_ok'].flatMap(k => [`${k}_m`, `${k}_d`]);
const KINDS = ['view', 'note', 'quiz', 'demo', 'demo_done', 'capture', 'return', 'exam_set', 'dare', 'card', 'purchase', 'ui_error', 'hatch', 'pay_click', 'email_ok', ...STEPS];
// Launch channels from ?ref= links. Anything else is ignored; 'e2e' marks our own regression runs, which are not counted.
const CHANNELS = ['hn', 'ph', 'sideproject', 'reddit', 'redditads', 'tiktok', 'youtube', 'instagram', 'x', 'taaft', 'futurepedia', 'toolify', 'betalist', 'discord', 'github', 'ytads', 'gads', 'gsads', 'ytseo'];
const SOURCES = ['reddit', 'google', 'search', 'social', 'other', 'internal', 'direct'];

async function hit(request, env) {
  if (request.method !== 'POST') return json({ error: 'post_only' }, 405);
  if (!env.STATS) return json({ ok: false, reason: 'no_store' });
  const body = await request.json().catch(() => null);
  if (body?.c === 'e2e') return json({ ok: true, counted: false });
  // Unknown events are dropped, never counted as page views.
  const t = body?.t === undefined ? 'view' : body.t;
  if (!KINDS.includes(t)) return json({ ok: true, counted: false });
  const day = new Date().toISOString().slice(0, 10);
  const ref = refClass(request.headers.get('Referer') || body?.r || '');
  await bump(env, `d:${day}:${t}`);
  if (t === 'view') await bump(env, `r:${day}:${ref}`);
  // Per-channel funnel (view → note → quiz), only for tagged launch links.
  if (CHANNELS.includes(body?.c)) await bump(env, `c:${day}:${body.c}:${t}`);
  return json({ ok: true });
}

function refClass(src) {
  if (!src) return 'direct';
  try {
    const h = new URL(src).hostname.replace(/^www\./, '');
    if (h === 'notecity.app' || h.endsWith('.notecity.app') || h.endsWith('notecity.pages.dev')) return 'internal';
    if (h.includes('reddit')) return 'reddit';
    if (h.includes('google')) return 'google';
    if (h.includes('bing') || h.includes('duckduckgo')) return 'search';
    if (h.includes('discord') || h.includes('twitter') || h.includes('x.com')) return 'social';
    return 'other';
  } catch { return 'direct'; }
}

// Counters live in D1 (binding DB) since 2026-12-14: KV free tier caps writes at 1000/day and the
// 12-11..12-13 traffic already used 50–65%. KV stays as read-only history and a fallback.
const D1_FROM = '2026-12-14';
async function bump(env, key) {
  if (env.DB) {
    try { await env.DB.prepare('INSERT INTO counters (k,n) VALUES (?,1) ON CONFLICT(k) DO UPDATE SET n=n+1').bind(key).run(); return; } catch {}
  }
  const n = Number(await env.STATS.get(key)) || 0;
  await env.STATS.put(key, String(n + 1));
}

// Value of a counter = KV history (days before the switch, plus the switch day) + D1.
async function counterReader(env, day) {
  let d1 = new Map();
  if (env.DB && day >= D1_FROM) {
    try {
      const { results } = await env.DB.prepare("SELECT k,n FROM counters WHERE k LIKE ? OR k LIKE ? OR k LIKE ? OR k = ?")
        .bind(`d:${day}:%`, `r:${day}:%`, `c:${day}:%`, `ai:${day}`).all();
      d1 = new Map(results.map(r => [r.k, r.n]));
    } catch {}
  }
  const useKV = !env.DB || day <= D1_FROM;
  const get = async k => (d1.get(k) || 0) + (useKV ? Number(await env.STATS.get(k)) || 0 : 0);
  return { get, d1, useKV };
}

async function stats(request, env) {
  if (!env.STATS) return json({ error: 'no_store' }, 503);
  const url = new URL(request.url);
  if (!env.STATS_TOKEN || url.searchParams.get('token') !== env.STATS_TOKEN) return json({ error: 'forbidden' }, 403);
  const days = Number(url.searchParams.get('days') || 14);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const row = { day: d };
    const { get, d1, useKV } = await counterReader(env, d);
    for (const k of KINDS) row[k] = await get(`d:${d}:${k}`);
    row.ai = await get(`ai:${d}`);
    if (row.view) for (const r of SOURCES) {
      const v = await get(`r:${d}:${r}`);
      if (v) row[r] = v;
    }
    if (row.view) {
      const names = new Set([...d1.keys()].filter(k => k.startsWith(`c:${d}:`)));
      // KV list is eventually consistent (~60s); only needed for days that still have KV data.
      if (useKV) for (const k of (await env.STATS.list({ prefix: `c:${d}:` })).keys) names.add(k.name);
      for (const name of names) {
        const [, , ch, t] = name.split(':');
        (row.ch ||= {})[ch] = { ...(row.ch?.[ch] || {}), [t]: await get(name) };
      }
    }
    out.push(row);
  }
  return json({ days: out });
}

function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
