// Note Twin: answers only from the owner's notes (retrieval, no generation) and always cites the source.
import { sentences, content, stem } from './nlp.js';

export function buildIndex(notes) {
  const rows = [];
  for (const n of notes) for (const s of sentences(n.text)) rows.push({ s, title: n.title, toks: new Set(content(s).map(stem)) });
  const df = new Map();
  rows.forEach(r => r.toks.forEach(t => df.set(t, (df.get(t) || 0) + 1)));
  return { rows, df, N: rows.length || 1 };
}

const QWORDS = new Set(['what', 'explain', 'define', 'describe', 'tell', 'does', 'how', 'why', 'whats', 'mean', 'meaning'].map(stem));

export function search(question, index, minScore = 1.2) {
  const q = content(question).map(stem).filter(t => !QWORDS.has(t));
  if (!q.length) return null;
  let best = null;
  for (const r of index.rows) {
    let sc = 0;
    for (const t of q) if (r.toks.has(t)) sc += Math.log(1 + index.N / index.df.get(t));
    // Definition-style sentences that start with a query word rank higher.
    if (sc && q.some(t => stem(r.s.split(' ')[0]) === t || stem(r.s.split(' ')[1] || '') === t)) sc *= 1.3;
    if (!best || sc > best.score) best = { score: sc, sentence: r.s, title: r.title };
  }
  return best && best.score >= minScore ? best : null;
}

export const twinAnswer = (question, notes) => (notes.length ? search(question, buildIndex(notes)) : null);

// Twin level grows with how much the owner has written.
export function twinLevel(notes) {
  const n = notes.reduce((a, x) => a + sentences(x.text).length, 0);
  return { level: 1 + Math.floor(Math.sqrt(n / 4)), facts: n };
}
