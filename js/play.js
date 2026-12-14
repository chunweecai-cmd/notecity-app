// Generic quest runner used by dungeons, duo quests, ghost battles, the class boss, monster catching and guest challenges.
import { S, save, isTeen } from './store.js';
import { esc, avatar, aiBadge, bar, btn, toast } from './ui.js';
import { SCENE } from './questions.js';
import { overlap } from './nlp.js';
import { NPCS, line, befriend, logEvent } from './npc.js';
import { award, spawnMonster, hitMonster, recordAnswer, bumpWeek, hitBoss } from './game.js';
import { aiReady, aiExplainFeedback } from './ai.js';
import { emojiGrid } from './share.js';
import { attach, enrich } from './misconception.js';
import { level as petLevel, feed, label as petLabel, pet, boost as petBoost } from './pet.js';

// Diagnosis card shown under a wrong answer. Updated in place when the AI rewrite arrives.
export function misHtml(m, mis, again = false) {
  return `<div data-mis="${esc(m.qid)}" class="mt-2 rounded-xl border border-rose-200 bg-white p-3 text-slate-700">
    <div class="flex items-center gap-2"><span class="text-2xl">${m.emoji}</span><b class="text-rose-700">${esc(m.name)}</b>${mis.ai ? '<span class="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 rounded">AI</span>' : ''}${mis.repeats ? `<span class="text-[10px] bg-rose-100 text-rose-700 px-1.5 rounded">same trap ×${mis.repeats + 1}</span>` : ''}</div>
    ${mis.taunt ? `<div class="text-[12px] italic text-slate-500 mt-0.5">“${esc(mis.taunt)}”</div>` : ''}
    <div class="text-[12px] mt-1.5"><b>Why you fell for it:</b> ${esc(mis.why)}</div>
    <div class="text-[12px] mt-1"><b>Rule for next time:</b> ${esc(mis.rule)}</div>
    <div class="flex items-center justify-between mt-1.5">
      <span class="text-[11px] text-slate-400">${again ? 'It got away — back soon.' : 'Hatched — back tomorrow, then 3 / 7 / 14 days.'}</span>
      <a href="#/pet" class="text-[11px] font-semibold text-indigo-600"><i class="fa fa-share-alt mr-1"></i>Share</a>
    </div></div>`;
}

const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * opts: { title, rooms:[{room,icon,qs}], npcId, mode:'dungeon'|'duo'|'ghost'|'boss'|'monsters'|'guest',
 *         ghost:{name, results:[bool]}, onDone(results, el) }
 */
export function runQuiz(el, opts) {
  const npc = NPCS[opts.npcId] || NPCS.kiri;
  const flat = opts.rooms.flatMap((r, ri) => r.qs.map(q => ({ q, ri })));
  const results = [];
  let i = 0;
  const guest = opts.mode === 'guest';

  function header() {
    const r = opts.rooms[flat[i].ri];
    const ghostLine = opts.ghost ? `<div class="text-xs text-slate-500 mt-1">👻 ${esc(opts.ghost.name)}: ${emojiGrid(opts.ghost.results.slice(0, i))} · You: ${emojiGrid(results)}</div>` : '';
    return `<div class="flex items-center justify-between text-sm text-slate-500 mb-2">
        <span>${esc(opts.title)}</span><span>${i + 1}/${flat.length}</span></div>
      ${bar(i / flat.length * 100)}
      <div class="flex gap-2 mt-3 flex-wrap">${opts.rooms.map((x, k) => `<span class="text-xs px-2 py-1 rounded-full ${k === flat[i].ri ? 'bg-indigo-600 text-white' : k < flat[i].ri ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}">${x.icon} ${x.room}</span>`).join('')}</div>
      ${r.room === 'Boss' && opts.mode === 'dungeon' ? `<div class="mt-3 text-center text-5xl animate-bounce">🐲</div>` : ''}${ghostLine}`;
  }

  // Live monster: size follows this run's mistakes; a short line reacts to the last answer.
  let puff = 0, quip = 'Feed me your mistakes…';
  const liveMon = () => {
    const sc = Math.max(0.8, Math.min(1.5, 1 + puff * 0.12));
    return `<div class="flex items-center gap-3 rounded-2xl bg-white border border-slate-200 px-3 py-2">
      <div id="liveMon" class="text-4xl leading-none transition-transform duration-500" style="transform:scale(${sc})">👾</div>
      <div class="text-[12px] text-slate-600 leading-snug"><b class="text-slate-800">${esc(pet()?.name || 'Your monster')}</b><br>${quip}</div></div>`;
  };
  const react = ok => {
    puff += ok ? -1 : 1;
    quip = ok ? ['Ugh, you’re too sharp. I’m shrinking…', 'Hey! That was my favourite trap.', 'Fine. Slimmer it is.'][results.length % 3]
              : ['Yum — a wrong answer! *gets chubbier*', 'Delicious mistake. I’m growing!', 'More please. Nom nom.'][results.length % 3];
    const m = el.querySelector('#liveMon');
    if (m) { m.style.transform = `scale(${Math.max(0.8, Math.min(1.5, 1 + puff * 0.12)) * (ok ? 0.85 : 1.25)})`; setTimeout(() => { m.style.transform = `scale(${Math.max(0.8, Math.min(1.5, 1 + puff * 0.12))})`; }, 350); }
  };

  function show() {
    const { q } = flat[i];
    const opt = q.type === 'explain'
      ? `<textarea id="ans" rows="4" class="w-full border rounded-xl p-3 text-sm" placeholder="Explain it like you're teaching a friend…"></textarea>
         <p id="ansHint" class="text-[12px] text-rose-600 mt-1 hidden">Write a short sentence (4+ words) — or skip this one.</p>
         <div class="flex justify-between items-center mt-2 gap-2"><button data-skip class="text-[13px] text-slate-500 underline px-2 py-3">Skip →</button>${btn('Check', 'data-check')}</div>
         <p class="text-[11px] text-slate-400 mt-1">Practice feedback only — never a grade.</p>`
      : `<div class="grid gap-2">${q.options.map((o, k) => `<button data-opt="${k}" class="text-left border-2 border-slate-200 hover:border-indigo-400 active:scale-[.98] rounded-xl px-3 py-3 min-h-[48px] text-sm bg-white transition"><b class="text-indigo-600 mr-2">${LETTERS[k]}</b>${esc(o)}</button>`).join('')}</div>`;
    el.innerHTML = `<div class="p-4 space-y-3">${header()}${liveMon()}${trapBanner(q)}
      <div class="flex items-start gap-3 mt-2">${avatar(npc)}<div class="bg-white rounded-2xl rounded-tl-none shadow-sm p-3 text-sm"><b>${esc(npc.name)}</b>${aiBadge}<div>${esc(SCENE[q.type](npc.name.split(' ').pop()))}</div></div></div>
      <div class="bg-indigo-50 rounded-2xl p-4 font-medium leading-relaxed">${esc(q.prompt)}</div>
      ${opt}<div id="fb"></div></div>`;
    el.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => answer(q.options[+b.dataset.opt] === q.answer, b));
    const c = el.querySelector('[data-check]');
    if (c) c.onclick = () => checkExplain(q, c);
    const sk = el.querySelector('[data-skip]');
    if (sk) sk.onclick = () => answer(false, null, '(skipped)');
  }

  async function checkExplain(q, button) {
    const txt = el.querySelector('#ans').value.trim();
    if (txt.split(/\s+/).filter(Boolean).length < 4) { el.querySelector('#ansHint')?.classList.remove('hidden'); el.querySelector('#ans')?.focus(); return; }
    button.disabled = true;
    let pass, note;
    if (aiReady() && !guest) {
      try { const r = await aiExplainFeedback(q.term, q.answer, txt); pass = !!r.pass; note = r.feedback; } catch { /* fall back */ }
    }
    if (pass === undefined) {
      const o = overlap(txt, q.keywords || []);
      pass = o.ratio >= 0.4;
      note = pass ? `You covered: ${o.hit.join(', ')}.` : `Try to mention: ${o.miss.slice(0, 3).join(', ')}.`;
    }
    answer(pass, null, note);
  }

  // Monster catch: warn about the trap you fell for last time, without giving the answer away.
  function trapBanner(q) {
    if (opts.mode !== 'monsters') return '';
    const m = S.monsters.find(x => x.qid === q.id);
    if (!m?.mis) return '';
    return `<div class="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[12px]"><b>${m.emoji} ${esc(m.name)}</b> is back.
      Last time you picked <b>“${esc(m.mis.picked.slice(0, 60))}”</b>. ${m.mis.taunt ? `<i>“${esc(m.mis.taunt)}”</i>` : ''}</div>`;
  }

  function answer(ok, button, extra = '') {
    const picked = button ? flat[i].q.options[+button.dataset.opt] : (el.querySelector('#ans')?.value || '');
    const later = [];
    const { q } = flat[i];
    el.querySelectorAll('[data-opt],[data-check]').forEach(b => { b.disabled = true; });
    if (button) button.classList.add(ok ? 'border-emerald-500' : 'border-rose-500', ok ? 'bg-emerald-50' : 'bg-rose-50');
    if (!ok) el.querySelectorAll('[data-opt]').forEach(b => { if (q.options[+b.dataset.opt] === q.answer) b.classList.add('border-emerald-500', 'bg-emerald-50'); });
    results.push(ok);
    react(ok);
    let side = '';
    if (!guest) {
      const note = S.notes.find(n => n.id === q.noteId);
      recordAnswer(note, q, ok);
      const lvBefore = petLevel();
      feed(ok, opts.mode === 'monsters');
      if (petLevel() !== lvBefore) side = `🪞 <b>${esc(pet().name || 'Your monster')}</b> ${petLevel() > lvBefore ? 'slimmed down' : 'just ate junk food'} — ${petLabel()}.`;
      bumpWeek('answered'); if (ok) bumpWeek('correct');
      if (opts.mode === 'monsters') {
        if (ok) { const h = hitMonster(q.id); if (h && petBoost(q.id)) side = '✨ Same trap, second time — you beat it. Your monster slimmed down for good.'; if (h?.tamed) { bumpWeek('tamed'); side = `🎉 ${h.m.emoji} <b>${esc(h.m.name)}</b> is tamed — that trap won't catch you again.`; } else if (h) side = `✅ You didn't fall for it this time. ${h.m.emoji} ${esc(h.m.name)} shrinks — next check-in in ${Math.round((h.m.due - Date.now()) / 864e5)} day(s).`; }
        else { const m = spawnMonster(q); side = misHtml(m, attach(m, q, picked), true); later.push([m, q, true]); }
      } else if (!ok) { const m = spawnMonster(q); side = misHtml(m, attach(m, q, picked)); later.push([m, q, false]); }
      if (opts.mode === 'boss' && ok) { hitBoss(50); side = '⚔️ 50 damage to Professor Entropy!'; }
      award(ok ? 10 : 2, ok ? 3 : 0);
      save();
    }
    const fb = el.querySelector('#fb');
    fb.innerHTML = `<div class="rounded-2xl p-3 text-sm ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}">
      <b>${ok ? '✅ ' : '❌ '}${esc(line(ok ? 'right' : 'wrong'))}</b>
      ${extra ? `<div class="mt-1">${esc(extra)}</div>` : ''}
      ${!ok || q.type === 'explain' ? `<div class="mt-1 text-slate-600">From the note: “${esc(q.source)}”</div>` : ''}
      ${side ? `<div class="mt-1">${side}</div>` : ''}
      ${opts.ghost ? `<div class="mt-1">👻 ${esc(opts.ghost.name)} ${opts.ghost.results[i] ? 'got it right' : 'missed it'}.</div>` : ''}</div>
      <div class="text-right mt-3">${btn(i + 1 < flat.length ? 'Next →' : 'Finish', 'data-next')}</div>`;
    fb.querySelector('[data-next]').onclick = () => { i += 1; i < flat.length ? show() : finish(); };
    // AI diagnosis arrives a moment later; swap the card in place if the learner is still looking at it.
    for (const [m, q2, again] of later) enrich(m, q2).then(mis => {
      const box = el.querySelector(`[data-mis="${CSS.escape(m.qid)}"]`);
      if (mis && box) box.outerHTML = misHtml(m, mis, again);
    });
  }

  function finish() {
    const score = results.filter(Boolean).length;
    if (!guest) {
      befriend(opts.npcId || 'kiri', score);
      logEvent(`${opts.mode} quest "${opts.title}": ${score}/${results.length}`);
      award(score === results.length ? 20 : 5, score);
    }
    const ghostScore = opts.ghost ? opts.ghost.results.filter(Boolean).length : null;
    el.innerHTML = `<div class="p-5 text-center space-y-4">
      <div class="text-6xl">${score === results.length ? '🏆' : score >= results.length / 2 ? '🎉' : '💪'}</div>
      <div class="text-2xl font-bold">${score} / ${results.length}</div>
      <div class="text-2xl tracking-widest">${emojiGrid(results)}</div>
      ${ghostScore !== null ? `<div class="font-semibold">${score > ghostScore ? 'You beat' : score === ghostScore ? 'You tied with' : 'You lost to'} ${esc(opts.ghost.name)} (${ghostScore}/${results.length})</div>` : ''}
      <div class="flex items-start gap-3 text-left">${avatar(npc)}<div class="bg-white rounded-2xl shadow-sm p-3 text-sm"><b>${esc(npc.name)}</b>${aiBadge}<div>${esc(score >= results.length / 2 ? 'That was brilliant. I\'ll remember how you handled this.' : 'Every monster you made today is a lesson we can catch tomorrow.')}</div></div></div>
      <div id="done-actions" class="flex flex-wrap gap-2 justify-center"></div></div>`;
    opts.onDone?.(results, el.querySelector('#done-actions'));
  }

  if (!flat.length) { el.innerHTML = `<div class="p-6 text-center text-slate-500">No questions here yet.</div>`; return; }
  show();
}

export const teenSafeName = () => (isTeen() ? 'A friend' : S.profile?.name || 'A friend');
