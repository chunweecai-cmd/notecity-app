// NPCs: L0 template lines + structured memory. Zero-cost by default; optional L2 AI reply.
import { S, save, weakest, isTeen, isWork, isPro, remember } from './store.js';
import { seeded, pick, today } from './ui.js';
import { SEED_LEGENDS, DISTRICTS } from './data.js';
import { sceneOf, isOrgScene } from './scenes.js';
import { classmates, dueMonsters, bossState } from './game.js';
import { aiReady, aiNpcReply } from './ai.js';
import { twinAnswer } from './twin.js';

export const NPCS = {
  kiri: { name: 'Kiri the Qilin', role: 'your city guardian', emoji: '🦄', bg: '#ede9fe' },
  maya: { name: 'Dr. Maya', role: 'intern doctor at the Hospital Ward', emoji: '👩‍⚕️', bg: '#ffe4e6' },
  leo: { name: 'Leo', role: 'stall owner at Market Square', emoji: '🧑‍🍳', bg: '#fef3c7' },
  ada: { name: 'Ada', role: 'founder at Startup Park', emoji: '👩‍💻', bg: '#e0f2fe' },
  sam: { name: 'Sam', role: 'senior student who keeps the city legends', emoji: '🧑‍🎓', bg: '#d1fae5' },
  jo: { name: 'Coach Jo', role: 'onboarding mentor', emoji: '🧑‍🏫', bg: '#e0e7ff' },
  entropy: { name: 'Professor Entropy', role: 'the weekly villain', emoji: '🦹', bg: '#e2e8f0' }
};

const L = {
  brief: ['Good morning, {name}! {due} mistake monsters woke up overnight. Shall we catch them?', 'Morning, {name}. Yesterday you struggled with {weak}. Two minutes on it today and it\'s yours.', 'Rise and shine, {name}! Your {streak}-day streak is glowing. One quest keeps it alive.'],
  right: ['Exactly right! You just saved my day.', 'Yes! That\'s the one.', 'Nailed it — I\'m writing that down.', 'Perfect. You make this look easy.'],
  wrong: ['Hmm, not quite. I turned it into a monster so we can try again later.', 'Close! Let\'s catch this one tomorrow.', 'Not this time — but now we know what to train.'],
  hi: ['Hey {name}! Last time we talked about {event}. Ready for more?', 'Hi {name}! I still remember you were working on {weak}.', 'Welcome back, {name}! The city missed you.'],
  boundary: ['I\'m an AI character here to help you study, so I keep things to quests and notes. Want a quick quiz instead?'],
  fallback: ['I only know what\'s in your notes. Try "what is {term}?", "quiz me" or "what am I weak at?"', 'Not sure about that one! Ask me about {term}, or say "quiz me".'],
  idk: ['That\'s not in your notes, so I won\'t guess. Add a note about it and I\'ll learn it.']
};

const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
export function line(kind, vars = {}, rand = Math.random) {
  return fill(pick(L[kind], rand), { name: S.profile?.name || 'friend', weak: weakest(1)[0] || 'your newest note', streak: S.prog.streak, due: dueMonsters().length, ...vars });
}

export const scene = () => sceneOf(S.profile?.mode);
export const districtList = () => DISTRICTS[scene().districts];
export const districtNpc = id => NPCS[(districtList().find(d => d.id === id) || {}).npc || 'kiri'];
export const allTerms = () => S.notes.flatMap(n => n.points.map(p => p.term));
export const affection = id => S.npc.aff[id] || 0;
export const heartLevel = id => Math.min(5, Math.floor(affection(id) / 10));
export function befriend(id, n = 1) { S.npc.aff[id] = affection(id) + n; save(); }

// ---------- Crisis safety (SB 243-style protocol). Not emotion recognition: plain keyword safety check. ----------
const CRISIS = /\b(kill myself|suicid\w*|end my life|self[- ]?harm|hurt myself|want to die|don'?t want to (live|be alive))\b/i;
export const isCrisis = t => CRISIS.test(t);
export function crisisLines() {
  const r = S.profile?.region;
  const map = {
    US: 'Call or text 988 (Suicide & Crisis Lifeline), or 911 in an emergency.',
    CA: 'Call or text 988 (Suicide Crisis Helpline), or 911 in an emergency.',
    UK: 'Call Samaritans free on 116 123, or 999 in an emergency.',
    AU: 'Call Lifeline on 13 11 14, or 000 in an emergency.',
    EU: 'Call 112 for emergencies, or your national crisis line.'
  };
  return map[r] || 'Please contact your local emergency number or a crisis line near you.';
}

// ---------- NPC chat (L0 rules first, L2 AI only if configured and within quota) ----------
export const chatQuota = () => (isPro() ? 50 : 3);
function chatUsed() { if (S.npc.chat.day !== today()) S.npc.chat = { day: today(), n: 0 }; return S.npc.chat.n; }

export async function npcReply(id, text) {
  const npc = NPCS[id];
  const t = text.toLowerCase();
  if (isCrisis(text)) return { crisis: true, text: `I'm stepping out of the game for a moment. You matter, and talking to a real person can help right now.` };
  if (/\b(are you (real|human|a bot|an ai|ai))\b/.test(t)) return { text: `I'm an AI character in NoteCity, not a real person. I help you study with quests and your notes.` };
  if (/\b(love|date|dating|girlfriend|boyfriend|marry|kiss|crush)\b/.test(t)) return { text: line('boundary') };
  if (/^(hi|hello|hey|yo|good (morning|evening))\b/.test(t)) return { text: line('hi', { event: S.npc.events[0]?.text || 'your first quest' }) };
  if (/quiz|test me|question|challenge/.test(t)) return { text: 'Let\'s go! I picked questions from your notes.', action: S.notes[0] ? { label: 'Start quest', href: `#/quiz/dungeon/${S.notes[0].id}` } : { label: 'Add a note first', href: '#/add' } };
  if (/weak|struggl|what should i (study|review)|focus/.test(t)) {
    const w = weakest(3), d = dueMonsters().length;
    return { text: w.length ? `From what I remember, you find ${w.join(', ')} tricky. ${d} monsters are ready to catch.` : 'No weak spots yet — play a quest and I\'ll start tracking.', action: d ? { label: 'Catch monsters', href: '#/monsters' } : null };
  }
  if (/remember|know about me|memory/.test(t)) {
    const ev = S.npc.events.slice(0, 3).map(e => e.text).join('; ');
    return { text: ev ? `Here's what I remember: ${ev}. You can view or clear my memory in Me → Privacy.` : 'I don\'t remember anything about you yet.', action: { label: 'Memory settings', href: '#/privacy' } };
  }
  if (/legend|tip|advice|senior/.test(t)) return { text: `A legend from past students: "${pick(legends())}"` };
  const hit = twinAnswer(text, S.notes);
  if (hit) return { text: `From your note "${hit.title}": ${hit.sentence}`, source: hit.title };
  if (aiReady() && chatUsed() < chatQuota()) {
    S.npc.chat.n += 1; save();
    try {
      const mem = `weak: ${weakest(3).join(', ') || 'none'}; recent: ${S.npc.events.slice(0, 3).map(e => e.text).join('; ')}`;
      const ctx = S.notes.slice(0, 3).map(n => n.summary.join(' ')).join(' ').slice(0, 1500);
      return { text: await aiNpcReply(npc, mem, ctx, text), ai: true };
    } catch { /* fall through to template */ }
  }
  return { text: line('fallback', { term: pick(allTerms()) || 'your notes' }) };
}

// ---------- Legends (shared memory; opt-in, never for teens) ----------
export const legends = () => [...SEED_LEGENDS, ...S.legends.filter(l => l.public).map(l => l.text)];

// ---------- Daily NPC feed (L1 stand-in: built from class data + templates) ----------
// Real callout from your own trap journal (no simulated classmates).
function trapLine() {
  const m = S.monsters.filter(x => x.mis).sort((a, b) => (b.mis.repeats || 0) - (a.mis.repeats || 0))[0];
  if (!m) return 'No traps yet. Every wrong answer becomes a monster that explains why you fell for it.';
  return `${m.emoji} ${m.name} keeps catching you on "${m.term}". Dare a friend with it from the Monsters page.`;
}

export function feed() {
  const r = seeded('feed' + today());
  const terms = allTerms();
  const term = pick(terms, r) || 'the first chapter';
  const boss = bossState();
  const d = districtList()[0];
  const unit = scene().unit;
  const posts = [
    { npc: d.npc, text: `Tricky one in ${d.name} today: "${term}". Practice it before I quiz you!` },
    { npc: 'kiri', text: dueMonsters().length ? `${dueMonsters().length} mistake monsters are awake. Catch them while they're small!` : 'All monsters are asleep. Perfect day to add a new note.' },
    { npc: 'sam', text: `Legend of the day: "${pick(legends(), r)}"` },
    { npc: 'entropy', text: `Mwahaha! My weekly boss still has ${boss.hp} HP. Your mistakes are my army!` },
    { npc: isOrgScene(S.profile?.mode) ? 'jo' : 'ada', text: trapLine() }
  ];
  return posts.map((p, i) => ({ ...p, id: `${today()}-${i}`, likes: 0 }));
}

// ---------- Matchmaking: AI social -> real social ----------
export function matchSuggestion() {
  const term = weakest(1)[0] || pick(allTerms());
  if (!term) return null;
  return { term, mate: 'a friend' };
}

// ---------- Weekly letter from the guardian (L1 batch in production) ----------
export function weeklyLetter() {
  const w = S.weekStats || { answered: 0, correct: 0, tamed: 0 };
  const acc = w.answered ? Math.round(w.correct / w.answered * 100) : 0;
  const weak = weakest(2);
  return `Dear ${S.profile?.name || 'friend'},\n\nThis week you answered ${w.answered} questions (${acc}% correct) and tamed ${w.tamed} monsters. ${weak.length ? `I noticed ${weak.join(' and ')} kept tripping you up — let's visit them early next week.` : 'You had no weak spots this week. Impressive!'} Your streak is ${S.prog.streak} days.\n\nRest well, too. A good night's sleep is part of studying.\n\n— Kiri, your city guardian (an AI character)`;
}

export function logEvent(text) { if (!S.settings.memoryOff && (!isTeen() || !/[@\d]{6,}/.test(text))) remember(text); }
