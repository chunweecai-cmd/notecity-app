// Knowledge points -> 5 scene question types. Pure functions, no DOM.
// Types: tf (rumor), cloze (fill the gap), decide (pick the concept), debate (correct the NPC), explain (teach the NPC).
import { shuffle, seeded } from './ui.js';
import { hasTerm } from './nlp.js';

const FILLERS = ['osmosis', 'inflation', 'photosynthesis', 'recursion', 'diffusion', 'momentum', 'feudalism', 'catalyst'];
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blank = (s, t) => s.replace(new RegExp(`\\b${escRe(t)}\\b`, 'ig'), '_____');
const swap = (s, t, other) => {
  const r = s.replace(new RegExp(`\\b${escRe(t)}\\b`, 'i'), other);
  return r.charAt(0).toUpperCase() + r.slice(1);
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export function buildQuestions(noteId, points) {
  const rand = seeded(noteId);
  const terms = points.map(p => p.term);
  const qs = [];
  points.forEach((p, i) => {
    const pool = terms.filter(t => t !== p.term && !hasTerm(p.sentence, t));
    const distract = shuffle(pool.length >= 3 ? pool : [...pool, ...FILLERS], rand).slice(0, 3);
    const base = { noteId, pointId: p.id, term: p.term, source: p.sentence };
    const id = t => `${noteId}:${i}:${t}`;

    qs.push({ ...base, id: id('cloze'), type: 'cloze', prompt: blank(p.sentence, p.term),
      options: shuffle([p.term, ...distract], rand), answer: p.term });

    const truthy = rand() < 0.5 || !distract.length;
    qs.push({ ...base, id: id('tf'), type: 'tf', prompt: truthy ? p.sentence : swap(p.sentence, p.term, distract[0]),
      options: ['True', 'False'], answer: truthy ? 'True' : 'False' });

    qs.push({ ...base, id: id('decide'), type: 'decide',
      prompt: `Which concept matches this description? "${blank(p.sentence, p.term)}"`,
      options: shuffle([p.term, ...distract], rand), answer: p.term });

    if (distract[1]) {
      const wrong = swap(p.sentence, p.term, distract[1]);
      qs.push({ ...base, id: id('debate'), type: 'debate', prompt: wrong,
        options: shuffle([`You're wrong — it's ${p.term}, not ${distract[1]}.`, 'You\'re right, that\'s correct.', `You're wrong — it's ${distract[2] || distract[0]}.`], rand),
        answer: `You're wrong — it's ${p.term}, not ${distract[1]}.` });
    }

    qs.push({ ...base, id: id('explain'), type: 'explain', prompt: `Explain "${cap(p.term)}" in your own words.`,
      keywords: p.keywords, answer: p.sentence });
  });
  return qs;
}

// Scene wrappers: the same question reads like a request from an NPC living in the district.
export const SCENE = {
  tf: n => `${n} overheard this in the hallway. True or false?`,
  cloze: n => `${n}'s notes got smudged. Fill the missing word:`,
  decide: n => `${n} has to choose the right concept, fast:`,
  debate: n => `${n} insists on this. Help correct them:`,
  explain: n => `${n} doesn't get it. Teach them:`
};

// Dungeon = 3 rooms: minions (tf), elites (cloze/decide/debate), boss (explain).
// first = the visitor's very first run: 5 quick taps, no writing, so everyone reaches the hatch moment.
export function dungeon(questions, rand = Math.random, first = false) {
  const by = t => shuffle(questions.filter(q => q.type === t), rand);
  if (first) return [
    { room: 'Minions', icon: '👾', qs: by('tf').slice(0, 2) },
    { room: 'Elites', icon: '🦂', qs: shuffle([...by('cloze'), ...by('decide'), ...by('debate')], rand).slice(0, 3) }
  ].filter(r => r.qs.length);
  return [
    { room: 'Minions', icon: '👾', qs: by('tf').slice(0, 4) },
    { room: 'Elites', icon: '🦂', qs: shuffle([...by('cloze'), ...by('decide'), ...by('debate')], rand).slice(0, 4) },
    { room: 'Boss', icon: '🐲', qs: by('explain').slice(0, 1) }
  ].filter(r => r.qs.length);
}

// Objective (auto-gradable, shareable) questions only.
export const objective = qs => qs.filter(q => q.type !== 'explain');
