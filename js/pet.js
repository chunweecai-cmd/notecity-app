// Your adopted monster: five body stages driven by error rate. All state lives in this browser;
// the cloud only ever sees a level number so the leaderboard works and a cleared cache can't wipe you.
// No AI calls, no images generated — the look is CSS, so it costs nothing to run or to copy wrongly.
import { S, save, isTeen } from './store.js';
import { today } from './ui.js';

export const LEVELS = ['Blob', 'Chubby', 'Plump', 'Trim', 'Sleek'];
export const EN = ['Blob', 'Chubby', 'Plump', 'Trim', 'Sleek'];
export const BABY_DAYS = 7;          // 新手保护期：7 天内不会掉到"微胖"以下
export const FLOOR = 2;              // 保护期内的最低级别
export const SCORE_MIN = -100, SCORE_MAX = 100;

const fresh = () => ({ name: '', emoji: '👾', born: today(), score: 0, seen: {}, synced: '', exam: '', id: '' });
export function pet() {
  if (!S.pet) { S.pet = fresh(); }
  if (!S.pet.id) S.pet.id = Math.random().toString(36).slice(2, 10);
  return S.pet;
}
export const ageDays = () => Math.max(0, Math.round((new Date(today()) - new Date(pet().born)) / 864e5));
export const protectedNow = () => ageDays() < BABY_DAYS;

// Score → level. Wrong answers feed it junk food; correct answers on a trap it already has shrink it.
function levelOf(score) {
  const p = pet();
  if (score <= -60) return 0;
  if (score <= -25) return 1;
  if (score <= 5) return 2;
  if (score <= 35) return 3;
  return 4;
}
export function level() {
  const p = pet();
  const lv = levelOf(p.score);
  // 双保险：新手期最低"微胖"，之后最低"肥胖"——永远不会变成一坨看不清的东西。
  return protectedNow() ? Math.max(FLOOR, lv) : Math.max(0, lv);
}
export const label = (lv = level()) => LEVELS[lv];
export const labelEn = (lv = level()) => EN[lv];

// Feed one answer in. `revisit` = this question already had a monster (so a correct answer slims you).
export function feed(ok, revisit = false) {
  const p = pet();
  const d = today();
  if (!p.seen[d]) p.seen[d] = [0, 0];
  p.seen[d][ok ? 1 : 0] += 1;
  p.score = Math.max(SCORE_MIN, Math.min(SCORE_MAX, p.score + (ok ? (revisit ? 3 : 1) : -2)));
  // 只记最近 10 天，避免本地无限增长
  const days = Object.keys(p.seen).sort();
  if (days.length > 10) days.slice(0, days.length - 10).forEach(k => delete p.seen[k]);
  save();
  return level();
}

// 今日/本周错误率（给排名和分享卡用）
export function stats() {
  const p = pet();
  const days = Object.keys(p.seen).sort();
  const sum = ks => ks.reduce((a, k) => a + p.seen[k][0] + p.seen[k][1], 0);
  const wrong = ks => ks.reduce((a, k) => a + p.seen[k][0], 0);
  const last7 = days.slice(-7);
  const total = sum(last7);
  return { total, wrong: wrong(last7), rate: total ? Math.round(wrong(last7) / total * 100) : 0, days: last7.length };
}

export function setPetName(name) { const p = pet(); p.name = String(name || '').slice(0, 24); save(); }
export function setExam(tag) { const p = pet(); p.exam = String(tag || '').slice(0, 24); save(); }

// ---- cloud: only {id, name, exam, level, score}. No notes, no questions, no text. ----
export async function sync(force = false) {
  const p = pet();
  if (!p.name) return null;
  const stamp = today() + level();
  if (!force && p.synced === stamp) return null;
  try {
    await fetch('/api/pet', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, name: p.name, exam: p.exam, level: level(), score: p.score })
    });
    p.synced = stamp; save();
  } catch { /* offline is fine; next answer retries */ }
  return null;
}

export async function league() {
  const p = pet();
  try {
    const r = await fetch(`/api/pet?exam=${encodeURIComponent(p.exam || '')}&id=${encodeURIComponent(p.id)}`);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

// CSS body: width/roundness/colour all derive from the level, so no art assets and no image calls.
export function bodyCss(lv = level()) {
  const w = [86, 78, 70, 62, 54][lv];
  const h = [70, 74, 78, 76, 72][lv];
  const r = ['44% 44% 40% 40%', '46% 46% 42% 42%', '48% 48% 44% 44%', '50% 50% 46% 46%', '52% 52% 50% 50%'][lv];
  const bg = ['#94a3b8', '#a8b4c4', '#b9c6d6', '#c7d7ea', '#dbe9fb'][lv];
  return { width: w, height: h, borderRadius: r, background: bg };
}

// 同一个陷阱第二次答对：永久瘦一档，只算一次。这是把"记住了"变成看得见奖励的地方。
export function boost(qid) {
  const p = pet();
  p.boosted ||= {};
  if (p.boosted[qid]) return false;
  p.boosted[qid] = today();
  p.score = Math.min(SCORE_MAX, p.score + 6);
  save();
  return true;
}
