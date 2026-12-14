// Capture-first home: material in -> key ideas + questions -> play. Works without an account.
import { examCard, bindExam } from './exam.js';
import { S, isPro, quota, isGuest, isLanding, ensureGuest } from './store.js';
import { SUBJECTS, subjectById } from './subjects.js';
import { makeNote } from './ingest.js';
import { esc, go, btn, card, bar, modal } from './ui.js';
import { sceneOf } from './scenes.js';
import { mastery, buildingLevel, BUILDINGS, dueMonsters, bossState, level } from './game.js';
import { petCard, wirePet } from './views-city.js';

export const CAPTURES = [
  ['rec', 'fa-microphone', 'Record a class', 'Talk in, notes out'],
  ['photo', 'fa-camera', 'Snap a page', 'Notes, worksheet, textbook'],
  ['doc', 'fa-file-pdf-o', 'Drop a PDF', 'Chapter, slides, handbook'],
  ['link', 'fa-youtube-play', 'YouTube to quiz', 'Paste any video transcript']
];
const SHORT = { rec: 'Record', photo: 'Snap', doc: 'PDF', link: 'YouTube' };
const TONE = { rec: 'from-rose-500 to-orange-400', photo: 'from-sky-500 to-blue-600', doc: 'from-emerald-500 to-teal-500', link: 'from-violet-500 to-fuchsia-500' };

// Trying beats reading: no form first. A restrictive guest profile is created; setup comes later.
export function startCapture(tab) {
  try { window.ncHit && window.ncHit('capture'); } catch {}
  if (!ensureGuest()) return go('#/onboard');
  // 免费额度用完：先给一次低价续养，而不是硬拦成一个付费墙。
  if (!isPro() && (S.notes || []).length >= 2) {
    const m = modal(`<div class="text-center"><div class="text-5xl mb-2">👾</div>
      <div class="font-bold">Your monster is already Lv ${Math.min(5, (S.notes || []).length + 1)}.</div>
      <p class="text-xs text-slate-500 mt-1">Keep feeding it for a week — US$2.99, one payment, no auto-renew.</p>
      <div class="mt-3 space-y-2">${btn('Keep my monster — $2.99 / 7 days', 'data-k', 'w-full bg-indigo-600 text-white')}
      <button data-skip class="w-full text-xs text-slate-500 underline">Not now</button></div></div>`);
    m.el.querySelector('[data-k]').onclick = () => { m.close(); go('#/pay'); };
    m.el.querySelector('[data-skip]').onclick = () => { m.close(); go(`#/add?t=${tab}`); };
    return;
  }
  go(`#/add?t=${tab}`);
}

const capCard = c => `<button data-cap="${c[0]}" class="relative overflow-hidden text-left rounded-3xl p-4 min-h-[148px] text-white shadow-lg bg-gradient-to-br ${TONE[c[0]]} hover:-translate-y-0.5 active:scale-95 transition">
  <span class="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center text-xl"><i class="fa ${c[1]}"></i></span>
  <span class="block mt-5 text-[17px] font-black leading-tight">${c[2]}</span><span class="block text-xs text-white/85 mt-0.5">${c[3]}</span>
  <i class="fa ${c[1]} absolute -right-4 -bottom-5 text-[110px] opacity-[.12]" aria-hidden="true"></i>
  <i class="fa fa-arrow-right absolute right-4 top-4 text-white/70" aria-hidden="true"></i></button>`;
const capGrid = () => `<div class="grid grid-cols-2 gap-3">${CAPTURES.map(capCard).join('')}</div>`;
const capRow = () => `<div class="grid grid-cols-4 gap-2">${CAPTURES.map(c => `<button data-cap="${c[0]}" class="bg-white border border-slate-200 rounded-2xl py-2 text-center active:scale-95 transition">
  <i class="fa ${c[1]} text-slate-500"></i><span class="block text-[10px] font-semibold mt-0.5">${SHORT[c[0]]}</span></button>`).join('')}</div>`;
const bindCaps = el => el.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => startCapture(b.dataset.cap));

/* ---------- guest landing: a 20-second playable demo, no form, no upload ---------- */
const DEMO_TEXT = `Most students reread their notes the night before a test. It feels productive, but rereading mostly builds familiarity, not recall. In one classic experiment, students who tested themselves on a passage remembered about 50% more a week later than students who read it four times. The effect grows when testing is spaced out: right away, then a day later, then three, seven and fourteen days. Each time you retrieve an answer, the memory gets easier to find.`;
const DEMO_POINTS = [
  ['Rereading ≠ recall', 'Familiarity feels like learning, but it is not retrieval.'],
  ['Self-testing wins', 'Tested students remembered ~50% more a week later.'],
  ['Spacing does the work', 'Reviews at 1 / 3 / 7 / 14 days keep it findable.']
];
const DEMO_Q = {
  prompt: 'Your test is in 7 days. According to the passage, what should you do tonight?',
  options: ['Reread the notes four times', 'Take a short quiz, then again tomorrow', 'Highlight the key sentences', 'Watch a video summary instead'],
  answer: 1
};
// One misconception per wrong option: the demo shows the real product — a monster that explains your exact trap.
const DEMO_MIS = {
  0: { emoji: '🐙', name: 'The Comfort Reader', taunt: 'Read me one more time. You\'ll feel ready.', why: 'Rereading feels productive because the page looks familiar — but familiar isn\'t the same as remembered.', rule: 'If you can\'t say it without looking, you don\'t know it yet.' },
  2: { emoji: '🖍️', name: 'The Highlighter Ghost', taunt: 'Color it in. That counts as studying, right?', why: 'Highlighting marks what matters, but your brain never has to pull it back out.', rule: 'Close the notes and answer from memory first.' },
  3: { emoji: '📺', name: 'The Passive Watcher', taunt: 'Just one more summary video…', why: 'A summary is still input. The test asks you for output.', rule: 'Quiz yourself before you review again.' }
};
let demoStep = 2, demoPick = null;   // 首屏直接给题：进来就在第 1 题，不用先看讲义
let autoOn = false, autoTimer = null, autoStarted = false;
const AUTO_DELAY = [1800, 1700, 2400, 0];
const stopAuto = () => { autoOn = false; clearTimeout(autoTimer); };

// What the visitor was promised decides the first words they read (set from ?ref= in index.html).
const REF = (() => { try { return sessionStorage.getItem('nc_ref') || ''; } catch { return ''; } })();
const HERO = {
  ytads: { h1: 'Answer one question. <span class="text-indigo-600">Feed your monster.</span>', sub: 'The one from the video: every wrong answer makes it fatter — every fix slims it down.', q: 'Pick an answer — see if your monster gets fatter.' },
  gads: { h1: 'Turn your notes into a <span class="text-indigo-600">quiz.</span>', sub: 'Paste a lecture, get questions in seconds — and every mistake comes back until you stop making it.', q: 'Try one question first — no sign-up.' }
}[REF] || null;

const MONSTER_LINE = [
  'This is where a lecture becomes a game.',
  'Key points first — from your material, not a generic deck.',
  (HERO && HERO.q) || 'One question. Getting it wrong is the point.',
  'Meet your monster. It comes back tomorrow.'
];

// A tiny character, drawn inline: egg → cracked → hatched. It carries the page's only real visual identity.
const monsterArt = () => {
  if (demoStep < 2) return `<svg viewBox="0 0 100 100" class="w-full h-full nc-wobble" aria-hidden="true">
    <ellipse cx="50" cy="78" rx="20" ry="4" fill="#e2d9cb" opacity=".5"/>
    <ellipse cx="50" cy="54" rx="25" ry="31" fill="#fffdf8" stroke="#cbbfae" stroke-width="2.5"/>
    <path d="M33 44 l8 6 -6 5 9 4" fill="none" stroke="#cbbfae" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="41" cy="54" r="1.6" fill="#9c8f7d"/><circle cx="59" cy="54" r="1.6" fill="#9c8f7d"/>
  </svg>`;
  return `<svg viewBox="0 0 100 100" class="w-full h-full nc-pop" aria-hidden="true">
    <path d="M50 6 l5 9 11-3 -3 11 9 5 -9 5 3 11 -11-3 -5 9 -5-9 -11 3 3-11 -9-5 9-5 -3-11 11 3z" fill="#f43f5e" opacity=".14"/>
    <ellipse cx="50" cy="85" rx="24" ry="4" fill="#e2d9cb" opacity=".45"/>
    <path d="M24 66 q0-27 26-27 t26 27 q0 15-26 15 t-26-15z" fill="#f43f5e"/>
    <path d="M30 42 l-6-9 11 3z" fill="#f43f5e"/><path d="M70 42 l6-9 -11 3z" fill="#f43f5e"/>
    <circle cx="40" cy="55" r="5.5" fill="#fffdf8"/><circle cx="60" cy="55" r="5.5" fill="#fffdf8"/>
    <circle cx="41" cy="56" r="2.4" fill="#241f1a"/><circle cx="61" cy="56" r="2.4" fill="#241f1a"/>
    <path d="M43 69 q7 6 14 0" stroke="#fffdf8" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  </svg>`;
};
const setDemo = (el, step) => {
  demoStep = step;
  try {
    if (step === 1 && !sessionStorage.getItem('nc_demo')) { sessionStorage.setItem('nc_demo', '1'); window.ncHit && window.ncHit('demo'); }
    if (step === 3 && demoPick !== null && !sessionStorage.getItem('nc_demo_done')) { sessionStorage.setItem('nc_demo_done', '1'); window.ncHit && window.ncHit('demo_done'); window.adEvent && window.adEvent('demo'); }
  } catch {}
  renderDemo(el);
};
const faq = (q, a) => `<details class="border border-slate-200 rounded-xl px-3 py-2"><summary class="cursor-pointer font-semibold text-[13px]">${q}</summary><p class="text-[12px] text-slate-600 mt-1 leading-relaxed">${a}</p></details>`;

function demoShell(inner, tag = 'Live demo · no sign-up') {
  return `<div class="bg-white border border-slate-200 rounded-3xl shadow-xl overflow-hidden">
    <div class="flex items-center gap-2 px-4 py-2.5 bg-[#fffdf8] border-b border-slate-200 text-[11px] text-slate-500">
      <span class="w-2 h-2 rounded-full bg-emerald-400"></span>${tag}<span class="ml-auto">20 sec</span></div>
    <div class="flex items-center gap-3 px-4 pt-3">
      <div class="w-14 h-14 shrink-0">${monsterArt()}</div>
      <p class="text-[11px] text-slate-500 leading-snug">${MONSTER_LINE[demoStep]}</p>
    </div>
    <div class="p-4 md:p-5">${inner}</div></div>`;
}
const lecture = (small = false) => `<div class="rounded-2xl bg-[#fffdf8] border border-slate-200 p-3 ${small ? 'max-h-24 overflow-hidden' : ''}">
  <div class="text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1">Psychology 101 · lecture excerpt</div>
  <p class="text-[12.5px] leading-relaxed text-slate-700">${DEMO_TEXT}</p></div>`;

function demoHtml() {
  if (demoStep === 0) return demoShell(`${lecture()}
    <button data-demo="extract" class="mt-3 w-full rounded-xl bg-slate-900 text-white font-bold py-3 text-sm active:scale-95 transition">Extract 3 key points</button>
    <p class="text-center text-[10px] text-slate-400 mt-2">A real note looks like this — built in about a second.</p>`);

  if (demoStep === 1) return demoShell(`
    ${lecture(true)}
    <div class="mt-3 space-y-2">${DEMO_POINTS.map(([t, d], i) => `<div class="nc-pop flex gap-2.5 items-start rounded-xl border border-emerald-200 bg-emerald-50 p-2.5" style="animation-delay:${i * 90}ms">
      <span class="text-emerald-600">✦</span><div><b class="text-[13px]">${t}</b><span class="block text-[11px] text-slate-600 leading-snug">${d}</span></div></div>`).join('')}</div>
    <button data-demo="quiz" class="mt-3 w-full rounded-xl bg-indigo-600 text-white font-bold py-3 text-sm active:scale-95 transition">Quiz me on this</button>`);

  if (demoStep === 2) return demoShell(`
    <div class="flex items-center justify-between mb-2"><span class="text-[10px] uppercase tracking-[0.16em] text-slate-400">Question 1 of 1</span>
      <span class="nc-tap text-[12px] font-bold text-indigo-600">👆 Tap an answer</span></div>
    <p class="font-semibold text-[15px] leading-snug">${DEMO_Q.prompt}</p>
    <div class="grid gap-2 mt-3">${DEMO_Q.options.map((o, k) => `<button data-pick="${k}" class="nc-opt text-left border-2 border-slate-200 hover:border-indigo-400 active:scale-[.98] rounded-xl px-3 py-3 min-h-[48px] text-[14px] bg-white transition" style="animation-delay:${k * 150}ms"><b class="text-indigo-600 mr-2">${'ABCD'[k]}</b>${o}</button>`).join('')}</div>`, 'Question · 1 of 1');

  const ok = demoPick === DEMO_Q.answer;
  const mis = DEMO_MIS[ok ? 0 : demoPick] || DEMO_MIS[0];
  return demoShell(`
    <div class="rounded-2xl p-3 ${ok ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}">
      <b class="text-sm">${ok ? '✅ Right — you dodged the trap most people fall for (A).' : '❌ Not quite. Let\'s see why you picked that.'}</b>
      <p class="text-[12px] mt-1 text-slate-600">${ok ? 'Here\'s the monster that catches everyone else:' : 'The answer was B: short quiz tonight, then again tomorrow.'}</p>
    </div>
    <div class="nc-pop mt-3 rounded-2xl border border-rose-200 bg-white p-3">
      <div class="flex items-center gap-3"><div class="text-4xl">${mis.emoji}</div>
        <div class="flex-1"><b class="text-sm text-rose-700">${mis.name}</b><div class="text-[11px] italic text-slate-500">“${mis.taunt}”</div></div></div>
      <div class="text-[12px] mt-2"><b>Why you fell for it:</b> ${mis.why}</div>
      <div class="text-[12px] mt-1"><b>Rule for next time:</b> ${mis.rule}</div>
      <div class="text-[11px] mt-2"><span class="nc-chip">back tomorrow</span> <span class="nc-chip">then 3 · 7 · 14 days</span></div>
    </div>
    <p class="text-[12px] text-slate-600 mt-3 leading-snug">That's NoteCity: <b>every mistake gets a name, a reason and a rule</b> — and it comes back to check you don't fall for it again.</p>
    <div class="mt-3 text-[11px] font-semibold text-slate-500">Get your own monster — pick a class (one tap, no notes needed):</div>
    <div class="mt-1.5 grid grid-cols-2 gap-2">${SUBJECTS.map(x => `<button data-subj="${x.id}" class="rounded-xl border-2 border-slate-900 bg-white font-bold py-2.5 text-sm active:scale-95 transition">${x.icon} ${x.label}</button>`).join('')}</div>
    <button data-demo="own" class="mt-2 w-full rounded-xl bg-slate-900 text-white font-bold py-3 text-sm active:scale-95 transition">Or use my own notes →</button>
    <button data-demo="again" class="mt-2 w-full text-[11px] text-slate-500 underline">Replay the demo</button>`, 'Demo complete');
}

function autoStep(el) {
  clearTimeout(autoTimer);
  // Never answer for the visitor (2026-12-14: auto-picking hid the question after 2.4s and sent fake
  // "Demo completed" conversions to Google Ads). Auto-play only walks the intro steps, then waits.
  if (!autoOn || demoStep >= 2) return stopAuto();
  autoTimer = setTimeout(() => {
    const box = el.querySelector('#demo');
    if (!box || !document.body.contains(box)) return stopAuto();
    setDemo(el, demoStep + 1);
  }, AUTO_DELAY[demoStep] || 1500);
}

function renderDemo(el) {
  const box = el.querySelector('#demo');
  if (!box) return;
  box.innerHTML = demoHtml();
  box.onpointerdown = stopAuto;
  // Funnel: the question was on screen / an answer was picked. Once per page load each.
  if (box.querySelector('[data-pick]') && !window.__ncSeen) { window.__ncSeen = 1; try { window.ncHit && window.ncHit('q_seen'); } catch {} }
  box.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    if (!window.__ncPick) { window.__ncPick = 1; try { window.ncHit && window.ncHit('q_pick'); } catch {} }
    demoPick = +b.dataset.pick; setDemo(el, 3);
  });
  box.querySelectorAll('[data-subj]').forEach(b => b.onclick = () => startSubject(b));
  box.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => {
    const a = b.dataset.demo;
    if (a === 'own') return startCapture('sample');
    if (a === 'again') { demoPick = null; return setDemo(el, 0); }
    setDemo(el, a === 'extract' ? 1 : 2);
  });
  if (autoOn) autoStep(el);
}

// One tap from the demo to a real note of their own, then straight into the first room of the run.
async function startSubject(b) {
  const sub = subjectById(b.dataset.subj);
  if (!sub) return;
  try { window.ncHit && window.ncHit('subj_pick'); } catch {}
  if (!ensureGuest()) return go('#/onboard');
  b.disabled = true; b.textContent = 'Building…';
  try {
    const { note } = await makeNote({ title: sub.title, text: sub.text, source: 'sample' });
    try { window.ncHit && window.ncHit('gen_ok'); } catch {}
    go(`#/quiz/dungeon/${note.id}`);
  } catch (e) {
    b.disabled = false; b.textContent = `${sub.icon} ${sub.label}`;
    go('#/add?t=sample');
  }
}

function stagesStrip() {
  const sizes = [[38,30],[34,31],[30,32],[26,31],[23,29]];
  const cols = ['#9aa7b8','#aebccb','#c2d0de','#d3e2f2','#e3efff'];
  const names = ['Blob','Chubby','Plump','Trim','Sleek'];
  return sizes.map(([w,h], i) => `<div class="flex flex-col items-center gap-0.5">
    <div style="width:${w}px;height:${h}px;border-radius:${i<2?'46% 46% 40% 40%':'52% 52% 50% 50%'};background:${cols[i]}" class="flex items-center justify-center">
      <span class="text-[9px]">••</span></div>
    <span class="text-[8px] text-slate-400">${names[i]}</span></div>`).join('');
}

function guestHome(el) {
  const perks = [['⏱️', '60 seconds', 'to a quiz from your own material'], ['👾', 'Wrong answers', 'return as monsters, not red ink'], ['🎯', '12 minutes', 'a day, not a 3-hour cram']];
  el.innerHTML = `<div class="p-4 md:p-8 space-y-6">
    <section class="flex flex-col md:grid md:grid-cols-[1.02fr_.98fr] md:gap-10 md:items-center">
      <div class="text-center md:text-left pt-2">
        <span class="nc-chip">Free while in beta · no sign-up · first 2 quizzes free</span>
        ${S.notes.length ? `<a href="#/note/${S.notes[S.notes.length - 1].id}" class="mt-2 block rounded-xl bg-slate-900 text-white text-sm font-bold px-4 py-2.5 text-center">Continue: ${esc(S.notes[S.notes.length - 1].title)} →</a>` : ''}
        <div class="flex md:justify-start justify-center items-end gap-2 mt-4" aria-hidden="true">
          <div class="nc-hero-mon">👾</div>
          <div class="text-left"><div class="text-[11px] uppercase tracking-widest text-slate-400">your monster</div>
          <div class="text-[13px] font-semibold text-rose-600">it just ate a wrong answer</div></div>
        </div>
        <h1 class="text-[30px] md:text-[42px] leading-[1.05] font-black mt-3">${HERO ? HERO.h1 : 'Your mistakes become <span class="text-indigo-600">monsters.</span><br class="hidden md:block"> Monsters become memory.'}</h1>
        <p class="text-[13px] text-slate-500 mt-2">${HERO ? HERO.sub : 'Paste a lecture → get a quiz → every mistake becomes a monster you feed and slim down.'}</p>
        <p class="text-[15px] text-slate-600 mt-3 max-w-md mx-auto md:mx-0">The study app that knows <b>why</b> you got it wrong. Paste a lecture — get a quiz, and every mistake becomes a monster that explains your trap and checks you don't fall for it again.</p>
        <div class="mt-4 max-w-md mx-auto md:mx-0 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
          <div class="text-[10px] uppercase tracking-widest text-slate-400 mb-1.5">Adopt one · feed it your mistakes</div>
          <div class="flex items-end justify-center gap-1.5">${stagesStrip()}</div>
          <div class="text-[11px] text-slate-500 mt-1 text-center">Wrong answer = junk food. Correction = it slims down. Five stages, forever yours.</div>
        </div>
        <form data-paste class="mt-4 max-w-md mx-auto md:mx-0 text-left">
          <textarea name="t" rows="3" maxlength="20000" class="w-full rounded-2xl border-2 border-slate-200 focus:border-indigo-400 bg-white p-3 text-[13px]" placeholder="Paste your lecture notes here — or tap “Use this sample” below."></textarea>
          <button class="mt-2 w-full rounded-xl bg-indigo-600 text-white font-bold py-3 text-sm">Turn it into a quiz →</button>
          <button type="button" data-fill class="mt-1.5 w-full text-[11px] text-slate-500 underline">Use this sample lecture</button>
        </form>
        <div class="flex flex-wrap gap-1.5 justify-center md:justify-start mt-3">
          ${['AP Psychology', 'IB Biology', 'Organic Chemistry', 'USMLE Step 1'].map(t => `<span class="nc-chip">${t}</span>`).join('')}
        </div>
        <div class="mt-4 grid grid-cols-2 gap-2 max-w-sm mx-auto md:mx-0 text-left">
          <div class="rounded-xl border border-slate-200 bg-white/70 px-3 py-2"><div class="text-[10px] text-slate-400">Reread 4×</div><div class="text-lg font-black">42%</div><div class="text-[10px] text-slate-500 leading-tight">remembered after a week</div></div>
          <div class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2"><div class="text-[10px] text-rose-500">Quiz once</div><div class="text-lg font-black text-rose-600">56%</div><div class="text-[10px] text-slate-500 leading-tight">same test, same week</div></div>
        </div>
        <p class="text-[10px] text-slate-400 mt-1">Roediger &amp; Karpicke, 2006 · the testing effect</p>
        <div class="hidden md:flex gap-2 mt-4">
          <button data-demo-start class="rounded-xl bg-slate-900 text-white font-bold px-5 py-3 text-sm">▶ Answer one question</button>
          <button data-cap="sample" class="rounded-xl border border-slate-300 bg-white font-semibold px-5 py-3 text-sm">Use my own notes</button>
        </div>
        <div class="mt-4 hidden md:block"><div class="text-[10px] uppercase tracking-widest text-slate-400 mb-1.5">or bring your own</div>${capRow()}</div>
        <p class="text-[11px] text-slate-500 mt-3">🔒 Notes stay on this device · AI is opt-in · Delete anytime</p>
      </div>
      <div id="demo" class="order-first md:order-none mb-4 md:mb-0 md:mt-0"></div>
      <div class="md:hidden mt-4 space-y-3">
        <button data-demo-start class="w-full rounded-xl bg-slate-900 text-white font-bold py-3.5 text-sm">▶ Answer one question</button>
        <div><div class="text-[10px] uppercase tracking-widest text-slate-400 mb-1.5 text-center">or bring your own</div>${capRow()}</div>
      </div>
    </section>

    <section class="grid gap-2 md:grid-cols-3">
      ${perks.map(([i, a, b]) => `<div class="flex items-center gap-3 md:block md:text-center py-2">
        <div class="text-2xl">${i}</div><div class="md:mt-1"><div class="text-[13px] font-bold leading-tight">${a}</div><div class="text-[11px] text-slate-500 leading-tight">${b}</div></div></div>`).join('')}
    </section>

    <section class="bg-white border border-slate-200 rounded-3xl p-4 md:p-6">
      <div class="text-[10px] uppercase tracking-[0.16em] text-slate-400">How a session works</div>
      <div class="mt-3 grid gap-3 md:grid-cols-3 text-sm">
        <div><b>1 · Bring material</b><p class="text-[12px] text-slate-500 mt-1">Record, snap, drop a PDF or paste a YouTube link. Nothing is uploaded to us by default.</p></div>
        <div><b>2 · Clear 3 rooms</b><p class="text-[12px] text-slate-500 mt-1">A swipe warm-up, then questions built from your own note — not a generic deck.</p></div>
        <div><b>3 · Hunt your mistakes</b><p class="text-[12px] text-slate-500 mt-1">Every wrong answer becomes a monster with a due date. Catch it, tame it, keep it.</p></div>
      </div>
    </section>

    <section class="bg-white border border-slate-200 rounded-3xl p-4 md:p-6">
      <h2 class="display font-bold text-lg">Questions</h2>
      <div class="mt-3 grid gap-2 md:grid-cols-2 text-sm">
        ${faq('Is it really free?', 'Yes while in beta. No account, no card. AI boost is optional and capped site-wide each day.')}
        ${faq('Does it work with a PDF or a YouTube video?', 'Yes. Drop a PDF, paste text, snap a page or paste a YouTube link — captions are cleaned into notes.')}
        ${faq('Where do my notes go?', 'They stay in this browser. Nothing is uploaded unless you switch AI boost on, and then only the text you submit is sent to the named provider.')}
        ${faq('What is a mistake monster?', 'Every wrong answer becomes a monster with a due date (1, 3, 7 and 14 days). Catch it five times and it is tamed; skip it and it just sleeps.')}
        ${faq('Can I use it with my class?', 'Share a challenge link — friends play without signing up. Class codes are on the roadmap.')}
        ${faq('Do I need to install anything?', 'No. Add it to your home screen if you want it to open like an app and work offline.')}
      </div>
    </section>

    <p class="text-center text-[11px] text-slate-400 pb-4">Notes stay in your browser · Ages 13+ · Built for AP, IB and university courses · <a href="terms.html" target="_blank" class="underline">Terms</a> · <a href="privacy.html" target="_blank" class="underline">Privacy</a></p>
  </div>`;
  // Re-entry lands straight on the first question: one click is all a visitor has to give.
  demoPick = null; demoStep = 2;
  autoOn = false; autoStarted = false; clearTimeout(autoTimer);
  renderDemo(el);
  // A visitor who tapped the instant (pre-JS) question gets its result right away — no second tap.
  if (typeof window.__ncEarlyPick === 'number') {
    const k = window.__ncEarlyPick; window.__ncEarlyPick = null;
    el.querySelector(`#demo [data-pick="${k}"]`)?.click();
  }
  bindCaps(el);
  // Paste-first: carry the text into the add page, which prefills it.
  const fill = el.querySelector('[data-fill]');
  if (fill) fill.onclick = () => { const pf0 = el.querySelector('[data-paste]'); if (pf0) { pf0.t.value = DEMO_TEXT; pf0.t.focus(); } };
  const pf = el.querySelector('[data-paste]');
  if (pf) pf.onsubmit = e => {
    e.preventDefault();
    const t = pf.t.value.trim();
    // 中文没有空格：按 CJK 字符计数，避免整段被算成 1 个词。
    const words = (t.match(/[一-鿿]/g) || []).length + t.replace(/[一-鿿]/g, ' ').split(/\s+/).filter(Boolean).length;
    if (words < 20) {
      pf.t.focus();
      pf.t.classList.add('border-rose-400');
      let hint = pf.querySelector('[data-hint]');
      if (!hint) {
        hint = document.createElement('p');
        hint.dataset.hint = '1';
        hint.className = 'text-[11px] text-rose-500 mt-1';
      }
      hint.textContent = words < 3 ? 'Paste a little more — a full paragraph works best.' : `Need a bit more text: ${words}/20 words.`;
      if (!hint.parentElement) pf.appendChild(hint);
      setTimeout(() => pf.t.classList.remove('border-rose-400'), 1600);
      return;
    }
    try { sessionStorage.setItem('nc_draft', t.slice(0, 20000)); } catch {}
    startCapture('doc');
  };
  // One click = one real question. No lecture to paste, no form — the fastest path to "oh, it knows me".
  el.querySelectorAll('[data-demo-start]').forEach(b => b.onclick = () => {
    stopAuto(); demoPick = null; setDemo(el, 2);
    el.querySelector('#demo')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // One silent pass the moment the card is on screen; any touch hands control over.
  const demoBox = el.querySelector('#demo');
  if (demoBox && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting) || autoStarted) return;
      autoStarted = true;
      autoOn = true;
      autoStep(el);
      io.disconnect();
    }, { threshold: 0.45 });
    io.observe(demoBox);
  }
}

/* ---------- signed-in home: one decision, one button ---------- */
export function viewHome(el) {
  if (isLanding()) return guestHome(el);
  const p = S.prog, sc = sceneOf(S.profile.mode), due = dueMonsters().length;
  const latest = S.notes.slice().reverse()[0];

  let today;
  if (due) {
    today = `<a href="#/monsters" class="block rounded-3xl p-4 text-white bg-gradient-to-br from-rose-500 to-rose-600 shadow-lg">
      <div class="text-[11px] uppercase tracking-[0.16em] text-white/75">Today</div>
      <div class="text-2xl font-black mt-0.5">${due} monster${due > 1 ? 's' : ''} awake</div>
      <p class="text-[12px] text-white/85 mt-1">Catch them before they get comfortable — about 2 minutes.</p>
      <span class="inline-block mt-3 bg-white text-rose-600 font-bold text-sm rounded-xl px-4 py-2">Catch them →</span></a>`;
  } else if (latest) {
    const m = mastery(latest);
    today = `<a href="#/note/${latest.id}" class="block rounded-3xl p-4 bg-white border border-slate-200 shadow-sm">
      <div class="text-[11px] uppercase tracking-[0.16em] text-slate-400">Today</div>
      <div class="flex items-center gap-3 mt-1">
        <span class="text-4xl">${BUILDINGS[buildingLevel(latest) - 1]}</span>
        <span class="flex-1 min-w-0"><b class="block text-sm truncate">${esc(latest.title)}</b>
          <span class="block text-[11px] text-slate-500">${m}% mastered · ${latest.questions.length} questions waiting</span>
          <span class="mt-1 block">${bar(m, 'bg-emerald-500', 'h-1')}</span></span></div>
      <span class="inline-block mt-3 bg-slate-900 text-white font-bold text-sm rounded-xl px-4 py-2">${m >= 80 ? 'Review again →' : 'Continue the run →'}</span></a>`;
  } else {
    today = `<div class="rounded-3xl p-4 bg-white border border-slate-200 shadow-sm">
      <div class="text-[11px] uppercase tracking-[0.16em] text-slate-400">Start here</div>
      <div class="text-xl font-black mt-0.5">Bring in one class</div>
      <p class="text-[12px] text-slate-500 mt-1">Record, snap or paste. Your first quiz is ready in under a minute.</p></div>`;
  }

  el.innerHTML = `<div class="p-4 space-y-4">
    <div class="flex items-end gap-2" aria-hidden="true">
      <div class="nc-hero-mon">👾</div>
      <div class="pb-1"><div class="text-[10px] uppercase tracking-widest text-slate-400">your monster</div>
      <div class="text-[12px] font-semibold text-rose-600">it just ate a wrong answer</div>
      <div class="flex items-end gap-1 mt-1">${stagesStrip()}</div></div>
    </div>
    <div class="flex items-end justify-between">
      <div><div class="text-[11px] uppercase tracking-[0.16em] text-slate-400">${isGuest() ? 'Guest · saved in this browser' : esc(sc.label)}</div>
        <h1 class="text-2xl font-black mt-0.5">${latest ? `Welcome back${isGuest() ? '' : ', ' + esc(S.profile.name)}` : `What are we learning today${isGuest() ? '' : ', ' + esc(S.profile.name)}?`}</h1></div>
      <a href="#/daily" class="shrink-0 text-[11px] font-semibold text-indigo-600">🧩 Daily</a>
    </div>
    ${today}
    ${petCard()}
    ${examCard()}
    <div>${capRow()}</div>
    ${isGuest() ? `<a href="#/onboard" class="flex items-center gap-3 bg-slate-900 text-white rounded-2xl p-3"><span class="text-2xl">✨</span><span class="flex-1 text-sm"><b>Keep your progress</b><span class="block text-xs text-white/70">20-second setup unlocks AI boost, streaks and your city</span></span><i class="fa fa-angle-right"></i></a>` : ''}

    <details class="bg-white border border-slate-200 rounded-2xl">
      <summary class="px-4 py-3 text-sm font-semibold cursor-pointer flex items-center justify-between">More to play <span class="text-slate-400 text-xs">${S.notes.length} note${S.notes.length === 1 ? '' : 's'}</span></summary>
      <div class="px-3 pb-3 space-y-2">
        <div class="grid grid-cols-4 gap-2 text-center">
          ${quick('⚡', 'Swipe', '#/swipe')}${quick('🕵️', 'Imposter', '#/imposter')}${quick('🦹', 'Boss', '#/boss')}${quick('🎁', 'Box', '#/box')}
        </div>
        <a href="#/notes" class="block text-center text-xs text-slate-500 py-1">Library · ${S.notes.length} notes →</a>
        <a href="#/world" class="block text-center text-xs text-slate-500 py-1">✦ Visit your world →</a>
      </div>
    </details>
  </div>`;
  bindCaps(el);
  bindExam(el);
  wirePet(el);
}

const SOURCE = { rec: '🎙 recording', photo: '📷 photo', doc: '📄 document', link: '🔗 captions' };
export const sourceChip = n => `<span class="nc-chip">${SOURCE[n.source] || '📄 material'}</span>`;

const quick = (icon, label, href) => `<a href="${href}" class="bg-white border border-slate-200 rounded-2xl py-2 shadow-sm"><div class="text-xl">${icon}</div><div class="text-[10px] font-semibold">${label}</div></a>`;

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
  bindCaps(el);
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
