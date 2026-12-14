// Play hub, quests (dungeon / duo / ghost), mistake monsters, daily puzzle, class boss, guest challenge links.
import { S, save, isPro } from './store.js';
import { sceneOf } from './scenes.js';
import { esc, go, btn, card, bar, today, seeded, shuffle, toast } from './ui.js';
import { DAILY } from './data.js';
import { dungeon, objective } from './questions.js';
import { runQuiz, teenSafeName } from './play.js';
import { NPCS, districtList, befriend } from './npc.js';
import { award, dueMonsters, sleeping, ghostRun, bossState } from './game.js';
import { decode, encode, emojiGrid, shareText, shareCard, appUrl } from './share.js';
import { openCheckout } from './paddle.js';

// C7: the hatch. Cosmetic only (nothing is sold by rarity) — the point is a small "what did I get?" moment.
const SKINS = [['Common', '👾', 'text-slate-500', 60], ['Rare', '🐙', 'text-sky-600', 25], ['Epic', '🐉', 'text-violet-600', 12], ['Legendary', '🦄', 'text-amber-500', 3]];
function hatchSkin(seed) {
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let r = h % 100;
  for (const sk of SKINS) { if (r < sk[3]) return sk; r -= sk[3]; }
  return SKINS[0];
}

// "I fell for this — can you?" One-question challenge carrying the trap the sender picked.
async function dareUrl(m) {
  const pool = S.notes.flatMap(n => n.questions);
  let q = pool.find(x => x.id === m.qid);
  if (q?.type === 'explain') q = pool.find(x => x.pointId === q.pointId && x.noteId === q.noteId && x.type === 'cloze') || q;
  if (!q || !q.options) return appUrl('/');
  const payload = await encode({ by: teenSafeName(), t: `Beat ${m.name}`,
    trap: { name: m.name, emoji: m.emoji, picked: m.mis?.picked || '', rule: m.mis?.rule || '' },
    qs: [{ ty: q.type, p: q.prompt, o: q.options, a: q.answer, s: q.source, te: q.term }] });
  return appUrl('/c/' + payload);
}

const back = (href, label) => `<a href="${href}" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> ${label}</a>`;
const tile = (icon, title, sub, href) => `<a href="${href}" class="bg-white border rounded-2xl p-4 flex items-center gap-3"><div class="text-3xl">${icon}</div><div><div class="font-semibold">${title}</div><div class="text-xs text-slate-500">${sub}</div></div></a>`;

// One-tap calendar file: the review schedule works even when the tab is closed.
const tomorrowMorning = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; };
function downloadIcs(title, date) {
  const dt = x => x.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const end = new Date(date.getTime() + 15 * 60000);
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NoteCity//EN', 'BEGIN:VEVENT',
    `UID:${Date.now()}@notecity`, `DTSTAMP:${dt(new Date())}`, `DTSTART:${dt(date)}`, `DTEND:${dt(end)}`,
    'SUMMARY:NoteCity — catch your monsters', `DESCRIPTION:${String(title).replace(/[\r\n]/g, ' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
  a.download = 'notecity-reminder.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function viewPlayHub(el) {
  const due = dueMonsters().length, b = bossState();
  el.innerHTML = `<div class="p-4 space-y-3"><h1 class="text-xl font-bold">Play</h1>
    ${tile('⚡', 'Swipe rush', '60 seconds · true or false · combo bonus', '#/swipe')}
    ${tile('🕵️', 'Find the imposter', 'One fact has been tampered with. Spot it.', '#/imposter')}
    ${tile('🧩', 'Daily puzzle', S.daily[today()] ? 'Done today — share your grid' : '5 questions · same for everyone today', '#/daily')}
    ${tile('👾', 'Mistake monsters', `${due} awake · ${S.tamed.length} tamed`, '#/monsters')}
    ${tile('🦹', `${sceneOf(S.profile?.mode).group === 'class' ? 'Class' : 'Team'} defense`, `Boss HP ${b.hp}/${b.max}`, '#/boss')}
    ${tile('🎟️', 'Season pass', 'Cosmetic rewards for playing', '#/season')}
    ${tile('🛠️', 'Decorate your city', `🪙 ${S.prog.coins} coins`, '#/shop')}
    ${tile('👥', 'Circles & challenge links', 'Study with friends — no sign-up to play', '#/social')}
    <h2 class="font-bold pt-2">Your notes</h2>
    ${S.notes.map(n => tile('⚔️', esc(n.title), `${n.questions.length} questions`, `#/note/${n.id}`)).join('') || card('<p class="text-sm">No notes yet. <a href="#/add" class="text-indigo-600">Add one</a> to unlock quests.</p>')}
  </div>`;
}

export function viewQuiz(el, mode, id) {
  const n = S.notes.find(x => x.id === id);
  if (!n) return go('#/');
  const d = districtList().find(x => x.id === n.district) || districtList()[4];
  try { window.ncHit && window.ncHit('quiz'); } catch {}
  const before = new Set(S.monsters.map(m => m.qid));
  // First run ever (no quiz played yet): short and tap-only.
  const first = mode === 'dungeon' && !S.pet?.rarity && !(S.monsters || []).length && !(S.tamed || []).length;
  const opts = { title: n.title, npcId: d.npc, mode, rooms: dungeon(n.questions, Math.random, first), first };
  if (mode === 'ghost') {
    const qs = shuffle(objective(n.questions)).slice(0, 6);
    // An honest bot pace-setter, not a fake classmate.
    const bot = 'Par Bot 🤖';
    opts.rooms = [{ room: 'Race', icon: '👻', qs }];
    opts.ghost = { name: bot, results: ghostRun(bot + id, qs) };
  }
  if (mode === 'duo') opts.title = `${n.title} · duo with ${NPCS[d.npc].name}`;
  opts.onDone = (res, box) => {
    if (mode === 'duo') { befriend(d.npc, 3); toast(`${NPCS[d.npc].name} likes questing with you ❤`); }
    const score = res.filter(Boolean).length;
    const born = S.monsters.filter(m => !before.has(m.qid));
    const firstDue = born.length ? new Date(Math.min(...born.map(m => m.due))) : null;
    const when = firstDue ? firstDue.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    // First run: hatch moment → paywall at peak emotion → challenge a friend. Later runs keep the classic card.
    if (opts.first && born.length) {
      const [rar, emo, col] = hatchSkin(id + born.length);
      try { S.pet ||= {}; S.pet.emoji = emo; S.pet.rarity = rar; save(); } catch {}
      try { window.ncHit && window.ncHit('hatch'); } catch {}
      const t = born.find(m => m.mis) || born[0];
      box.innerHTML = `<div class="w-full rounded-3xl border border-rose-200 bg-gradient-to-b from-rose-50 to-white p-4 text-center">
          <div class="nc-hatch text-6xl">🥚</div>
          <div class="nc-reveal hidden"><div class="text-6xl">${emo}</div>
            <div class="text-[11px] uppercase tracking-widest font-black ${col} mt-1">${rar} monster</div></div>
          <b class="block text-base mt-2">${born.length} mistake${born.length > 1 ? 's' : ''} just hatched</b>
          <p class="text-[12px] text-slate-600 mt-1">They come back ${when}, then in 3, 7 and 14 days — every correct answer slims them down.</p>
        </div>
        ${isPro() ? '' : `<div class="w-full rounded-3xl bg-slate-900 text-white p-4 text-left">
          <div class="text-[11px] uppercase tracking-widest text-white/60">Keep them from getting away</div>
          <b class="block text-lg mt-0.5">Unlock unlimited quizzes + reminders</b>
          <ul class="text-[12px] text-white/80 mt-1 space-y-0.5"><li>✓ Every lecture, PDF and video → quiz</li><li>✓ Your monsters return before the exam</li><li>✓ AI explains why you fell for each trap</li></ul>
          <button data-pay="annual" class="mt-3 w-full rounded-xl bg-emerald-400 text-slate-900 font-black py-3 text-sm active:scale-95 transition">Start 7 days free</button>
          <p class="text-[11px] text-white/60 mt-1 text-center">then US$69.99/year (US$5.83/mo) · cancel before day 7, pay nothing</p>
          <button data-pay="starter" class="mt-2 w-full rounded-xl border border-white/30 text-white font-bold py-2.5 text-sm">Just this week — US$2.99</button>
        </div>`}
        <form data-save class="w-full rounded-2xl border border-slate-200 bg-white p-3 text-left">
          <b class="text-sm">💌 Don't lose your monsters</b>
          <p class="text-[12px] text-slate-600 mt-0.5">They live in this browser. Add your email and we'll nudge you when they wake up.</p>
          <div class="flex gap-2 mt-2"><input name="e" type="email" required placeholder="you@school.edu" class="flex-1 min-w-0 border rounded-xl px-3 py-2.5 text-sm">
          <button class="rounded-xl bg-slate-900 text-white font-bold px-4 text-sm">Save</button></div>
          <p data-saved class="text-[12px] text-emerald-700 mt-1 hidden">Saved ✓ — see you when they wake up.</p>
        </form>
        <div class="w-full rounded-2xl border border-slate-200 bg-white p-3 text-left">
          <b class="text-sm">🔗 Dare a friend</b>
          <p class="text-[12px] text-slate-600 mt-0.5">Send the trap that caught you. They play free, no sign-up.</p>
          <button data-dare class="mt-2 w-full rounded-xl bg-indigo-600 text-white font-bold py-2.5 text-sm">Send the challenge</button>
        </div>
        <div class="flex flex-wrap gap-2 justify-center">${btn('See my monsters', 'data-mons', 'bg-white border text-slate-700')} ${btn('Back', 'data-back', 'bg-white border text-slate-700')}</div>`;
      setTimeout(() => { box.querySelector('.nc-hatch')?.classList.add('hidden'); box.querySelector('.nc-reveal')?.classList.remove('hidden'); }, 900);
      box.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => { try { window.ncHit && window.ncHit('pay_click'); } catch {} openCheckout(b.dataset.pay); });
      box.querySelector('[data-dare]').onclick = async () => {
        try { window.ncHit && window.ncHit('dare'); } catch {}
        const q = n.questions.find(x => x.id === t.qid);
        const payload = q ? await encode({ t: n.title, by: teenSafeName(), qs: [{ ty: q.type, p: q.prompt, o: q.options, a: q.answer, s: q.source, te: q.term }],
          trap: t.mis ? { name: t.mis.name, emoji: t.emoji, picked: t.mis.picked, rule: t.mis.rule } : null }) : null;
        shareText('I fell for this trap. Can you beat it?', payload ? appUrl('/c/' + payload) : appUrl('/'));
      };
      const sv = box.querySelector('[data-save]');
      sv.onsubmit = async e => {
        e.preventDefault();
        const email = sv.e.value.trim();
        let ref = ''; try { ref = sessionStorage.getItem('nc_ref') || ''; } catch {}
        try {
          const r = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, name: S.pet?.name || '', ref }) });
          if (!(await r.json()).ok) throw 0;
          try { window.ncHit && window.ncHit('email_ok'); } catch {}
          try { S.billing ||= {}; S.billing.email ||= email; save(); } catch {}
          sv.querySelector('[data-saved]').classList.remove('hidden'); sv.e.disabled = true;
        } catch { toast('Could not save — check the email and try again'); }
      };
      box.querySelector('[data-mons]').onclick = () => go('#/monsters');
      box.querySelector('[data-back]').onclick = () => go(`#/note/${id}`);
      return;
    }
    box.innerHTML = `${born.length ? `<div class="w-full rounded-2xl border border-rose-200 bg-rose-50 p-3 text-left">
        <b class="text-sm">🥚 ${born.length} monster${born.length > 1 ? 's' : ''} hatched</b>
        <p class="text-[12px] text-slate-600 mt-1">Due ${when}, then again in 3, 7 and 14 days. That is spaced repetition doing the work for you.</p>
        <div class="flex flex-wrap gap-2 mt-2">${btn('⏰ Add a reminder', 'data-ics', 'bg-white border text-slate-700')}${btn('See monsters', 'data-mons', 'bg-rose-600 text-white')}</div></div>`
      : `<div class="w-full rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-left text-sm"><b>Clean run — nothing hatched.</b><div class="text-[12px] text-slate-600 mt-1">Wrong answers are what feed your review schedule, so this one is already safe.</div></div>`}
      <div class="flex flex-wrap gap-2 justify-center">${btn('<i class="fa fa-share-alt mr-1"></i> Share', 'data-share')} ${btn('Again', 'data-again', 'bg-white border text-slate-700')} ${btn('Back', 'data-back', 'bg-white border text-slate-700')}</div>`;
    box.querySelector('[data-share]').onclick = () => shareText(`NoteCity · ${n.title}\n${emojiGrid(res)} ${score}/${res.length}`, appUrl('/'));
    box.querySelector('[data-again]').onclick = () => viewQuiz(el, mode, id);
    box.querySelector('[data-back]').onclick = () => go(`#/note/${id}`);
    const ics = box.querySelector('[data-ics]');
    if (ics) ics.onclick = () => { downloadIcs(n.title, firstDue || tomorrowMorning()); toast('Reminder downloaded — open it to add to your calendar'); };
    const mons = box.querySelector('[data-mons]');
    if (mons) mons.onclick = () => go('#/monsters');
  };
  runQuiz(el, opts);
}

const allQuestions = () => S.notes.flatMap(n => n.questions);

export function viewMonsters(el) {
  const due = dueMonsters(), later = S.monsters.filter(m => !due.includes(m));
  const row = m => `<div class="py-2 border-b last:border-0"><div class="flex items-center gap-3"><span class="text-3xl ${sleeping(m) ? 'opacity-50' : ''}">${m.emoji}</span><div class="flex-1 min-w-0"><div class="font-semibold text-sm">${esc(m.name)} ${sleeping(m) ? '💤' : ''}${m.mis?.repeats ? ` <span class="text-[10px] bg-rose-100 text-rose-700 px-1.5 rounded">same trap ×${m.mis.repeats + 1}</span>` : ''}</div><div class="text-[11px] text-slate-500">${esc(m.term)} · stage ${m.stage + 1}/5</div></div>
    <span class="text-[11px] text-slate-400">${m.due <= Date.now() ? 'awake' : `in ${Math.ceil((m.due - Date.now()) / 864e5)}d`}</span></div>
    ${m.mis ? `<div class="ml-11 mt-1 text-[11px] text-slate-600"><div><b>Trap:</b> you picked “${esc(m.mis.picked.slice(0, 50))}”. ${esc(m.mis.why)}</div><div class="mt-0.5"><b>Rule:</b> ${esc(m.mis.rule)}</div>
      <div class="flex gap-3 mt-1"><button data-mcard="${esc(m.qid)}" class="text-indigo-600 underline">Monster card</button><button data-mdare="${esc(m.qid)}" class="text-indigo-600 underline">Dare a friend</button></div></div>` : ''}</div>`;
  el.innerHTML = `<div class="p-4 space-y-4">${back('#/play', 'Play')}<h1 class="text-xl font-bold">Mistake monsters</h1>
    <p class="text-xs text-slate-500">Every wrong answer becomes a monster. Catch it 5 times over 2 weeks (spaced repetition) to tame it. Monsters you skip just fall asleep — they never get stronger.</p>
    ${card(`<div class="flex justify-between items-center mb-2"><b>Awake (${due.length})</b>${due.length ? btn('Catch them', 'data-catch') : ''}</div>${due.map(row).join('') || '<p class="text-sm text-slate-400">None awake. Nice!</p>'}`)}
    ${later.length ? card(`<b>Resting (${later.length})</b>${later.map(row).join('')}`) : ''}
    ${card(`<b>Bestiary (${S.tamed.length})</b><div class="flex flex-wrap gap-2 mt-2">${S.tamed.map(t => `<span title="${esc(t.term)} · tamed ${t.at}" class="text-3xl">${t.emoji}</span>`).join('') || '<span class="text-sm text-slate-400">Tame monsters to collect them here.</span>'}</div>`)}
  </div>`;
  const find = id => S.monsters.find(x => x.qid === id);
  el.querySelectorAll('[data-mcard]').forEach(x => x.onclick = async () => {
    const m = find(x.dataset.mcard); if (!m) return;
    try { window.ncHit && window.ncHit('card'); } catch {}
    shareCard({ title: m.name, big: m.emoji, sub: m.mis.taunt ? `“${m.mis.taunt}”` : `my mistake monster · ${m.term}`,
      lines: [`I fell for: ${m.mis.picked}`, `Rule: ${m.mis.rule}`], url: await dareUrl(m), emoji: '👾' });
  });
  el.querySelectorAll('[data-mdare]').forEach(x => x.onclick = async () => {
    const m = find(x.dataset.mdare); if (!m) return;
    try { window.ncHit && window.ncHit('dare'); } catch {}
    shareText(`I fell for this one on NoteCity 👾 Can you beat ${m.name}?`, await dareUrl(m));
  });
  const b = el.querySelector('[data-catch]');
  if (b) b.onclick = () => {
    const pool = allQuestions();
    // A monster born from an explain question is caught via its cloze twin; keep the monster's qid for taming.
    const fixed = due.slice(0, 8).map(m => {
      const q = pool.find(x => x.id === m.qid);
      const alt = q?.type === 'explain' && pool.find(x => x.pointId === q.pointId && x.noteId === q.noteId && x.type === 'cloze');
      return q && { ...(alt || q), id: m.qid };
    }).filter(Boolean);
    runQuiz(el, { title: 'Monster catch', npcId: 'kiri', mode: 'monsters', rooms: [{ room: 'Catch', icon: '🪤', qs: fixed }], onDone: (r, box) => { box.innerHTML = btn('Back to monsters', 'data-b'); box.querySelector('[data-b]').onclick = () => viewMonsters(el); } });
  };
}

function dailyQuestions(day = today()) {
  const r = seeded('daily' + day);
  return shuffle(DAILY, r).slice(0, 5).map(([p, o, a], i) => ({ id: `daily:${day}:${i}`, type: 'decide', prompt: p, options: o, answer: o[a], source: `${o[a]}`, term: o[a] }));
}
const dailyNo = () => Math.floor((new Date(today()) - new Date('2026-09-01')) / 864e5) + 1;
// Monster of the day: one classic study misconception for everyone, rotating by date (Wordle-style).
const DAY_MONS = [
  ['🐙', 'The Comfort Reader', 'Rereading feels like knowing. Read me once more…'],
  ['🦎', 'The Highlighter Mimic', 'Yellow means learned, right? Right?'],
  ['🐌', 'The Night-Before Crammer', 'Why start today when tomorrow-night you exists?'],
  ['🦚', 'The Confident Guesser', 'Sounds right, feels right — must be right.'],
  ['🐒', 'The Multitasker', 'Notes, phone and a show at once. Easy.'],
  ['🦉', 'The Word Swapper', 'Two terms that look alike are basically the same.']
];
const dayMon = () => DAY_MONS[(dailyNo() - 1) % DAY_MONS.length];
const tamedToday = res => res.filter(Boolean).length >= 4;

export function viewDaily(el) {
  const done = S.daily[today()], m = dayMon();
  const line = res => tamedToday(res) ? `${m[1]} is tamed for today ✨` : `${m[1]} got away — new monster tomorrow`;
  const share = res => {
    try { window.ncHit && window.ncHit('card'); } catch {}
    shareText(`NoteCity monster of the day #${dailyNo()}: ${m[0]} ${m[1]}\n${emojiGrid(res)} ${res.filter(Boolean).length}/5 — can you beat it?`, appUrl('/daily'));
  };
  if (done) {
    el.innerHTML = `<div class="p-5 text-center space-y-4">${back('#/play', 'Play')}<div class="text-6xl">${m[0]}</div><h1 class="text-xl font-bold">${esc(line(done.answers))}</h1>
      <p class="text-sm italic text-slate-500">“${esc(m[2])}”</p>
      <div class="text-3xl tracking-widest">${emojiGrid(done.answers)}</div><p class="text-sm text-slate-500">Daily #${dailyNo()} · come back tomorrow for a new monster.</p>${btn('<i class="fa fa-share-alt mr-1"></i> Share grid', 'data-s')}</div>`;
    el.querySelector('[data-s]').onclick = () => share(done.answers);
    return;
  }
  // 'guest' mode = no monsters from general-knowledge questions; XP is awarded once below. 4/5 tames today's monster.
  runQuiz(el, { title: `${m[0]} ${m[1]} · Daily #${dailyNo()}`, npcId: 'kiri', mode: 'guest', rooms: [{ room: 'Daily', icon: m[0], qs: dailyQuestions() }],
    onDone: (res, box) => {
      S.daily[today()] = { answers: res }; save(); award(15 + res.filter(Boolean).length * 5, 5);
      box.innerHTML = `<p class="text-sm font-semibold mb-2">${esc(line(res))}</p>` + btn('<i class="fa fa-share-alt mr-1"></i> Share grid', 'data-s');
      box.querySelector('[data-s]').onclick = () => share(res);
    } });
}

// Boss questions: your untamed traps first, then the rest of your notes.
function bossQuestions() {
  const pool = objective(allQuestions());
  const mine = S.monsters.map(m => pool.find(q => q.id === m.qid)).filter(Boolean);
  const rest = shuffle(pool.filter(q => !mine.includes(q)));
  return [...shuffle(mine), ...rest].slice(0, 5);
}

export function viewBoss(el) {
  const b = bossState();
  const traps = S.monsters.filter(m => m.mis).slice(0, 4);
  el.innerHTML = `<div class="p-4 space-y-4">${back('#/play', 'Play')}
    <div class="text-center"><div class="text-7xl">${b.hp ? '🦹' : '🏳️'}</div><h1 class="text-xl font-bold">Professor Entropy</h1><p class="text-xs text-slate-500">Your weekly boss · built from your own mistakes · resets Monday</p></div>
    ${bar(b.hp / b.max * 100, 'bg-rose-500', 'h-3')}<div class="text-center text-sm">${b.hp ? `${b.hp} / ${b.max} HP left · your damage ${b.mine}` : 'Defeated this week! 🎉'}</div>
    ${card(`<div class="font-semibold mb-1">The boss fights with your traps</div>${traps.map(m => `<div class="text-sm py-0.5">${m.emoji} ${esc(m.name)} <span class="text-[11px] text-slate-500">· ${esc(m.term)}</span></div>`).join('') || '<p class="text-sm text-slate-500">No traps yet — it will use questions from your notes.</p>'}`)}
    ${S.notes.length ? btn('⚔️ Attack (5 questions, 50 dmg each)', 'data-atk', 'w-full bg-rose-600 text-white') : card('<p class="text-sm">Add a note first — your notes are your weapons.</p>')}
  </div>`;
  const a = el.querySelector('[data-atk]');
  if (a) a.onclick = () => runQuiz(el, { title: 'Boss attack', npcId: 'entropy', mode: 'boss', rooms: [{ room: 'Boss', icon: '🦹', qs: bossQuestions() }],
    onDone: (r, box) => { box.innerHTML = btn('Back to boss', 'data-b'); box.querySelector('[data-b]').onclick = () => viewBoss(el); } });
}

// Guest challenge from a shared link: playable without an account; nothing is saved for the guest.
export async function viewChallenge(el, payload) {
  let c;
  try { c = await decode(payload); } catch { el.innerHTML = '<div class="p-6 text-center">This challenge link is broken. <a href="#/" class="text-indigo-600">Open NoteCity</a></div>'; return; }
  const qs = c.qs.map((q, i) => ({ id: `c:${i}`, type: q.ty, prompt: q.p, options: q.o, answer: q.a, source: q.s, term: q.te }));
  const t = c.trap;
  el.innerHTML = `<div class="p-5 space-y-4 text-center"><div class="text-6xl">${t ? esc(t.emoji) : '🏙️'}</div>
    <h1 class="text-xl font-bold">${t ? `${esc(c.by)} fell for ${esc(t.name)}. Can you beat it?` : `${esc(c.by)} challenged you!`}</h1><p class="text-sm text-slate-600">${t ? 'One question. Most people fall for the same trap.' : `“${esc(c.t)}” · ${qs.length} questions from real study notes`}</p>
    ${btn('Accept challenge', 'data-go', 'w-full bg-indigo-600 text-white')}<p class="text-[11px] text-slate-400">No sign-up needed. Content was auto-generated from a user's notes and may contain mistakes.</p></div>`;
  el.querySelector('[data-go]').onclick = () => runQuiz(el, { title: c.t, npcId: 'kiri', mode: 'guest', rooms: [{ room: 'Challenge', icon: '🔗', qs }],
    onDone: (res, box) => {
      const reveal = t ? `<div class="w-full rounded-2xl border border-amber-200 bg-amber-50 p-3 text-left text-[12px]">${res[0] ? `✅ You beat ${esc(t.name)}.` : `😈 You both fell for ${esc(t.name)}!`} ${esc(c.by)} picked <b>“${esc(t.picked.slice(0, 60))}”</b>.${t.rule ? `<div class="mt-1"><b>Rule:</b> ${esc(t.rule)}</div>` : ''}</div>` : '';
      box.innerHTML = `${reveal}${btn('<i class="fa fa-share-alt mr-1"></i> Send my score back', 'data-s')} ${btn('Find my own monsters — free', 'data-own', 'bg-emerald-600 text-white')}`;
      box.querySelector('[data-s]').onclick = () => shareText(`I took your NoteCity challenge "${c.t}": ${emojiGrid(res)} ${res.filter(Boolean).length}/${res.length}`, location.href);
      box.querySelector('[data-own]').onclick = () => go(S.profile ? '#/add' : '#/onboard');
    } });
}
