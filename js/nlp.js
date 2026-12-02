// Zero-cost rule engine: text -> sentences -> key terms -> knowledge points -> summary.
// Runs fully in the browser; no API calls.
import { DISTRICTS } from './data.js';

export const STOP = new Set(('a an the and or but if then of to in on at by for with from as is are was were be been being this that these those it its into than which who whom whose what when where why how can could should would may might will shall do does did not no yes so such also very more most less least each every any some all both either neither one two three first second there their they them he she his her we our you your i me my us has have had about after before during between through over under again further once only own same other out up down off just because while until use uses used using make makes made called often far many much like well must need needs per around within without whereas while however therefore thus way ways part parts form forms main known found takes take place happen happens held process stage stages gain lot lots thing things').split(' '));

export const norm = w => w.toLowerCase().replace(/[^a-z0-9+°]/g, '');
export const stem = w => norm(w).slice(0, 6);
export const words = s => (s.match(/[A-Za-z][A-Za-z0-9+\-']*|\d+°?[A-Za-z]?/g) || []);
const content = s => words(s).filter(w => !STOP.has(w.toLowerCase()) && w.length > 2);

export function sentences(text) {
  return text.replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/)
    .map(s => s.trim())
    .filter(s => s.length > 24 && words(s).length >= 5 && s.length < 400);
}

// Candidate terms: content unigrams, bigrams and trigrams; definition patterns get a boost.
export function keyTerms(text, limit = 14) {
  const sents = sentences(text);
  const score = new Map();
  const add = (t, v) => score.set(t, (score.get(t) || 0) + v);
  const DEF = /^(?:an?\s+|the\s+)?([A-Za-z][\w+\- ]{2,40}?)\s+(?:is|are|refers to|means|stands for|happens when|acts as)\s/i;
  for (const s of sents) {
    const ws = words(s);
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i], lw = w.toLowerCase();
      if (STOP.has(lw) || w.length < 3) continue;
      add(lw, 1 + (/[A-Z0-9]/.test(w.slice(1)) ? 1.5 : 0));
      const n1 = ws[i + 1], n2 = ws[i + 2];
      if (n1 && !STOP.has(n1.toLowerCase()) && n1.length > 2) {
        add(`${lw} ${n1.toLowerCase()}`, 1.6);
        if (n2 && !STOP.has(n2.toLowerCase()) && n2.length > 2) add(`${lw} ${n1.toLowerCase()} ${n2.toLowerCase()}`, 1.2);
      }
    }
    const m = s.match(DEF);
    if (m) {
      const t = m[1].toLowerCase().split(' ').filter(x => !STOP.has(x)).join(' ');
      if (t && t.split(' ').length <= 4) add(t, 4);
    }
  }
  // Phrases must repeat (or be a definition) to count; prefer longer phrase over its parts.
  const ranked = [...score.entries()]
    .filter(([t, v]) => (t.includes(' ') ? v >= 3 : v >= 1.5))
    .sort((a, b) => b[1] - a[1]);
  const out = [];
  for (const [t] of ranked) {
    if (out.some(o => o.includes(t) || t.includes(o))) continue;
    if (/^\d/.test(t)) continue;
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

const termRe = t => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
const hasTerm = (s, t) => termRe(t).test(s);

export function knowledgePoints(text, limit = 10) {
  const sents = sentences(text);
  const terms = keyTerms(text, limit + 4);
  const used = new Set();
  const pts = [];
  for (const term of terms) {
    const cands = sents.filter(s => hasTerm(s, term));
    if (!cands.length) continue;
    // Prefer a definition-like sentence that starts with the term and hasn't been used.
    const best = cands.find(s => !used.has(s) && s.toLowerCase().startsWith(term)) || cands.find(s => !used.has(s));
    if (!best) continue;
    used.add(best);
    const shown = best.match(termRe(term))[0];
    const kw = [...new Set(content(best).map(w => w.toLowerCase()).filter(w => !term.includes(w)))].slice(0, 6);
    pts.push({ id: `p${pts.length}`, term: shown, sentence: best, keywords: kw });
    if (pts.length >= limit) break;
  }
  return pts;
}

export function summarize(text, n = 5) {
  const sents = sentences(text);
  const terms = keyTerms(text, 20);
  const scored = sents.map((s, i) => ({ s, i, v: terms.reduce((a, t, r) => a + (hasTerm(s, t) ? 20 - r : 0), 0) / Math.sqrt(words(s).length) }));
  return scored.sort((a, b) => b.v - a.v).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.s);
}

export function detectDistrict(text, mode = 'school') {
  const list = DISTRICTS[mode];
  const low = text.toLowerCase();
  let best = list[list.length - 1], top = 0;
  for (const d of list) {
    const hits = d.words.reduce((a, w) => a + (low.split(w).length - 1), 0);
    if (hits > top) { top = hits; best = d; }
  }
  return best.id;
}

// Word-overlap scorer used for "Explain it to the NPC" and the Note Twin.
export function overlap(answer, keywords) {
  const got = new Set(content(answer).map(stem));
  const hit = keywords.filter(k => got.has(stem(k)));
  return { hit, miss: keywords.filter(k => !hit.includes(k)), ratio: keywords.length ? hit.length / Math.min(keywords.length, 5) : 0 };
}

export { hasTerm, content };
