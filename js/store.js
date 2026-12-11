// Local-only persistence. Prototype keeps every byte in this browser (localStorage).
import { today } from './ui.js';

const KEY = 'notecity_v1';

const fresh = () => ({
  v: 1,
  profile: null,            // {name, region, age:'teen'|'adult', mode:'school'|'work'|'gov'|'community', dept, createdAt}
  circles: [],              // joined study circles (track ids), see scenes.js TRACKS
  plan: 'free',             // 'free' | 'pro' (demo, no real charge)
  usage: { week: '', rec: 0, photo: 0, doc: 0 },
  notes: [],                // {id, hash, title, district, source, text, summary, points, questions, createdAt, mastery:{}}
  prog: { xp: 0, coins: 0, streak: 0, lastDay: '', freezes: 2, freezeWeek: '', season: { id: '', xp: 0, claimed: [] }, decor: [] },
  monsters: [],             // {qid, noteId, term, name, emoji, stage, due, caught}
  tamed: [],
  npc: { aff: {}, weak: {}, events: [], chat: { day: '', n: 0 }, threads: {} },
  daily: {},                // date -> {answers:[bool]}
  likes: {},
  classChat: [],
  legends: [],              // user-submitted tips {text, public, at}
  boss: { week: '', dmg: 0 },
  weekStats: { id: '', answered: 0, correct: 0, tamed: 0 },
  letters: { week: '' },
  box: { day: '', left: 0, last: '', lastDay: '', met: {} },   // blind box: daily mystery study buddy
  settings: { ai: { on: false, mode: 'proxy', base: '', key: '', model: '', consent: false }, shareMemory: false },
  session: { day: '', minutes: 0 }
});

function load() {
  try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); }
  catch { return fresh(); }
}

export let S = load();
export const save = () => localStorage.setItem(KEY, JSON.stringify(S));
export function wipe() { localStorage.removeItem(KEY); S = fresh(); }

export const isTeen = () => S.profile?.age === 'teen';
export const isWork = () => S.profile?.mode === 'work';
export const isOrg = () => ['work', 'gov', 'community'].includes(S.profile?.mode);
// Pro comes from Paddle now (S.billing); S.plan stays for older local/demo state.
export const isPro = () => {
  if (S.plan === 'pro') return true;
  const b = S.billing;
  return !!b?.plan && (!b.until || b.until >= today());
};
export const isGuest = () => !!S.profile?.guest;

// Try first, fill in the form later: a restrictive (teen-level, no AI) local profile; onboarding upgrades it.
export function ensureGuest() {
  if (!S.profile && !sessionStorage.getItem('nc_blocked')) {
    S.profile = { name: 'Guest', region: 'OT', age: 'teen', mode: 'school', dept: '', guest: true, createdAt: Date.now() };
    save();
  }
  return !!S.profile;
}

// One rule for "the homepage is still the marketing landing page", shared by the router shell
// (canvas width, header, nav) and viewHome. Two copies of this condition drifted once already and
// rendered the landing page inside the phone-width app shell — keep it here and nowhere else.
// Guests always keep the marketing home — switching them to the compact app shell after one note
// made the page look like it reverted to an old version. Their notes stay reachable from Library and the Continue card.
export const isLanding = () => !S.profile || isGuest();
export const uid = () => Math.random().toString(36).slice(2, 10);

export function weekId(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text.trim().toLowerCase().replace(/\s+/g, ' ')));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Free plan weekly limits (paywall trigger). Pro = unlimited.
export const LIMITS = { rec: 2, photo: 10, doc: 3 };
export function quota(kind) {
  const w = weekId();
  if (S.usage.week !== w) S.usage = { week: w, rec: 0, photo: 0, doc: 0 };
  return isPro() ? Infinity : LIMITS[kind] - S.usage[kind];
}
export function useQuota(kind, n = 1) { quota(kind); S.usage[kind] += n; save(); }

// Structured NPC memory: small, human-readable, user-clearable.
export function remember(text) {
  S.npc.events.unshift({ text, at: today() });
  S.npc.events = S.npc.events.slice(0, 12);
  save();
}
export function markWeak(term, delta) {
  const w = S.npc.weak;
  w[term] = Math.max(0, (w[term] || 0) + delta);
  if (!w[term]) delete w[term];
}
export const weakest = (n = 3) => Object.entries(S.npc.weak).sort((a, b) => b[1] - a[1]).slice(0, n).map(e => e[0]);

export function exportData() {
  const safe = JSON.parse(JSON.stringify(S));
  if (safe.settings?.ai) safe.settings.ai.key = safe.settings.ai.key ? '(hidden)' : '';
  const blob = new Blob([JSON.stringify(safe, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `notecity-export-${today()}.json`; a.click();
}
