// City home (map of districts / buildings, daily tasks, streak, season) and note detail.
import { S, save, weekId, isTeen } from './store.js';
import { esc, go, toast, btn, card, bar, avatar, aiBadge, modal, today } from './ui.js';
import { SHOP } from './data.js';
import { NPCS, line, districtList, heartLevel, weeklyLetter, scene } from './npc.js';
import { level, levelFloor, dueMonsters, mastery, buildingLevel, BUILDINGS, seasonTier, SEASON_STEP, bossState } from './game.js';
import { objective } from './questions.js';
import { encode, appUrl, shareText, shareCard } from './share.js';
import { teenSafeName } from './play.js';
import { pet, level as petLevel, label as petLabel, stats as petStats, bodyCss, setPetName, ageDays, protectedNow } from './pet.js';

const COLORS = { rose: 'from-rose-100 to-rose-50', amber: 'from-amber-100 to-amber-50', sky: 'from-sky-100 to-sky-50', violet: 'from-violet-100 to-violet-50', emerald: 'from-emerald-100 to-emerald-50' };

// The world view: one scene among several. Progress, geography and decorations live here.
export function viewWorld(el) {
  const p = S.prog, lv = level(p.xp);
  const lvPct = (p.xp - levelFloor(lv)) / (levelFloor(lv + 1) - levelFloor(lv)) * 100;
  const due = dueMonsters().length, dailyDone = !!S.daily[today()], quested = S.weekStats.answered > 0 && p.lastDay === today();
  const boss = bossState();
  const letter = S.letters.week !== weekId() && (S.weekStats.answered > 0 || S.notes.length);
  const tasks = [
    { done: dailyDone, label: 'Daily puzzle (5 questions)', href: '#/daily', icon: '🧩' },
    { done: due === 0, label: due ? `Catch ${due} mistake monster${due > 1 ? 's' : ''}` : 'No monsters awake', href: '#/monsters', icon: '👾' },
    { done: quested, label: S.notes.length ? 'Play one quest' : 'Add your first note', href: S.notes.length ? `#/note/${S.notes[0].id}` : '#/add', icon: '⚔️' }
  ];
  el.innerHTML = `<div class="p-4 space-y-4">
    ${card(`<div class="flex items-start gap-3">${avatar(NPCS.kiri, 'w-12 h-12 text-2xl')}<div class="text-sm"><b>Kiri</b>${aiBadge}
      <div class="mt-1">${esc(S.notes.length ? line('brief') : `Welcome to your city, ${S.profile.name}! Every note you add becomes a building. Let's build the first one.`)}</div></div></div>`)}
    ${letter ? `<a href="#/letter" class="block bg-amber-50 border border-amber-200 rounded-2xl p-3 text-sm">📮 <b>A letter from Kiri</b> — your week in review is ready.</a>` : ''}
    <div class="grid grid-cols-3 gap-2 text-center">
      ${card(`<div class="text-2xl">🔥 ${p.streak}</div><div class="text-[11px] text-slate-500">day streak · 🧊×${p.freezes}</div>`, 'p-3')}
      ${card(`<div class="text-2xl">Lv ${lv}</div>${bar(lvPct, 'bg-indigo-500', 'h-1.5')}<div class="text-[11px] text-slate-500 mt-1">${p.xp} XP</div>`, 'p-3')}
      ${card(`<div class="text-2xl">🪙 ${p.coins}</div><div class="text-[11px] text-slate-500">earned by playing</div>`, 'p-3')}
    </div>
    ${petCard()}
    ${card(`<div class="font-semibold mb-2">Today</div>${tasks.map(t => `<a href="${t.href}" class="flex items-center gap-2 py-1.5 text-sm"><span class="w-6">${t.done ? '✅' : t.icon}</span><span class="${t.done ? 'line-through text-slate-400' : ''}">${t.label}</span><i class="fa fa-angle-right ml-auto text-slate-300"></i></a>`).join('')}`)}
    <a href="#/boss" class="block">${card(`<div class="flex justify-between text-sm mb-1"><b>🦹 Weekly ${scene().group} defense</b><span>${boss.hp}/${boss.max} HP</span></div>${bar(boss.hp / boss.max * 100, 'bg-rose-500')}<div class="text-[11px] text-slate-500 mt-1">your own weekly boss · your damage ${boss.mine}</div>`)}</a>
    <a href="#/season" class="block">${card(`<div class="flex justify-between text-sm mb-1"><b>🎟️ Season pass</b><span>Tier ${seasonTier()}/10</span></div>${bar((S.prog.season.xp % SEASON_STEP) / SEASON_STEP * 100, 'bg-violet-500')}<div class="text-[11px] text-slate-500 mt-1">Cosmetic rewards only · earned by playing, never sold as random packs</div>`)}</a>
    <div class="flex items-center justify-between"><h2 class="font-bold">Your world</h2><a href="#/shop" class="text-xs text-indigo-600">🛠️ Decorate</a></div>
    <div class="grid grid-cols-2 gap-3">${districtList().map(district).join('')}</div>
    ${S.prog.decor.length ? card(`<div class="text-xs text-slate-500 mb-1">Decorations</div><div class="text-3xl tracking-widest">${S.prog.decor.map(id => SHOP.find(s => s.id === id)?.icon || '').join(' ')}</div>`) : ''}
  </div>`;
  wirePet(el);
}

// Adopted monster card: five stages, local-first, one name to start.
export function petCard() {
  const p = pet();
  const lv = petLevel();
  const st = petStats();
  const s = bodyCss(lv);
  const guard = protectedNow() ? `<div class="text-[10px] text-emerald-600 mt-1">🛡️ Newbie shield · ${7 - ageDays()} day(s) left — it can't get worse than Plump</div>` : '';
  if (!p.name) {
    return card(`<div class="font-semibold mb-1">🥚 Adopt your first monster</div>
      <p class="text-xs text-slate-500 mb-2">It grows on your mistakes. Wrong answers fatten it, corrections slim it down. Name it and it stays with you.</p>
      <div class="flex gap-2"><input data-pet-name maxlength="24" placeholder="Name your monster" class="flex-1 border rounded-xl px-3 py-2 text-sm">
      ${btn('Adopt', 'data-pet-adopt')}</div>`);
  }
  return card(`<div class="flex items-center gap-3">
    <div class="flex items-end justify-center w-24 h-24 shrink-0">
      <div style="width:${s.width}px;height:${s.height}px;border-radius:${s.borderRadius};background:${s.background}" class="transition-all duration-500 shadow-inner flex items-center justify-center text-2xl">${p.emoji}</div>
    </div>
    <div class="min-w-0">
      <div class="font-semibold truncate">${esc(p.name)} <span class="text-xs text-slate-500">· ${petLabel(lv)}</span></div>
      <div class="text-[11px] text-slate-500">Last 7 days: ${st.total} answers · ${st.rate}% wrong</div>
      <div class="text-[11px] text-indigo-600 mt-0.5">${st.total ? (st.rate > 25 ? 'A bit chubby — feed it 3 correct answers' : 'Slimming down — feed it today to keep going') : 'Hungry — feed it your first quiz'}</div>
      ${bar((lv + 1) / 5 * 100, 'bg-emerald-500', 'h-1.5 mt-1')}
      ${guard}
      <a href="#/pet" class="text-[11px] text-indigo-600">Growth &amp; ranking <i class="fa fa-angle-right"></i></a>
    </div></div>`);
}

export function wirePet(el) {
  const b = el.querySelector('[data-pet-adopt]');
  if (b) b.onclick = () => {
    const i = el.querySelector('[data-pet-name]');
    const n = String(i.value || '').trim();
    if (!n) { toast('Give it a name first'); return; }
    setPetName(n); toast('🎉 Welcome to the family'); location.hash === '#/' || location.hash === '' ? (window.dispatchEvent(new HashChangeEvent('hashchange'))) : go('#/');
  };
}

function district(d) {
  const notes = S.notes.filter(n => n.district === d.id);
  const npc = NPCS[d.npc];
  return `<div class="rounded-2xl p-3 bg-gradient-to-br ${COLORS[d.color]} border border-white shadow-sm">
    <div class="flex items-center gap-2 text-sm font-semibold"><i class="fa ${d.icon}"></i>${d.name}</div>
    <a href="#/npc/${d.npc}" class="flex items-center gap-1 text-[11px] text-slate-600 mt-1">${npc.emoji} ${esc(npc.name)} ${'❤'.repeat(heartLevel(d.npc)) || '·'}</a>
    <div class="flex flex-wrap gap-1 mt-2 min-h-[2.5rem]">${notes.map(n => `<a href="#/note/${n.id}" title="${esc(n.title)}" class="text-3xl hover:scale-110 transition">${BUILDINGS[buildingLevel(n) - 1]}</a>`).join('') || '<span class="text-[11px] text-slate-400">Empty lot</span>'}</div>
  </div>`;
}

export function viewNote(el, id) {
  const n = S.notes.find(x => x.id === id);
  if (!n) { el.innerHTML = '<div class="p-6 text-center">Note not found. <a class="text-indigo-600" href="#/">Back to city</a></div>'; return; }
  const d = districtList().find(x => x.id === n.district) || districtList()[4];
  const m = mastery(n);
  el.innerHTML = `<div class="p-4 space-y-4">
    <a href="#/notes" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Notes</a>
    <div class="flex items-center gap-3"><div class="text-5xl">${BUILDINGS[buildingLevel(n) - 1]}</div><div>
      <h1 class="text-xl font-bold leading-tight">${esc(n.title)}</h1>
      <div class="text-xs text-slate-500">${d.name} · ${n.points.length} key ideas · ${n.questions.length} questions · <span class="bg-slate-100 px-1 rounded">${n.engine === 'ai' ? 'AI-generated' : 'auto-generated'}</span></div></div></div>
    <div><div class="flex justify-between text-xs mb-1"><span>Mastery</span><span>${m}%</span></div>${bar(m, 'bg-emerald-500')}</div>
    <a href="#/quiz/dungeon/${n.id}" class="block w-full text-center bg-indigo-600 text-white font-bold rounded-2xl py-3.5 shadow active:scale-95 transition">▶ Start the 3-room run</a>
    <div class="flex justify-between text-[11px] text-slate-500 px-1">
      <a href="#/swipe/${n.id}" class="underline">60-second warm-up</a>
      <a href="#/monsters" class="underline">Catch monsters due today</a>
    </div>
    <details class="bg-white border border-slate-200 rounded-2xl">
      <summary class="px-4 py-3 text-sm font-semibold cursor-pointer flex items-center justify-between">More ways to play <span class="text-slate-400 text-xs">7 modes</span></summary>
      <div class="grid grid-cols-2 gap-2 px-3 pb-3">
        ${act('⚡', 'Swipe round', '60 seconds · combos', `#/swipe/${n.id}`)}
        ${act('🕵️', 'Find the imposter', 'one sentence is wrong', `#/imposter/${n.id}`)}
        ${act('⚔️', 'Dungeon', '3 rooms · boss', `#/quiz/dungeon/${n.id}`)}
        ${act('🤝', 'Duo quest', `with ${NPCS[d.npc].name}`, `#/quiz/duo/${n.id}`)}
        ${act('👻', 'Ghost battle', 'race a classmate', `#/quiz/ghost/${n.id}`)}
        ${act('🧠', 'Note twin', 'ask your notes', `#/twin/${n.id}`)}
        ${act('📽️', 'Live mode', 'project for class', `#/live/${n.id}`)}
        <button data-challenge class="text-left bg-white border rounded-2xl p-3"><div class="text-2xl">🔗</div><div class="font-semibold text-sm">Challenge link</div><div class="text-[11px] text-slate-500">friends play, no sign-up</div></button>
      </div>
    </details>
    ${card(`<div class="font-semibold mb-2">Summary <span class="text-[10px] text-slate-400">(${n.engine === 'ai' ? 'AI-generated' : 'extracted from your text'} — check before relying on it)</span></div><ul class="list-disc pl-5 text-sm space-y-1">${n.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`)}
    ${card(`<div class="font-semibold mb-2">Key ideas</div>${n.points.map(pt => `<details class="py-1 text-sm"><summary class="cursor-pointer"><b>${esc(pt.term)}</b> ${'⭐'.repeat(n.mastery?.[pt.id] || 0)}</summary><div class="text-slate-600 mt-1 pl-4">${esc(pt.sentence)}</div></details>`).join('')}`)}
    <div class="flex gap-2 flex-wrap">${btn('<i class="fa fa-image mr-1"></i> Share card', 'data-card', 'bg-white border text-slate-700')}
      ${btn('<i class="fa fa-trash mr-1"></i> Delete note', 'data-del', 'bg-white border text-rose-600')}</div>
  </div>`;
  el.querySelector('[data-challenge]').onclick = () => challenge(n);
  el.querySelector('[data-card]').onclick = async () => shareCard({ title: n.title, big: `${m}%`, sub: `mastered in my NoteCity · ${d.name}`, lines: n.points.slice(0, 4).map(p => '• ' + p.term), url: await challengeUrl(n), emoji: BUILDINGS[buildingLevel(n) - 1] });
  el.querySelector('[data-del]').onclick = () => {
    const { el: box, close } = modal(`<p class="font-semibold mb-2">Delete "${esc(n.title)}"?</p><p class="text-sm text-slate-500 mb-4">The note, its questions and its monsters are removed from this browser.</p>${btn('Delete', 'data-yes', 'bg-rose-600 text-white')}`);
    box.querySelector('[data-yes]').onclick = () => {
      S.notes = S.notes.filter(x => x.id !== n.id); S.monsters = S.monsters.filter(x => x.noteId !== n.id); save(); close(); toast('Note deleted'); go('#/notes');
    };
  };
}

const act = (icon, title, sub, href) => `<a href="${href}" class="bg-white border rounded-2xl p-3"><div class="text-2xl">${icon}</div><div class="font-semibold text-sm">${title}</div><div class="text-[11px] text-slate-500">${esc(sub)}</div></a>`;

// Challenge links carry up to 6 objective questions only — never the full note text.
async function challengeUrl(n) {
  const qs = objective(n.questions).filter(q => q.type !== 'tf').slice(0, 4).concat(n.questions.filter(q => q.type === 'tf').slice(0, 2));
  const payload = { t: n.title, by: teenSafeName(), d: n.district, qs: qs.map(q => ({ ty: q.type, p: q.prompt, o: q.options, a: q.answer, s: q.source, te: q.term })) };
  return appUrl('/c/' + await encode(payload));
}
async function challenge(n) {
  const url = await challengeUrl(n);
  shareText(`I built a ${n.questions.length}-question quest from my ${scene().group} notes on "${n.title}". Can you beat me? 🏙️`, url);
  if (isTeen()) toast('Shared without your name (teen privacy)');
}

export function viewLetter(el) {
  S.letters.week = weekId(); save();
  el.innerHTML = `<div class="p-4 space-y-4"><a href="#/world" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> World</a>
    <div class="bg-amber-50 border border-amber-200 rounded-2xl p-5 whitespace-pre-line text-sm leading-relaxed font-serif">${esc(weeklyLetter())}</div>
    <p class="text-[11px] text-slate-400">Written automatically from your study stats by an AI character. It is not advice from a real person.</p></div>`;
}

// Pet detail: five stages, weekly exam-bucket leaderboard (levels only leave this device), share card.
export function viewPet(el) {
  const p = pet(), lv = petLevel(), st = petStats();
  const s = bodyCss(lv);
  el.innerHTML = `<div class="p-4 space-y-4">
    <a href="#/" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Back</a>
    ${card(`<div class="text-center py-2">
      <div class="text-[11px] text-slate-500 mb-1">${esc(p.name)}</div>
      <div class="flex justify-center"><div style="width:${s.width * 1.6}px;height:${s.height * 1.6}px;border-radius:${s.borderRadius};background:${s.background}" class="transition-all duration-500 flex items-center justify-center text-5xl">${p.emoji}</div></div>
      <div class="font-bold mt-2">Stage ${lv + 1}/5 · ${petLabel(lv)}</div>
      <div class="text-xs text-slate-500">Last 7 days: ${st.total} answers · ${st.rate}% wrong</div>
      ${bar((lv + 1) / 5 * 100, 'bg-emerald-500', 'h-2 mt-2')}
    </div>`)}
    ${card(`<div class="font-semibold text-sm mb-1">Five body stages</div>
      <div class="grid grid-cols-5 gap-1 text-center text-[10px] text-slate-500">
      ${['Blob', 'Chubby', 'Plump', 'Trim', 'Sleek'].map((n, i) => `<div class="${i === lv ? 'text-indigo-600 font-bold' : ''}">${n}</div>`).join('')}
      </div>
      <p class="text-[11px] text-slate-400 mt-2">Wrong answer = junk food. Correct answer slims it, beating an old trap slims it most — and beating the same trap twice slims it for good.</p>`)}
    ${(() => {
      const names = {};
      (S.monsters || []).forEach(m => { if (m.mis?.name) names[m.mis.name] = (names[m.mis.name] || 0) + 1; });
      const top = Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (!top.length) return '';
      return card(`<div class="font-semibold text-sm mb-1">Traps you fell for most this week</div>
        ${top.map(([n, c]) => `<div class="flex justify-between text-sm py-0.5"><span>${esc(n)}</span><span class="text-slate-500">${c}×</span></div>`).join('')}
        <p class="text-[10px] text-slate-400 mt-1">A chatbot tells you that you were wrong. This tells you which kind of wrong.</p>`);
    })()}
    <div id="lb">${card(`<div class="text-xs text-slate-400">Loading the leaderboard…</div>`)}</div>
    <div class="flex gap-2">
      <button data-pet-chal class="flex-1 rounded-xl bg-emerald-600 text-white font-semibold px-3 py-2 text-sm">Challenge a friend</button>
      ${btn('Share card', 'data-pet-share', 'flex-1 bg-indigo-600 text-white')}
      <button data-pet-rename class="flex-1 border rounded-xl px-3 py-2 text-sm">Rename</button>
    </div>
  </div>`;
  el.querySelector('[data-pet-chal]').onclick = async () => {
    const { encode, appUrl, shareText } = await import('./share.js');
    const mon = (S.monsters || []).find(m => m.mis) || (S.monsters || [])[0];
    const hard = S.notes.flatMap(n => n.questions || []).find(q => mon && q.id === mon.qid);
    if (!hard) { toast('Answer a few questions first — then you\'ll have a trap to share'); return; }
    const payload = await encode({ t: hard.term, by: teenSafeName(), qs: [{ ty: hard.type, p: hard.prompt, o: hard.options, a: hard.answer, s: hard.source, te: hard.term }],
      trap: mon?.mis ? { name: mon.mis.name, emoji: mon.emoji, picked: mon.mis.picked, rule: mon.mis.rule } : null });
    shareText('I fell for this trap. Can you beat it?', appUrl('/c/' + payload));
  };
  el.querySelector('[data-pet-share]').onclick = async () => {
    const { shareCard, appUrl } = await import('./share.js');
    shareCard({ title: `${p.name} · ${petLabel(lv)}`, big: `Lv ${lv + 1}/5`, sub: `${st.rate}% wrong · ${st.total} answers`, lines: ['Wrong answers fatten it. Corrections slim it.', 'How slim is your monster?'], url: appUrl('/'), emoji: p.emoji });
  };
  el.querySelector('[data-pet-rename]').onclick = () => {
    const n = prompt('Rename your monster', p.name);
    if (n && n.trim()) { setPetName(n.trim()); toast('Renamed'); go('#/pet'); }
  };
  import('./pet.js').then(async m => {
    const r = await m.league();
    const box = el.querySelector('#lb');
    if (!box) return;
    if (!r?.ok) { box.innerHTML = card(`<div class="text-xs text-slate-400">Leaderboard unavailable offline. Your progress is saved on this device.</div>`); return; }
    box.innerHTML = card(`<div class="flex justify-between items-center mb-2"><span class="font-semibold text-sm">Leaderboard · ${esc(r.exam)}</span><span class="text-[11px] text-slate-500">${r.total} players</span></div>
      ${r.top.map(e => `<div class="flex justify-between text-sm py-0.5"><span>${e.rank}. ${esc(e.name)}</span><span class="text-slate-500">${['Blob', 'Chubby', 'Plump', 'Trim', 'Sleek'][e.level] || '—'}</span></div>`).join('') || '<div class="text-xs text-slate-400">Nobody here yet — you’re first.</div>'}
      ${r.me ? `<div class="text-[11px] text-indigo-600 mt-1">You're #${r.me.rank}</div>` : ''}
      <p class="text-[10px] text-slate-400 mt-2">Only your monster's name and stage are shared. Notes and questions never leave this device.</p>`);
  });
}
