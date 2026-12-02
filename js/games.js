// Quick games built from a note's knowledge points: Swipe (true/false rush) and Imposter (spot the swapped fact).
import { seeded, shuffle } from './ui.js';

const FALLBACK = ['inflation', 'osmosis', 'recursion', 'momentum', 'catalyst', 'diffusion'];
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const swap = (s, t, other) => {
  const r = s.replace(new RegExp(`\\b${escRe(t)}\\b`, 'i'), other);
  return r.charAt(0).toUpperCase() + r.slice(1);
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// One card per idea, plus a swapped (false) twin so even short notes give a full round.
export function swipeCards(note) {
  if (!note) return [];
  const terms = note.points.map(p => p.term);
  const rand = seeded('swipe' + note.id);
  const cards = [];
  note.points.forEach(p => {
    const other = shuffle(terms.filter(t => t !== p.term && !p.sentence.toLowerCase().includes(t.toLowerCase())).concat(FALLBACK), rand)[0];
    cards.push({ text: cap(p.sentence.trim()), ok: true, pointId: p.id });
    if (other) cards.push({ text: swap(p.sentence.trim(), p.term, other), ok: false, pointId: p.id });
  });
  return shuffle(cards, rand).slice(0, 40);
}

// 4 true statements + 1 with the key term replaced. Returns 3 rounds.
export function imposterRounds(note) {
  if (!note || note.points.length < 5) return [];
  const rand = seeded('imp' + note.id);
  const rounds = [];
  const pool = shuffle(note.points, rand);
  for (let r = 0; r < 3; r++) {
    const picks = shuffle(pool, rand).slice(0, 5);
    const culprit = Math.floor(rand() * 5);
    const victim = picks[culprit];
    const other = shuffle(pool.filter(p => p !== victim && !victim.sentence.toLowerCase().includes(p.term.toLowerCase())), rand)[0];
    if (!other) continue;
    const items = picks.map((p, i) => i === culprit
      ? { text: swap(p.sentence.trim(), p.term, other.term), ok: false, point: p }
      : { text: cap(p.sentence.trim()), ok: true, point: p });
    rounds.push({ id: `imp:${r}`, items, culprit });
  }
  return rounds;
}
