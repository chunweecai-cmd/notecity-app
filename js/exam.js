// Exam countdown: one date turns "review someday" into "3 days left, 5 traps to beat".
// Monster returns are squeezed so every one comes back at least once before the exam.
import { S, save, isPro } from './store.js';
import { esc, modal, toast } from './ui.js';

const DAY = 864e5;
const iso = d => new Date(d).toISOString().slice(0, 10);

export function examDays() {
  if (!S.exam?.date) return null;
  const n = Math.ceil((new Date(S.exam.date + 'T09:00:00') - Date.now()) / DAY);
  if (n < 0) { S.exam = null; save(); return null; }
  return n;
}

// Cap a monster's next return to the exam eve, never sooner than tomorrow-ish.
export function examCap(due) {
  const n = examDays();
  if (n === null || n < 1) return due;
  const eve = new Date(S.exam.date + 'T09:00:00').getTime() - DAY;
  return Math.max(Math.min(due, eve), Math.min(due, Date.now() + DAY / 2));
}

function askDate() {
  const min = iso(Date.now() + DAY), max = iso(Date.now() + 180 * DAY);
  const m = modal(`<h3 class="font-bold text-sm mb-1">When is your exam?</h3>
    <p class="text-xs text-slate-500 mb-3">Your monsters will come back in time — every trap gets one more try before the big day.</p>
    <input id="exName" maxlength="40" placeholder="Which exam? e.g. Bio midterm" value="${esc(S.exam?.name || '')}" class="w-full border rounded-xl px-3 py-2 text-sm mb-2">
    <input id="exDate" type="date" min="${min}" max="${max}" value="${esc(S.exam?.date || '')}" class="w-full border rounded-xl px-3 py-2 text-sm">
    <div class="flex gap-2 mt-3"><button data-save class="flex-1 bg-indigo-600 text-white rounded-xl py-2 text-sm font-semibold">Start countdown</button>
    ${S.exam ? '<button data-clear class="px-3 rounded-xl border text-sm text-slate-500">Remove</button>' : ''}</div>`);
  m.el.querySelector('[data-save]').onclick = () => {
    const date = m.el.querySelector('#exDate').value;
    if (!date || date < min) return toast('Pick a date from tomorrow on');
    S.exam = { date, name: m.el.querySelector('#exName').value.trim().slice(0, 40) || 'Exam' };
    // Pull every monster's return in so nothing sleeps past the exam.
    S.monsters.forEach(x => { x.due = examCap(x.due); });
    save(); m.close();
    try { window.ncHit && window.ncHit('exam_set'); } catch {}
    location.reload();
  };
  const c = m.el.querySelector('[data-clear]');
  if (c) c.onclick = () => { S.exam = null; save(); m.close(); location.reload(); };
}

export function examCard() {
  const n = examDays(), left = S.monsters.length;
  if (n === null) return `<button data-exam class="w-full flex items-center gap-3 bg-white border border-dashed border-slate-300 rounded-2xl p-3 text-left">
    <span class="text-2xl">📅</span><span class="flex-1 text-sm"><b>Got an exam coming?</b><span class="block text-xs text-slate-500">Set the date — we'll line up every trap before it.</span></span><i class="fa fa-angle-right text-slate-400"></i></button>`;
  const final = n <= 2 && left;
  return `<div class="flex items-center gap-3 rounded-2xl p-3 ${n <= 3 ? 'bg-amber-50 border border-amber-200' : 'bg-white border border-slate-200'}">
    <span class="text-center leading-none"><b class="block text-2xl font-black">${n}</b><span class="text-[10px] text-slate-500">day${n === 1 ? '' : 's'}</span></span>
    <span class="flex-1 text-sm min-w-0"><b class="block truncate">${esc(S.exam.name)}${n === 0 ? ' is today — good luck!' : ''}</b>
      <span class="block text-xs text-slate-500">${left ? `${left} misconception${left > 1 ? 's' : ''} still untamed` : 'Every trap tamed — you\'re ready'}</span></span>
    ${final ? '<a href="#/boss" class="shrink-0 bg-rose-600 text-white text-xs font-bold rounded-xl px-3 py-2">Final Boss</a>' : '<button data-exam class="shrink-0 text-xs text-slate-400 underline">Edit</button>'}</div>
  ${!isPro() && n > 0 ? `<a href="#/pricing" class="block mt-2 rounded-2xl bg-slate-900 text-white p-3 text-sm"><b>${n} days to go.</b> Semester covers this whole exam season — unlimited quizzes and every trap back before the day. <span class="underline">US$39.99 once →</span></a>` : ''}`;
}

export const bindExam = el => el.querySelectorAll('[data-exam]').forEach(b => b.onclick = askDate);
