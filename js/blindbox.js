// Blind box: one mystery study buddy a day. Buddies are AI characters with a believable everyday life —
// clearly labelled AI, friendship only, and they chat through the same safe NPC engine as everyone else.
import { S, save, isPro } from './store.js';
import { esc, btn, card, avatar, aiBadge, modal, toast, today, seeded, pick } from './ui.js';
import { NPCS, befriend, affection } from './npc.js';

export const PEOPLE = {
  mei: { name: 'Mei Chen', emoji: '👩‍⚕️', bg: '#ffe4e6', rarity: 'common', from: '20 · Toronto',
    role: 'a second-year nursing student in Toronto who works night shifts at a pharmacy', stuck: 'drug dosages',
    life: ['Just finished a night shift. Coffee number three.', 'Clinical placement at 7am tomorrow — so nervous.', 'Made flashcards on the bus again. The driver knows me now.'],
    tips: ['Say the answer out loud before you flip the card. It sticks twice as well.', 'I do the hardest card first, while my brain is still fresh.'] },
  diego: { name: 'Diego Álvarez', emoji: '🧑‍💻', bg: '#e0f2fe', rarity: 'common', from: '24 · Austin',
    role: 'a junior data analyst in Austin taking an evening SQL course', stuck: 'JOINs',
    life: ['My manager asked for "a quick query". It was not quick.', 'Salsa class tonight, SQL homework after. Wish me luck.', 'Finally got a window function to work. Small win!'],
    tips: ['Explain it to a rubber duck. If you can\'t, you don\'t know it yet.', 'I write one tiny example for every rule. Rules alone never stick.'] },
  aisha: { name: 'Aisha Bello', emoji: '👩🏾‍⚖️', bg: '#fef3c7', rarity: 'common', from: '22 · London',
    role: 'a law student in London who runs the debate club', stuck: 'case names',
    life: ['Moot court on Friday. I\'ve rehearsed in the shower twice.', 'Library closed early, so I\'m in a café that\'s far too loud.', 'Won a debate yesterday! Lost my voice though.'],
    tips: ['Turn facts into a tiny story — who did what to whom. Names stick to stories.', 'Teach a friend for five minutes. Their questions show your gaps.'] },
  tom: { name: 'Tom Becker', emoji: '👷', bg: '#e2e8f0', rarity: 'common', from: '31 · Leeds',
    role: 'a warehouse supervisor in Leeds studying for a first-aid trainer certificate', stuck: 'the recovery position',
    life: ['Twelve-hour shift done. Twenty minutes of revision, then bed.', 'Practised CPR on the dummy at work. My knees are not happy.', 'My daughter quizzed me at dinner. She\'s tougher than the exam.'],
    tips: ['Short and daily beats long and weekly. Twenty minutes a night is my whole trick.', 'I stick the hardest step on a note by the kettle.'] },
  lucas: { name: 'Lucas Martin', emoji: '🧑‍🔧', bg: '#d1fae5', rarity: 'rare', from: '19 · Lyon',
    role: 'a first-year engineering student in Lyon who is behind in calculus', stuck: 'integrals',
    life: ['Calculus midterm in nine days. Panic level: medium.', 'Fixed my bike instead of studying. Productive procrastination?', 'Study group cancelled, so it\'s me and a whiteboard tonight.'],
    tips: ['Redo the examples with the book closed. Reading them isn\'t learning them.', 'Sleep before an exam, not instead of it. I learned that the hard way.'] },
  hana: { name: 'Hana Kim', emoji: '👩‍🏫', bg: '#ede9fe', rarity: 'rare', from: '27 · Seattle',
    role: 'a chemistry teacher in Seattle learning Spanish in the evenings', stuck: 'irregular verbs',
    life: ['Graded 60 lab reports today. Now my own homework. Irony.', 'Ordered tacos in Spanish and nobody switched to English. Huge.', 'My students asked how I study. I didn\'t have a good answer, ha.'],
    tips: ['Mistakes are data. I keep a list and quiz myself on it every Sunday.', 'Mix topics in one session — it feels harder but works better.'] },
  obi: { name: 'Obi Okafor', emoji: '👨🏿‍💼', bg: '#fde68a', rarity: 'legendary', from: '35 · Chicago',
    role: 'a dad of two switching careers into cybersecurity, studying at 5am before work', stuck: 'subnetting',
    life: ['5:02am. Coffee, one lab, then the school run.', 'Passed my practice exam with 78%! The real one is next month.', 'The kids drew me a "hacker" badge. It\'s taped to my monitor.'],
    tips: ['Same time, same place, every day. I stopped relying on motivation.', 'Guess before you check the answer. Guessing wakes your memory up.'] }
};
Object.assign(NPCS, PEOPLE); // chat via #/npc/<id> with the same safety rules

const RARITY = { common: ['Common', 'bg-slate-100 text-slate-600'], rare: ['Rare', 'bg-sky-100 text-sky-700'], legendary: ['Legendary', 'bg-amber-100 text-amber-700'] };
const WEIGHT = { common: 6, rare: 3, legendary: 1 };
const THANKS = ['Ooh, saving that!', 'That actually helps, thanks!', 'Okay, that\'s clever.', 'Writing that on my wall.'];

export const isMet = id => !!S.box?.met?.[id];
export const lifeToday = id => pick(PEOPLE[id].life, seeded(id + today()));
export function bond(id) {
  const a = affection(id);
  return a < 5 ? 'Just met' : a < 15 ? 'Acquaintance' : a < 30 ? 'Study buddy' : 'Close friend';
}

function boxesLeft() {
  if (S.box.day !== today()) { S.box.day = today(); S.box.left = isPro() ? 3 : 1; save(); }
  return S.box.left;
}

// Weighted draw by rarity; people you haven't met come first.
function draw() {
  const ids = Object.keys(PEOPLE), fresh = ids.filter(id => !isMet(id)), pool = fresh.length ? fresh : ids;
  let r = Math.random() * pool.reduce((a, id) => a + WEIGHT[PEOPLE[id].rarity], 0);
  return pool.find(id => (r -= WEIGHT[PEOPLE[id].rarity]) < 0) || pool[0];
}

function openBox() {
  const id = draw();
  S.box.left -= 1; S.box.last = id; S.box.lastDay = today();
  S.box.met[id] ||= { at: today(), tipDay: '' };
  befriend(id, 2);
  return id;
}

function reveal(id) {
  const p = PEOPLE[id], [rl, rc] = RARITY[p.rarity], note = S.notes[S.notes.length - 1];
  const act = 'rounded-2xl py-2.5 border bg-white';
  return `<div class="nc-pop bg-white rounded-3xl shadow-lg border border-slate-100 p-5 text-center">
    <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${rc}">${rl}</span>
    <div class="mx-auto mt-3 w-24 h-24 rounded-full flex items-center justify-center text-5xl" style="background:${p.bg}">${p.emoji}</div>
    <div class="text-xl font-black mt-2">${esc(p.name)}${aiBadge}</div><div class="text-xs text-slate-500">${esc(p.from)} · ${esc(bond(id))}</div>
    <p class="text-sm text-slate-700 mt-2">${esc(p.role[0].toUpperCase() + p.role.slice(1))}.</p>
    <div class="mt-3 text-sm bg-slate-50 rounded-2xl p-3 text-left">💬 “${esc(lifeToday(id))}”<div class="text-xs text-slate-500 mt-1">Stuck on: <b>${esc(p.stuck)}</b></div></div>
    <div class="grid grid-cols-3 gap-2 mt-4 text-xs font-semibold">
      <a href="#/npc/${id}" class="rounded-2xl py-2.5 bg-indigo-600 text-white"><i class="fa fa-comment block text-base"></i>Say hi</a>
      <button data-tip="${id}" class="${act}"><i class="fa fa-exchange block text-base"></i>Swap tips</button>
      ${note ? `<a href="#/quiz/duo/${note.id}" class="${act}"><i class="fa fa-bolt block text-base"></i>Study duel</a>` : `<a href="#/add" class="${act}"><i class="fa fa-plus block text-base"></i>Add notes</a>`}
    </div></div>`;
}

const buddyRow = id => `<div class="flex items-center gap-3 bg-white border border-slate-100 rounded-2xl p-3 shadow-sm">${avatar(PEOPLE[id], 'w-12 h-12 text-2xl')}
  <div class="flex-1 min-w-0"><div class="text-sm font-semibold">${esc(PEOPLE[id].name)} <span class="text-[10px] font-normal text-slate-400">${esc(bond(id))}</span></div>
  <div class="text-xs text-slate-500 truncate">“${esc(lifeToday(id))}”</div></div>
  <button data-tip="${id}" class="text-xs border rounded-full px-2 py-1">Tips</button><a href="#/npc/${id}" class="text-xs bg-indigo-600 text-white rounded-full px-3 py-1">Chat</a></div>`;

export function viewBox(el, opened) {
  const left = boxesLeft(), met = Object.keys(S.box.met).filter(id => PEOPLE[id]);
  const last = opened || (S.box.lastDay === today() && PEOPLE[S.box.last] ? S.box.last : '');
  el.innerHTML = `<div class="p-4 space-y-4">
    <div><h1 class="text-xl font-bold">🎁 Blind box</h1>
      <p class="text-sm text-slate-600">One box a day. Inside: a study buddy with their own life, goals and struggles. Chat, swap tips, duel on your notes.</p>
      <p class="text-[11px] text-slate-400 mt-1">Buddies are AI characters${aiBadge} — not real people. Friendship only.</p></div>
    ${last ? reveal(last) : ''}
    ${left > 0 ? `<button data-open class="w-full rounded-3xl p-6 text-white text-center bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400 shadow-lg active:scale-95 transition">
        <div class="text-7xl animate-bounce">🎁</div><div class="text-lg font-black mt-2">Tap to open</div><div class="text-xs text-white/85">${left} box${left > 1 ? 'es' : ''} left today</div></button>`
      : card(`<div class="text-center text-sm"><b>📦 Next box tomorrow</b>${isPro() ? '' : `<div class="text-xs text-slate-500 mt-1">Pro opens 3 boxes a day · <a href="#/pricing" class="text-indigo-600 underline">Go Pro</a></div>`}</div>`)}
    <h2 class="font-bold">Your buddies <span class="text-xs font-normal text-slate-400">${met.length}/${Object.keys(PEOPLE).length} met</span></h2>
    ${met.map(buddyRow).join('') || card('<p class="text-sm text-slate-500">Nobody yet — open your first box.</p>')}
  </div>`;
  const o = el.querySelector('[data-open]');
  if (o) o.onclick = () => { o.disabled = true; o.querySelector('div').classList.replace('animate-bounce', 'animate-ping'); setTimeout(() => viewBox(el, openBox()), 650); };
  el.querySelectorAll('[data-tip]').forEach(b => b.onclick = () => swapTips(b.dataset.tip, el));
}

// Swap tips once a day per buddy: their study habit for one key idea from your notes.
function swapTips(id, el) {
  const p = PEOPLE[id], first = p.name.split(' ')[0], m = S.box.met[id];
  if (m.tipDay === today()) return toast(`You already swapped with ${first} today`);
  const mine = pick(S.notes.flatMap(n => n.points));
  const { el: box, close } = modal(`<h3 class="font-bold">Swap tips with ${esc(first)}</h3>
    <div class="mt-3 text-sm bg-slate-50 rounded-2xl p-3">${p.emoji} “${esc(pick(p.tips))}”</div>
    ${mine ? `<div class="mt-3 text-xs text-slate-500">Send one key idea from your notes back:</div>
      <div class="mt-1 text-sm border rounded-2xl p-3"><b>${esc(mine.term)}</b> — ${esc(mine.sentence)}</div>
      <div class="mt-3">${btn('Send it', 'data-send', 'w-full bg-indigo-600 text-white')}</div>`
      : `<p class="mt-3 text-sm text-slate-500">Add a note first so you have something to share back.</p><a href="#/add" data-close class="block mt-2 text-sm text-indigo-600 font-semibold">Add material →</a>`}`);
  const s = box.querySelector('[data-send]');
  if (s) s.onclick = () => { m.tipDay = today(); befriend(id, 3); close(); toast(`${first}: "${pick(THANKS)}"`); viewBox(el); };
}
