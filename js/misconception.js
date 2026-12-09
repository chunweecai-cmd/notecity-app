// Misconception monsters: every wrong answer is diagnosed — what you picked, why that trap works,
// and the one rule that stops it next time. Rules run instantly on-device for everyone;
// AI (adults with AI boost on) rewrites the diagnosis in the background.
import { S, save, isTeen, isPro } from './store.js';
import { today } from './ui.js';
import { aiReady, aiMisconception } from './ai.js';

export const FREE_AI_PER_DAY = 3;
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const short = (s, n = 60) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// On-device diagnosis by question type. Never invents facts: only uses the question and its source sentence.
export function diagnose(q, picked) {
  const p = String(picked || '').trim();
  const rule = `${cap(q.term)}: ${short(q.source, 100)}`;
  if (q.type === 'cloze' || q.type === 'decide') {
    return { name: `The ${cap(short(p, 18))} Mimic`, why: `You reached for "${short(p, 40)}" where the answer was "${q.term}" — the two feel alike but do different jobs.`,
      rule, taunt: `Psst… I look just like ${q.term}. Pick me again.` };
  }
  if (q.type === 'tf') {
    return p === 'True'
      ? { name: 'The Swapped Rumor', why: 'You trusted a sentence where one key word had been swapped — it sounded familiar, so it felt true.', rule: `Check the key word: it's ${q.term}.`, taunt: 'Sounds right, doesn\'t it? That\'s my trick.' }
      : { name: 'The Doubt Gremlin', why: 'This one was exactly right, but you doubted it. Familiar-but-true is still true.', rule, taunt: 'You\'ll second-guess the truth again. I know it.' };
  }
  if (q.type === 'debate') {
    return /right/i.test(p)
      ? { name: 'The Yes-Sayer', why: 'You agreed with a confident wrong claim. Confidence is not evidence.', rule, taunt: 'Say it with confidence and you\'ll agree with me.' }
      : { name: 'The Half-Fixer', why: 'You spotted the error but corrected it to the wrong concept.', rule, taunt: 'Close… but not the right swap.' };
  }
  // explain: missing key ideas
  const miss = (q.keywords || []).filter(k => !p.toLowerCase().includes(String(k).toLowerCase())).slice(0, 3);
  return { name: `The ${cap(short(q.term, 16))} Fog`, why: miss.length ? `Your explanation skipped: ${miss.join(', ')}.` : 'Your explanation missed the core idea.',
    rule, taunt: 'You know the word, but can you say what it means?' };
}

function aiQuotaLeft() {
  if (isPro()) return Infinity;
  const d = today();
  if (S.misAi?.day !== d) S.misAi = { day: d, n: 0 };
  return FREE_AI_PER_DAY - S.misAi.n;
}
export const canAiDiagnose = () => aiReady() && !isTeen() && aiQuotaLeft() > 0;

// Attach a diagnosis to a monster. Same trap twice = repeat counter, so the monster can call it out.
export function attach(mon, q, picked) {
  const p = String(picked || '').slice(0, 200);
  if (mon.mis && mon.mis.picked === p) {
    mon.mis.repeats = (mon.mis.repeats || 0) + 1;
    return mon.mis;
  }
  const d = diagnose(q, p);
  mon.mis = { picked: p, ...d, ai: false, repeats: 0, at: today() };
  mon.name = d.name;
  return mon.mis;
}

// Background AI rewrite. Resolves to the updated diagnosis, or null if AI was skipped/failed.
export async function enrich(mon, q) {
  if (!mon?.mis || mon.mis.ai || !canAiDiagnose()) return null;
  try {
    const r = await aiMisconception({ term: q.term, sentence: q.source, prompt: q.prompt, picked: mon.mis.picked, answer: q.answer });
    if (!isPro()) S.misAi.n += 1;
    Object.assign(mon.mis, r, { ai: true });
    if (r.name) mon.name = r.name;
    save();
    return mon.mis;
  } catch { return null; }
}
