// Game rules: XP/levels, streak with free freezes, mistake monsters (spaced repetition),
// buildings, season pass, weekly class boss, simulated classmates. No AI calls.
import { S, save, weekId, markWeak, isTeen } from './store.js';
import { today, seeded, toast } from './ui.js';
import { CLASSMATES, SEASON_REWARDS } from './data.js';

export const level = xp => Math.floor(Math.sqrt(xp / 40)) + 1;
export const levelFloor = l => (l - 1) ** 2 * 40;

export function award(xp, coins = 0) {
  const before = level(S.prog.xp);
  S.prog.xp += xp; S.prog.coins += coins;
  const sid = seasonId();
  if (S.prog.season.id !== sid) S.prog.season = { id: sid, xp: 0, claimed: [] };
  S.prog.season.xp += xp;
  touchStreak();
  save();
  if (level(S.prog.xp) > before) toast(`🎉 Level up! You are now level ${level(S.prog.xp)}`);
}

// Streak: one study action per day. Missing a day uses a free freeze (2 max, +1 every week). No guilt pushes.
export function touchStreak() {
  const p = S.prog, t = today();
  const w = weekId();
  if (p.freezeWeek !== w) { p.freezeWeek = w; p.freezes = Math.min(2, p.freezes + 1); }
  if (p.lastDay === t) return;
  const gap = p.lastDay ? Math.round((new Date(t) - new Date(p.lastDay)) / 864e5) : 1;
  if (gap === 1) p.streak += 1;
  else if (gap === 2 && p.freezes > 0) { p.freezes -= 1; p.streak += 1; toast('🧊 A streak freeze kept your streak safe'); }
  else p.streak = 1;
  p.lastDay = t;
}

export function bumpWeek(field) {
  const w = weekId();
  if (S.weekStats.id !== w) S.weekStats = { id: w, answered: 0, correct: 0, tamed: 0 };
  S.weekStats[field] += 1;
}

// ---------- Mistake monsters (spaced repetition 0/1/3/7/14 days) ----------
const INTERVALS = [0, 1, 3, 7, 14];
const SUFFIX = ['saur', 'zilla', 'mon', 'gon', 'ling', 'pix', 'roo', 'bat'];
const EMOJI = ['👾', '🦖', '🐙', '🦑', '🐉', '🦂', '🐌', '🦇', '🐸', '🦔'];
const DAY = 864e5;

export function spawnMonster(q) {
  markWeak(q.term, 1);
  const m = S.monsters.find(x => x.qid === q.id);
  if (m) { m.stage = 0; m.due = Date.now(); return m; }
  const r = seeded(q.id);
  const root = q.term.replace(/[^A-Za-z]/g, '').slice(0, 6) || 'Quiz';
  const mon = { qid: q.id, noteId: q.noteId, term: q.term, name: root.charAt(0).toUpperCase() + root.slice(1).toLowerCase() + SUFFIX[Math.floor(r() * SUFFIX.length)], emoji: EMOJI[Math.floor(r() * EMOJI.length)], stage: 0, due: Date.now(), born: today() };
  S.monsters.push(mon);
  return mon;
}

// Correct answer on a monster's question: it moves one stage; after the last stage it is tamed into the bestiary.
export function hitMonster(qid) {
  const m = S.monsters.find(x => x.qid === qid);
  if (!m) return null;
  m.stage += 1;
  markWeak(m.term, -1);
  if (m.stage >= INTERVALS.length) {
    S.monsters = S.monsters.filter(x => x !== m);
    S.tamed.push({ name: m.name, emoji: m.emoji, term: m.term, at: today() });
    return { tamed: true, m };
  }
  m.due = Date.now() + INTERVALS[m.stage] * DAY;
  return { tamed: false, m };
}
export const dueMonsters = () => S.monsters.filter(m => m.due <= Date.now());
export const sleeping = m => Date.now() - m.due > 3 * DAY;   // overdue monsters just sleep — they never grow
export const nextReview = m => INTERVALS[m.stage] ?? 0;

// ---------- Mastery & buildings ----------
export function recordAnswer(note, q, ok) {
  if (!note) return;
  note.mastery ??= {};
  const v = note.mastery[q.pointId] || 0;
  note.mastery[q.pointId] = Math.max(0, Math.min(3, v + (ok ? 1 : -1)));
}
export function mastery(note) {
  if (!note?.points?.length) return 0;
  const sum = note.points.reduce((a, p) => a + (note.mastery?.[p.id] || 0), 0);
  return Math.round(sum / (note.points.length * 3) * 100);
}
export const buildingLevel = note => 1 + Math.floor(mastery(note) / 25);
export const BUILDINGS = ['🏚️', '🏠', '🏡', '🏢', '🏰'];

// ---------- Season pass (4-week seasons, cosmetic rewards only) ----------
export function seasonId(d = new Date()) {
  const start = new Date('2026-01-05');
  return 'S' + (Math.floor((d - start) / (28 * DAY)) + 1);
}
export const SEASON_STEP = 60;
export const seasonTier = () => Math.min(SEASON_REWARDS.length, Math.floor((S.prog.season?.xp || 0) / SEASON_STEP));

// ---------- Simulated classmates (prototype stand-in for real multiplayer) ----------
export function classmates(n = 8, salt = '') {
  const r = seeded(today() + salt);
  return CLASSMATES.slice(0, n).map((name, i) => ({
    name: isTeen() ? `Student #${i + 11}` : name,
    xp: Math.floor(r() * 420) + 40,
    acc: 0.55 + r() * 0.35,
    stuck: null
  })).sort((a, b) => b.xp - a.xp);
}

// Weekly class defense: shared boss HP. Classmates chip in deterministically over the week.
export const BOSS_HP = 2000;
export function bossState() {
  const w = weekId();
  if (S.boss.week !== w) { S.boss = { week: w, dmg: 0 }; save(); }
  const dayOfWeek = (new Date().getDay() + 6) % 7 + 1;
  const r = seeded(w);
  const classDmg = Math.floor(dayOfWeek * (150 + r() * 80));
  const hp = Math.max(0, BOSS_HP - classDmg - S.boss.dmg);
  return { hp, max: BOSS_HP, classDmg, mine: S.boss.dmg, fighters: 9 + Math.floor(r() * 14) };
}
export function hitBoss(n) { bossState(); S.boss.dmg += n; save(); }

// Ghost battle: replay a classmate's earlier run on the same questions.
export function ghostRun(name, qs) {
  const r = seeded(name + qs.map(q => q.id).join());
  const acc = 0.5 + r() * 0.35;
  return qs.map(() => r() < acc);
}
