// Capture-first home: material in -> key ideas + questions -> play. Works without an account.
import { S, isPro, quota, isTeen } from './store.js';
import { esc, go, btn, card, bar } from './ui.js';
import { sceneOf } from './scenes.js';
import { mastery, buildingLevel, BUILDINGS, dueMonsters, bossState, level } from './game.js';

export const CAPTURES = [
  ['rec', 'fa-microphone', 'Record a talk', 'Lecture, briefing, training session'],
  ['photo', 'fa-camera', 'Snap a page', 'Paper notes, worksheet, textbook'],
  ['doc', 'fa-file-text-o', 'Bring in a document', 'PDF, chapter, handbook, long text'],
  ['link', 'fa-link', 'Paste captions', 'Video or meeting transcript']
];

export function startCapture(tab) {
  if (!S.profile) {
    sessionStorage.setItem('nc_next', `#/add?t=${tab}`);
    return go('#/onboard');
  }
  go(`#/add?t=${tab}`);
}

const capCard = (c, big) => `<button data-cap="${c[0]}" class="text-left bg-white border border-slate-100 shadow-sm rounded-2xl p-3 active:scale-95 transition">
  <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg"><i class="fa ${c[1]}"></i></div>
  <div class="mt-2 font-semibold text-sm">${c[2]}</div><div class="text-[11px] text-slate-500 leading-tight">${c[3]}</div></button>`;

export function viewHome(el) {
  if (!S.profile) return guestHome(el);
  const p = S.prog, sc = sceneOf(S.profile.mode), due = dueMonsters().length;
  const latest = S.notes.slice().reverse().slice(0, 3);
  el.innerHTML = `<div class="p-4 space-y-4">
    <div class="flex items-end justify-between">
      <div><div class="text-[11px] uppercase tracking-[0.16em] text-slate-400">${esc(sc.label)}</div><h1 class="text-xl font-bold mt-0.5">What did you sit through, ${esc(S.profile.name)}?</h1></div>
      <a href="#/me" class="text-xs bg-white border rounded-full px-3 py-1.5 shrink-0">${sc.emoji} ${esc(sc.group)}</a>
    </div>
    <div class="grid grid-cols-2 gap-2">${CAPTURES.map(c => capCard(c)).join('')}</div>
    <p class="text-[11px] text-slate-400">Text stays in this browser. Only record or scan material you have the right to use, with everyone's permission.</p>
    ${due ? `<a href="#/monsters" class="block bg-rose-50 border border-rose-200 rounded-2xl p-3 text-sm">👾 <b>${due} mistake monster${due > 1 ? 's' : ''}</b> awake from your notes — catch them in 2 minutes.</a>` : ''}
    <div class="flex items-center justify-between"><h2 class="font-bold">Play now</h2><a href="#/play" class="text-xs text-indigo-600">All games →</a></div>
    <div class="grid grid-cols-4 gap-2 text-center">
      ${quick('⚡', 'Swipe', '#/swipe')}${quick('🕵️', 'Imposter', '#/imposter')}${quick('🧩', 'Daily', '#/daily')}${quick('🦹', 'Boss', '#/boss')}
    </div>
    <div class="flex items-center justify-between"><h2 class="font-bold">Your notes</h2><a href="#/notes" class="text-xs text-indigo-600">Library →</a></div>
    ${latest.map(row).join('') || card(`<p class="text-sm text-slate-500">No notes yet. Tap a capture card above — your first note becomes a quest in under a minute.</p>`)}
    <div class="grid grid-cols-3 gap-2 text-center text-sm">
      ${card(`<div>🔥 ${p.streak}</div><div class="text-[10px] text-slate-500">streak</div>`, 'p-2')}
      ${card(`<div>Lv ${level(p.xp)}</div><div class="text-[10px] text-slate-500">${p.xp} XP</div>`, 'p-2')}
      ${card(`<div>🪙 ${p.coins}</div><div class="text-[10px] text-slate-500">coins</div>`, 'p-2')}
    </div>
    <a href="#/world" class="block text-center text-xs text-slate-500 py-2">✦ Visit your world · ${bossState().fighters} ${sc.unit} studying today →</a>
  </div>`;
  el.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => startCapture(b.dataset.cap));
}

const SOURCE = { rec: '🎙 recording', photo: '📷 photo', doc: '📄 document', link: '🔗 captions' };
export const sourceChip = n => `<span class="nc-chip">${SOURCE[n.source] || '📄 material'}</span>`;

const quick = (icon, label, href) => `<a href="${href}" class="bg-white border rounded-2xl py-2 shadow-sm"><div class="text-2xl">${icon}</div><div class="text-[11px] font-semibold">${label}</div></a>`;

function row(n) {
  const m = mastery(n);
  return `<a href="#/note/${n.id}" class="flex items-center gap-3 bg-white border border-slate-100 rounded-2xl p-3 shadow-sm">
    <span class="text-3xl">${BUILDINGS[buildingLevel(n) - 1]}</span>
    <span class="flex-1 min-w-0"><span class="block text-sm font-semibold truncate">${esc(n.title)}</span>
    <span class="block text-[11px] text-slate-500">${sourceChip(n)} ${n.points.length} ideas · ${n.questions.length} puzzles</span>
    <span class="mt-1 block">${bar(m, 'bg-emerald-500', 'h-1')}</span></span>
    <span class="text-xs text-slate-400">${m}%</span></a>`;
}

function guestHome(el) {
  el.innerHTML = `<div class="p-5 space-y-4">
    <div class="pt-3">
      <div class="text-[11px] uppercase tracking-[0.18em] text-slate-400">Study material, playable</div>
      <h1 class="text-[28px] leading-[1.15] font-black mt-1">Bring in what you<br>sat through today.</h1>
      <p class="text-sm text-slate-600 mt-2 max-w-sm">A lecture, a packed page, a policy briefing, a safety induction. NoteCity pulls out the key ideas, builds a puzzle set, and turns every mistake into a monster you have to catch.</p>
    </div>
    ${card(`<div class="grid grid-cols-2 gap-2">${CAPTURES.map(c => capCard(c)).join('')}</div>
      <div class="mt-3">${btn('Play the sample first <i class="fa fa-arrow-right ml-1"></i>', 'data-try', 'w-full bg-indigo-600 text-white')}</div>`)}
    <div class="grid grid-cols-3 gap-2 text-center">
      <div class="bg-white/70 border border-slate-200 rounded-2xl p-2"><div class="text-lg">📄</div><div class="text-[11px] text-slate-600 leading-tight mt-1">Material in<br><b>any format</b></div></div>
      <div class="bg-white/70 border border-slate-200 rounded-2xl p-2"><div class="text-lg">👾</div><div class="text-[11px] text-slate-600 leading-tight mt-1">Mistakes become<br><b>monsters</b></div></div>
      <div class="bg-white/70 border border-slate-200 rounded-2xl p-2"><div class="text-lg">📚</div><div class="text-[11px] text-slate-600 leading-tight mt-1">Circles by<br><b>exam, not city</b></div></div>
    </div>
    <div class="bg-[#fffdf8] border border-slate-200 rounded-2xl p-4 text-sm text-slate-600">
      <div class="display font-bold text-slate-900 mb-1">Why this isn't a note-taker</div>
      <p>Other apps stop when the summary is written. Here the summary is the <i>start</i>: your material becomes a place with rooms to clear, a daily run and classmates to race — so recall happens by playing, not by re-reading.</p>
    </div>
    ${card(`<div class="text-xs text-slate-500"><b class="text-slate-700 text-sm">How it works</b>
      <div class="mt-2 flex items-center gap-1.5 whitespace-nowrap overflow-hidden"><span>1️⃣ Bring material</span><span class="text-slate-300">→</span><span>2️⃣ Key ideas + puzzles</span><span class="text-slate-300">→</span><span>3️⃣ Play &amp; catch</span></div>
      <div class="mt-2">Text is processed in your browser; nothing is uploaded. Ages 13+. Companies, agencies and community classes can use the same flow — those modes are 18+.</div></div>`)}
    <p class="text-center text-[11px] text-slate-400">No account needed for the sample</p></div>`;
  el.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { sessionStorage.setItem('nc_next', `#/add?t=${b.dataset.cap}`); go('#/onboard'); });
  el.querySelector('[data-try]').onclick = () => { sessionStorage.setItem('nc_next', '#/add?t=sample'); go('#/onboard'); };
}

// Notes library: every material the user brought in, grouped by what it is for.
export function viewNotes(el) {
  const sc = sceneOf(S.profile.mode);
  el.innerHTML = `<div class="p-4 space-y-4">
    <div class="flex items-center justify-between"><h1 class="text-xl font-bold">Notes &amp; quests</h1>
      ${btn('<i class="fa fa-plus mr-1"></i> New material', 'data-new')}</div>
    <p class="text-xs text-slate-500">${S.notes.length} notes · ${S.notes.reduce((a, n) => a + n.questions.length, 0)} questions · ${isPro() ? 'Pro (unlimited)' : `free this week: ${Math.max(0, quota('rec'))} recordings, ${Math.max(0, quota('photo'))} scans, ${Math.max(0, quota('doc'))} docs`}</p>
    ${S.notes.length ? S.notes.slice().reverse().map(noteCard).join('') : card(`<p class="text-sm text-slate-500">Nothing here yet. Bring in your first ${esc(sc.speaker)} and NoteCity builds the rest.</p>${CAPTURES.slice(0, 3).map(c => btn(c[2], `data-cap="${c[0]}"`, 'bg-white border text-slate-700 mt-2 w-full')).join('')}`)}
    <p class="text-[11px] text-slate-400">Tip: you can mix sources — errors get an instant re-quiz, the rest feed your circles.</p>
  </div>`;
  el.querySelector('[data-new]').onclick = () => go('#/add');
  el.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => startCapture(b.dataset.cap));
}

function noteCard(n) {
  const m = mastery(n);
  return `<a href="#/note/${n.id}" class="block bg-white border border-slate-100 rounded-2xl p-3 shadow-sm">
    <div class="flex items-center gap-3"><span class="text-3xl">${BUILDINGS[buildingLevel(n) - 1]}</span>
      <div class="flex-1 min-w-0"><div class="font-semibold text-sm truncate">${esc(n.title)}</div>
        <div class="text-[11px] text-slate-500">${sourceChip(n)} ${n.points.length} key ideas · ${n.questions.length} puzzles · ${new Date(n.createdAt).toLocaleDateString()}</div></div>
      <span class="text-xs font-semibold text-emerald-600">${m}%</span></div>
    <div class="mt-2">${bar(m, 'bg-emerald-500', 'h-1')}</div></a>`;
}
