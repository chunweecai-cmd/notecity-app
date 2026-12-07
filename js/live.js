// Live mode: project a note's quiz for a class or team meeting (Kahoot-style, but students answer out loud / by hands).
// Nobody joins with a device, so no student data is collected — classroom-safe by design.
import { S } from './store.js';
import { esc, go, shuffle, loadScript } from './ui.js';
import { objective } from './questions.js';
import { encode, appUrl } from './share.js';

const COLORS = ['bg-rose-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500'];
const SHAPES = ['▲', '◆', '●', '■'];
const SECONDS = 20;
const ASK = { tf: 'True or false?', cloze: 'Fill the blank', decide: 'Which concept fits?', debate: 'Someone claims this. Who is right?' };

export function viewLive(el, id) {
  const n = S.notes.find(x => x.id === id);
  if (!n) return go('#/');
  const qs = shuffle(objective(n.questions)).slice(0, 10);
  let i = 0, timer = null;
  const root = document.createElement('div');
  root.className = 'fixed inset-0 z-30 bg-slate-900 text-white flex flex-col';
  document.body.appendChild(root);
  const exit = () => { clearInterval(timer); root.remove(); go(`#/note/${id}`); };
  window.addEventListener('hashchange', () => { clearInterval(timer); root.remove(); }, { once: true });

  function intro() {
    root.innerHTML = `<div class="flex-1 flex flex-col items-center justify-center gap-6 p-8 text-center">
      <div class="text-7xl">🏙️</div><h1 class="text-4xl md:text-6xl font-black">${esc(n.title)}</h1>
      <p class="text-xl text-slate-300">${qs.length} questions · ${SECONDS}s each · answer out loud or by hands</p>
      <div id="qr" class="bg-white p-3 rounded-xl hidden"></div><p class="text-sm text-slate-400">Scan to play it later on your own phone (no sign-up)</p>
      <div class="flex gap-3"><button data-start class="bg-indigo-500 px-8 py-4 rounded-2xl text-2xl font-bold">Start</button><button data-exit class="px-6 py-4 rounded-2xl border border-slate-600">Exit</button></div></div>`;
    root.querySelector('[data-start]').onclick = () => show();
    root.querySelector('[data-exit]').onclick = exit;
    qrCode(root.querySelector('#qr'));
  }

  async function qrCode(box) {
    try {
      const payload = { t: n.title, by: 'Your class', d: n.district, qs: qs.slice(0, 6).map(q => ({ ty: q.type, p: q.prompt, o: q.options, a: q.answer, s: q.source, te: q.term })) };
      const url = appUrl('/c/' + await encode(payload));
      await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js');
      const qr = window.qrcode(0, 'L'); qr.addData(url); qr.make();
      box.innerHTML = qr.createImgTag(4, 0); box.classList.remove('hidden');
    } catch { /* QR is optional */ }
  }

  function show() {
    const q = qs[i];
    let left = SECONDS;
    root.innerHTML = `<div class="flex justify-between items-center p-4 text-slate-300"><span>${i + 1} / ${qs.length}</span><span id="t" class="text-4xl font-black text-white">${left}</span><button data-exit class="text-sm">✕ Exit</button></div>
      <div class="text-center text-indigo-300 font-semibold uppercase tracking-wider text-sm md:text-lg">${ASK[q.type]}</div>
      <div class="flex-1 flex items-center justify-center px-8"><h2 class="text-2xl md:text-5xl font-bold text-center leading-snug">${esc(q.prompt)}</h2></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 p-4">${q.options.map((o, k) => `<div data-o="${k}" class="${COLORS[k]} rounded-2xl p-5 text-xl md:text-3xl font-bold flex items-center gap-3 transition"><span>${SHAPES[k]}</span>${esc(o)}</div>`).join('')}</div>
      <div class="p-4 flex justify-center"><button data-reveal class="bg-white text-slate-900 px-8 py-3 rounded-2xl text-xl font-bold">Reveal</button></div>`;
    root.querySelector('[data-exit]').onclick = exit;
    const reveal = () => {
      clearInterval(timer);
      root.querySelectorAll('[data-o]').forEach(b => { if (q.options[+b.dataset.o] !== q.answer) b.classList.add('opacity-25'); else b.classList.add('ring-8', 'ring-white'); });
      const r = root.querySelector('[data-reveal]');
      if (!r) return;   // overlay already closed by a route change
      r.textContent = i + 1 < qs.length ? 'Next →' : 'Finish';
      r.onclick = () => { i += 1; i < qs.length ? show() : end(); };
    };
    root.querySelector('[data-reveal]').onclick = reveal;
    timer = setInterval(() => { left -= 1; const t = root.querySelector('#t'); if (t) t.textContent = left; if (left <= 0) reveal(); }, 1000);
  }

  function end() {
    root.innerHTML = `<div class="flex-1 flex flex-col items-center justify-center gap-6 text-center p-8"><div class="text-8xl">🏆</div>
      <h1 class="text-5xl font-black">Great round!</h1><p class="text-xl text-slate-300">Questions auto-generated from notes — double-check anything that looked off.</p>
      <button data-exit class="bg-indigo-500 px-8 py-4 rounded-2xl text-2xl font-bold">Done</button></div>`;
    root.querySelector('[data-exit]').onclick = exit;
  }

  el.innerHTML = '';
  intro();
}
