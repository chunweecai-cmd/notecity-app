// Quick games: Swipe rush (60s true/false with combo) and Imposter (spot the swapped fact).
import { S } from './store.js';
import { esc, go, btn, card, bar, toast, aiBadge } from './ui.js';
import { swipeCards, imposterRounds } from './games.js';
import { recordAnswer, award } from './game.js';
import { emojiGrid, shareText, appUrl } from './share.js';

let timer = null;
const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
const noteOf = id => S.notes.find(n => n.id === id) || (id ? null : S.notes[0]);

export function viewSwipe(el, noteId) {
  stop();
  const note = noteOf(noteId);
  if (!note) { el.innerHTML = `<div class="p-6">${card('<p class="text-sm">Pick a note first.</p>')}${btn('Go to my notes', 'data-back')}</div>`; el.querySelector('[data-back]').onclick = () => go('#/notes'); return; }
  const cards = swipeCards(note);
  if (cards.length < 4) { el.innerHTML = `<div class="p-6">${card('<p class="text-sm">This note is too short for a swipe round — add a little more material and rebuild it.</p>')}${btn('Back', 'data-back', 'bg-white border text-slate-700 mt-2')}</div>`; el.querySelector('[data-back]').onclick = () => go(`#/note/${note.id}`); return; }

  let i = 0, score = 0, combo = 0, lives = 3, left = 60, over = false;
  const results = [];
  el.innerHTML = `<div class="p-4 space-y-3">
    <div class="flex items-center justify-between"><a href="#/note/${note.id}" class="text-slate-400"><i class="fa fa-angle-left fa-lg"></i></a>
      <span class="text-sm font-semibold">⚡ Swipe rush</span><span id="clock" class="text-sm font-mono">60s</span></div>
    <div id="timebar">${bar(100, 'bg-indigo-500', 'h-1')}</div>
    <div class="flex justify-between text-sm"><span>Score <b id="sc">0</b></span><span id="cb" class="text-amber-600"></span><span id="lv">❤❤❤</span></div>
    <div class="relative h-72 flex items-center justify-center"><div id="card" class="absolute inset-x-0 bg-white border shadow-lg rounded-3xl p-6 text-center transition-transform duration-200">
      <div class="text-[11px] text-slate-400 mb-2">Swipe right if this is true</div>
      <p id="txt" class="text-lg font-semibold leading-snug"></p></div></div>
    <div class="grid grid-cols-2 gap-3">
      <button data-a="0" class="rounded-2xl py-4 bg-rose-100 text-rose-700 font-bold text-lg">✗ False</button>
      <button data-a="1" class="rounded-2xl py-4 bg-emerald-100 text-emerald-700 font-bold text-lg">✓ True</button></div>
    <p class="text-[11px] text-slate-400 text-center">Keyboard: ← false · → true. Built from "${esc(note.title)}".</p></div>`;

  const $ = s => el.querySelector(s);
  // The round can outlive its DOM (user navigates away mid-game): bail instead of writing to null.
  const paint = () => {
    const txt = $('#txt'), sc = $('#sc'), cb = $('#cb'), lv = $('#lv');
    if (!txt || !sc || !cb || !lv) return false;
    txt.textContent = cards[i].text;
    sc.textContent = score;
    cb.textContent = combo > 1 ? `🔥 ${combo}x combo` : '';
    lv.textContent = '❤'.repeat(lives) || '—';
    return true;
  };
  const end = () => {
    over = true; stop();
    const xp = Math.round(score * 1.5), coins = Math.floor(score / 3);
    if (score) award(xp, coins);
    el.innerHTML = `<div class="p-5 space-y-4 text-center">
      <div class="text-6xl">${score >= 20 ? '🏆' : score >= 10 ? '⚡' : '🌱'}</div>
      <h1 class="text-2xl font-black">${score} points</h1>
      <p class="text-sm text-slate-500">${results.filter(Boolean).length}/${results.length} correct${score ? ` · +${xp} XP · +${coins} coins` : ''}</p>
      <div class="text-3xl tracking-widest">${emojiGrid(results)}</div>
      <div class="flex gap-2 justify-center flex-wrap">${btn('Play again', 'data-again')}${btn('Share', 'data-share', 'bg-white border text-slate-700')}</div>
      <a href="#/note/${note.id}" class="block text-xs text-slate-500 py-2">Back to the note</a></div>`;
    el.querySelector('[data-again]').onclick = () => viewSwipe(el, note.id);
    el.querySelector('[data-share]').onclick = () => shareText(`NoteCity ⚡ Swipe rush on "${note.title}"\n${emojiGrid(results)} ${score} pts`, appUrl('/'));
  };
  const answer = ok => {
    if (over || i >= cards.length) return;
    const c = cards[i], right = (ok === 1) === c.ok;
    results.push(right);
    recordAnswer(note, { pointId: c.pointId }, right);
    const fly = $('#card');
    fly.style.transform = `translateX(${ok ? 130 : -130}%) rotate(${ok ? 10 : -10}deg)`;
    fly.style.opacity = '0';
    if (right) { combo++; score += 1 + Math.min(combo - 1, 4); } else { combo = 0; lives--; }
    i++;
    setTimeout(() => {
      if (over) return;
      if (!lives || i >= cards.length) return end();
      paint();
      fly.style.transition = 'none'; fly.style.transform = 'translateX(0)'; fly.style.opacity = '1';
      requestAnimationFrame(() => { fly.style.transition = ''; });
    }, 220);
    $('#sc').textContent = score; $('#cb').textContent = combo > 1 ? `🔥 ${combo}x combo` : ''; $('#lv').textContent = '❤'.repeat(Math.max(0, lives)) || '—';
  };
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => answer(+b.dataset.a));
  el.onkeydown = e => { if (e.key === 'ArrowLeft') answer(0); if (e.key === 'ArrowRight') answer(1); };
  paint();
  timer = setInterval(() => {
    if (!document.body.contains(el)) return stop();
    left--; $('#clock').textContent = `${left}s`;
    $('#timebar').innerHTML = bar(Math.max(0, left / 60 * 100), left > 15 ? 'bg-indigo-500' : 'bg-rose-500', 'h-1');
    if (left <= 0) end();
  }, 1000);
}

export function viewImposter(el, noteId) {
  stop();
  const note = noteOf(noteId);
  if (!note) { el.innerHTML = `<div class="p-6">${card('<p class="text-sm">Pick a note first.</p>')}${btn('Go to my notes', 'data-back')}</div>`; el.querySelector('[data-back]').onclick = () => go('#/notes'); return; }
  const rounds = imposterRounds(note);
  if (!rounds.length) {
    el.innerHTML = `<div class="p-6">${card(`<p class="text-sm">Find the imposter needs at least 5 key ideas in one note. This note has ${note.points.length}.</p>`)}${btn('Back to the note', 'data-back', 'bg-white border text-slate-700 mt-2')}</div>`;
    el.querySelector('[data-back]').onclick = () => go(`#/note/${note.id}`);
    return;
  }
  let r = 0, score = 0, picked = null;
  const results = [];
  const render = () => {
    const round = rounds[r];
    el.innerHTML = `<div class="p-4 space-y-3">
      <div class="flex items-center justify-between"><a href="#/note/${note.id}" class="text-slate-400"><i class="fa fa-angle-left fa-lg"></i></a>
        <span class="text-sm font-semibold">🕵️ Find the imposter</span><span class="text-xs text-slate-500">${r + 1}/${rounds.length}</span></div>
      <p class="text-xs text-slate-500">Four of these come straight from your material. One has a key term swapped. Tap the imposter.</p>
      <div id="opts" class="space-y-2">${round.items.map((it, k) => `<button data-k="${k}" class="w-full text-left bg-white border rounded-2xl p-3 text-sm leading-snug">${esc(it.text)}</button>`).join('')}</div>
      <div id="res"></div></div>`;
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => pick(+b.dataset.k));
  };
  const pick = k => {
    if (picked !== null) return;
    picked = k;
    const round = rounds[r], ok = k === round.culprit;
    results.push(ok); if (ok) score++;
    recordAnswer(note, { pointId: round.items[k].point.id }, ok);
    el.querySelectorAll('[data-k]').forEach(b => {
      b.disabled = true;
      const kk = +b.dataset.k;
      if (kk === round.culprit) b.className += ' border-rose-400 bg-rose-50';
      if (kk === k && !ok) b.className += ' border-slate-300';
    });
    const v = round.items[round.culprit].point;
    el.querySelector('#res').innerHTML = `<div class="rounded-2xl p-3 text-sm ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}">
      ${ok ? 'Caught it 👏' : 'It got away — this one was the imposter.'}
      <div class="mt-1 text-xs text-slate-600">The real fact: “${esc(v.sentence.trim())}”</div>
      <div class="mt-2 text-[10px] text-slate-400">Questions are generated ${aiBadge} from your note; check them against your material.</div></div>
      <div class="mt-3">${btn(r + 1 < rounds.length ? 'Next round' : 'See result', 'data-next')}</div>`;
    el.querySelector('[data-next]').onclick = () => {
      picked = null;
      if (r + 1 < rounds.length) { r++; render(); return; }
      const xp = score * 8, coins = score * 2;
      if (score) award(xp, coins);
      el.innerHTML = `<div class="p-5 space-y-4 text-center"><div class="text-6xl">${score === 3 ? '🏆' : score ? '🕵️' : '🌱'}</div>
        <h1 class="text-2xl font-black">${score}/${rounds.length} imposters caught</h1>
        <p class="text-sm text-slate-500">${score ? `+${xp} XP · +${coins} coins` : 'No XP this time — read the facts again and retry.'}</p>
        <div class="text-3xl tracking-widest">${emojiGrid(results)}</div>
        <div class="flex gap-2 justify-center flex-wrap">${btn('Play again', 'data-again')}${btn('Share', 'data-share', 'bg-white border text-slate-700')}</div>
        <a href="#/note/${note.id}" class="block text-xs text-slate-500 py-2">Back to the note</a></div>`;
      el.querySelector('[data-again]').onclick = () => viewImposter(el, note.id);
      el.querySelector('[data-share]').onclick = () => shareText(`NoteCity 🕵️ I caught ${score}/${rounds.length} imposters in "${note.title}"\n${emojiGrid(results)}`, appUrl('/'));
    };
  };
  render();
}
