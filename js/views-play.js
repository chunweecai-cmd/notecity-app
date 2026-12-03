// Play hub, quests (dungeon / duo / ghost), mistake monsters, daily puzzle, class boss, guest challenge links.
import { S, save } from './store.js';
import { sceneOf } from './scenes.js';
import { esc, go, btn, card, bar, today, seeded, shuffle, toast } from './ui.js';
import { DAILY } from './data.js';
import { dungeon, objective } from './questions.js';
import { runQuiz } from './play.js';
import { NPCS, districtList, befriend } from './npc.js';
import { award, dueMonsters, sleeping, classmates, ghostRun, bossState } from './game.js';
import { decode, emojiGrid, shareText, appUrl } from './share.js';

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
  const opts = { title: n.title, npcId: d.npc, mode, rooms: dungeon(n.questions) };
  if (mode === 'ghost') {
    const qs = shuffle(objective(n.questions)).slice(0, 6);
    const mate = classmates(10, 'ghost' + id)[Math.floor(Math.random() * 6)];
    opts.rooms = [{ room: 'Race', icon: '👻', qs }];
    opts.ghost = { name: mate.name, results: ghostRun(mate.name, qs) };
  }
  if (mode === 'duo') opts.title = `${n.title} · duo with ${NPCS[d.npc].name}`;
  opts.onDone = (res, box) => {
    if (mode === 'duo') { befriend(d.npc, 3); toast(`${NPCS[d.npc].name} likes questing with you ❤`); }
    const score = res.filter(Boolean).length;
    const born = S.monsters.filter(m => !before.has(m.qid));
    const firstDue = born.length ? new Date(Math.min(...born.map(m => m.due))) : null;
    const when = firstDue ? firstDue.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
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
  const row = m => `<div class="flex items-center gap-3 py-2 border-b last:border-0"><span class="text-3xl ${sleeping(m) ? 'opacity-50' : ''}">${m.emoji}</span><div class="flex-1"><div class="font-semibold text-sm">${esc(m.name)} ${sleeping(m) ? '💤' : ''}</div><div class="text-[11px] text-slate-500">${esc(m.term)} · stage ${m.stage + 1}/5</div></div>
    <span class="text-[11px] text-slate-400">${m.due <= Date.now() ? 'awake' : `in ${Math.ceil((m.due - Date.now()) / 864e5)}d`}</span></div>`;
  el.innerHTML = `<div class="p-4 space-y-4">${back('#/play', 'Play')}<h1 class="text-xl font-bold">Mistake monsters</h1>
    <p class="text-xs text-slate-500">Every wrong answer becomes a monster. Catch it 5 times over 2 weeks (spaced repetition) to tame it. Monsters you skip just fall asleep — they never get stronger.</p>
    ${card(`<div class="flex justify-between items-center mb-2"><b>Awake (${due.length})</b>${due.length ? btn('Catch them', 'data-catch') : ''}</div>${due.map(row).join('') || '<p class="text-sm text-slate-400">None awake. Nice!</p>'}`)}
    ${later.length ? card(`<b>Resting (${later.length})</b>${later.map(row).join('')}`) : ''}
    ${card(`<b>Bestiary (${S.tamed.length})</b><div class="flex flex-wrap gap-2 mt-2">${S.tamed.map(t => `<span title="${esc(t.term)} · tamed ${t.at}" class="text-3xl">${t.emoji}</span>`).join('') || '<span class="text-sm text-slate-400">Tame monsters to collect them here.</span>'}</div>`)}
  </div>`;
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

export function viewDaily(el) {
  const done = S.daily[today()];
  const share = res => shareText(`NoteCity Daily #${dailyNo()} 🧩\n${emojiGrid(res)} ${res.filter(Boolean).length}/5`, appUrl('/daily'));
  if (done) {
    el.innerHTML = `<div class="p-5 text-center space-y-4">${back('#/play', 'Play')}<div class="text-5xl">🧩</div><h1 class="text-xl font-bold">Daily #${dailyNo()} done</h1>
      <div class="text-3xl tracking-widest">${emojiGrid(done.answers)}</div><p class="text-sm text-slate-500">Come back tomorrow for a new one.</p>${btn('<i class="fa fa-share-alt mr-1"></i> Share grid', 'data-s')}</div>`;
    el.querySelector('[data-s]').onclick = () => share(done.answers);
    return;
  }
  // 'guest' mode = no monsters from general-knowledge questions; XP is awarded once below.
  runQuiz(el, { title: `Daily puzzle #${dailyNo()}`, npcId: 'kiri', mode: 'guest', rooms: [{ room: 'Daily', icon: '🧩', qs: dailyQuestions() }],
    onDone: (res, box) => {
      S.daily[today()] = { answers: res }; save(); award(15 + res.filter(Boolean).length * 5, 5);
      box.innerHTML = btn('<i class="fa fa-share-alt mr-1"></i> Share grid', 'data-s');
      box.querySelector('[data-s]').onclick = () => share(res);
    } });
}

export function viewBoss(el) {
  const b = bossState(), mates = classmates(8, 'boss');
  el.innerHTML = `<div class="p-4 space-y-4">${back('#/play', 'Play')}
    <div class="text-center"><div class="text-7xl">${b.hp ? '🦹' : '🏳️'}</div><h1 class="text-xl font-bold">Professor Entropy</h1><p class="text-xs text-slate-500">Weekly ${sceneOf(S.profile?.mode).group} boss · resets Monday</p></div>
    ${bar(b.hp / b.max * 100, 'bg-rose-500', 'h-3')}<div class="text-center text-sm">${b.hp ? `${b.hp} / ${b.max} HP left` : 'Defeated! Everyone gets a badge this week 🎉'}</div>
    ${card(`<div class="font-semibold mb-1">Top fighters this week</div>${mates.slice(0, 5).map((m, i) => `<div class="flex justify-between text-sm py-0.5"><span>${i + 1}. ${esc(m.name)}</span><span>${Math.floor(m.xp / 3)} dmg</span></div>`).join('')}<div class="flex justify-between text-sm py-0.5 font-semibold text-indigo-600"><span>You</span><span>${b.mine} dmg</span></div>
      <p class="text-[10px] text-slate-400 mt-2">Prototype: other fighters are simulated until class codes go live.</p>`)}
    ${S.notes.length ? btn('⚔️ Attack (5 questions, 50 dmg each)', 'data-atk', 'w-full bg-rose-600 text-white') : card('<p class="text-sm">Add a note first — your notes are your weapons.</p>')}
  </div>`;
  const a = el.querySelector('[data-atk]');
  if (a) a.onclick = () => runQuiz(el, { title: 'Boss attack', npcId: 'entropy', mode: 'boss', rooms: [{ room: 'Boss', icon: '🦹', qs: shuffle(objective(allQuestions())).slice(0, 5) }],
    onDone: (r, box) => { box.innerHTML = btn('Back to boss', 'data-b'); box.querySelector('[data-b]').onclick = () => viewBoss(el); } });
}

// Guest challenge from a shared link: playable without an account; nothing is saved for the guest.
export async function viewChallenge(el, payload) {
  let c;
  try { c = await decode(payload); } catch { el.innerHTML = '<div class="p-6 text-center">This challenge link is broken. <a href="#/" class="text-indigo-600">Open NoteCity</a></div>'; return; }
  const qs = c.qs.map((q, i) => ({ id: `c:${i}`, type: q.ty, prompt: q.p, options: q.o, answer: q.a, source: q.s, term: q.te }));
  el.innerHTML = `<div class="p-5 space-y-4 text-center"><div class="text-6xl">🏙️</div>
    <h1 class="text-xl font-bold">${esc(c.by)} challenged you!</h1><p class="text-sm text-slate-600">“${esc(c.t)}” · ${qs.length} questions from real study notes</p>
    ${btn('Accept challenge', 'data-go', 'w-full bg-indigo-600 text-white')}<p class="text-[11px] text-slate-400">No sign-up needed. Content was auto-generated from a user's notes and may contain mistakes.</p></div>`;
  el.querySelector('[data-go]').onclick = () => runQuiz(el, { title: c.t, npcId: 'kiri', mode: 'guest', rooms: [{ room: 'Challenge', icon: '🔗', qs }],
    onDone: (res, box) => {
      box.innerHTML = `${btn('<i class="fa fa-share-alt mr-1"></i> Send my score back', 'data-s')} ${btn('Build my own city — free', 'data-own', 'bg-emerald-600 text-white')}`;
      box.querySelector('[data-s]').onclick = () => shareText(`I took your NoteCity challenge "${c.t}": ${emojiGrid(res)} ${res.filter(Boolean).length}/${res.length}`, location.href);
      box.querySelector('[data-own]').onclick = () => go(S.profile ? '#/add' : '#/onboard');
    } });
}
