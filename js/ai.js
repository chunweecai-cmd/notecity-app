// Optional "AI boost". Two modes:
//   proxy — NoteCity's shared Cloudflare Worker holds the provider key; the browser sends no secret.
//   own   — the user pastes their own OpenAI-compatible base URL + key (stored in this browser only).
// Off by default; teen mode never enables it.
import { S } from './store.js';

// ai-config.json holds "proxy" (same-origin /api on the deployed site) and "devProxy"
// (the standalone Worker used when running the files locally, where /api does not exist).
const FALLBACK_PROXY = 'https://ai.notecity-ai.workers.dev';
let proxyBase = null;

export async function getProxyBase() {
  if (proxyBase) return proxyBase;
  const dev = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  try {
    const j = await (await fetch('ai-config.json', { cache: 'no-store' })).json();
    const pick = dev ? (j.devProxy || j.proxy) : (j.proxy || j.devProxy);
    if (typeof pick === 'string' && pick) proxyBase = pick.replace(/\/$/, '');
  } catch {}
  return proxyBase || FALLBACK_PROXY;
}

// Who actually processes text sent through the shared endpoint. Shown wherever users consent.
export const SHARED_PROVIDER = 'DeepSeek, an AI provider whose servers are in China';

// Explicit opt-in from a consent button: shared endpoint, no key in the browser.
export function enableSharedAI() {
  S.settings.ai = { on: true, consent: true, mode: 'proxy', base: '', key: '', model: 'notecity' };
}

const cfg = () => S.settings.ai;
export const isProxy = () => cfg().mode === 'proxy';

// Tests may point the proxy elsewhere via localStorage notecity_ai_proxy.
export async function fetchProxyBase() {
  const o = localStorage.getItem('notecity_ai_proxy');
  if (o) return o.replace(/\/$/, '');
  return getProxyBase();
}

export const aiReady = () => {
  const a = cfg();
  if (!a.on || !a.consent) return false;
  return isProxy() ? true : Boolean(a.base && a.key && a.model);
};

async function chat(messages, json = false) {
  const a = cfg();
  const base = isProxy() ? (a.base || await fetchProxyBase()) : a.base.replace(/\/$/, '');
  if (isProxy()) {
    // Shared worker: fixed model, fixed limits, no Authorization header.
    const res = await fetch(base + '/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, json })
    });
    if (res.status === 429) throw new Error('Shared AI is busy right now — NoteCity keeps working with on-device rules');
    if (res.status >= 500 || res.status === 403) throw new Error('Shared AI is unavailable right now — NoteCity keeps working with on-device rules');
    if (!res.ok) throw new Error(`AI ${res.status}`);
    return (await res.json()).content || '';
  }
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${a.key}` },
    body: JSON.stringify({ model: a.model, messages, temperature: 0.4, ...(json ? { response_format: { type: 'json_object' } } : {}) })
  });
  if (!res.ok) throw new Error(`AI ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// Health probe for the settings screen: is the shared worker reachable from this origin?
export async function proxyCheck(base) {
  const res = await fetch(base.replace(/\/$/, '') + '/health', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error('Worker not reachable');
  return true;
}

// L1: one call per note, shared by the whole class. Returns knowledge points in the rule-engine format.
export async function aiPoints(text) {
  const out = await chat([
    { role: 'system', content: 'You turn study material into knowledge points. Reply JSON: {"summary":[3-5 short sentences],"points":[{"term":"...","sentence":"one factual sentence from or faithful to the material that contains the term","keywords":["3-6 key words"]}]}. Max 10 points. Use only facts in the material.' },
    { role: 'user', content: text.slice(0, 12000) }
  ], true);
  const j = JSON.parse(out.replace(/^```json|```$/g, ''));
  const points = (j.points || []).filter(p => p.term && p.sentence && p.sentence.toLowerCase().includes(p.term.toLowerCase()))
    .map((p, i) => ({ id: `p${i}`, term: p.term, sentence: p.sentence, keywords: (p.keywords || []).slice(0, 6) }));
  if (points.length < 2) throw new Error('AI returned too few points');
  return { summary: j.summary || [], points };
}

// L2: feedback for "teach the NPC". Practice feedback only — never a grade.
export async function aiExplainFeedback(term, reference, answer) {
  const out = await chat([
    { role: 'system', content: 'You give friendly practice feedback to a learner explaining a concept. Reply JSON {"pass":true|false,"feedback":"max 2 sentences"}. Pass if the core idea is right. This is practice, not a grade.' },
    { role: 'user', content: `Concept: ${term}\nReference: ${reference}\nLearner: ${answer}` }
  ], true);
  return JSON.parse(out.replace(/^```json|```$/g, ''));
}

// L2: misconception monster. Why would a learner pick this wrong answer, and what rule stops it next time?
export async function aiMisconception({ term, sentence, prompt, picked, answer }) {
  const out = await chat([
    { role: 'system', content: 'A student answered a study question wrong. Diagnose the misconception behind their exact wrong answer. Reply JSON {"name":"2-3 word monster name that personifies the mistake, e.g. The Comfort Reader","why":"one sentence: the likely reasoning that led to this wrong answer, addressed to the student as you","rule":"one short rule to check next time, max 14 words","taunt":"what the monster says, playful, max 14 words, no insults"}. Ground everything in the source sentence. No new facts.' },
    { role: 'user', content: `Concept: ${term}\nSource: ${sentence}\nQuestion: ${prompt}\nStudent picked: ${picked}\nCorrect: ${answer}` }
  ], true);
  const j = JSON.parse(out.replace(/^```json|```$/g, ''));
  const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  if (!j.why || !j.rule) throw new Error('AI misconception incomplete');
  return { name: clip(j.name, 32), why: clip(j.why, 180), rule: clip(j.rule, 110), taunt: clip(j.taunt, 90) };
}

// L2: free-form NPC reply, grounded in the user's notes; stays in study/city topics.
export async function aiNpcReply(npc, memory, context, userText) {
  return chat([
    { role: 'system', content: `You are ${npc.name}, ${npc.role} in NoteCity, a study game. You are an AI character and say so if asked. Only talk about studying, the user's notes and city quests. No romance. If the user mentions self-harm or crisis, stop role-play and point them to local emergency services or 988 (US/CA). Keep replies under 60 words. What you remember about the user: ${memory}. Relevant notes: ${context}` },
    { role: 'user', content: userText }
  ]);
}
