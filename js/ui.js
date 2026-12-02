// Small DOM / utility helpers shared by all views.

export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const go = h => { location.hash = h; };

export function today(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Deterministic PRNG so simulated classmates / daily puzzle are stable per day.
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const pick = (arr, rand = Math.random) => arr[Math.floor(rand() * arr.length)];

export function toast(msg, ms = 2400) {
  const el = document.createElement('div');
  el.className = 'fixed left-1/2 -translate-x-1/2 bottom-24 z-50 bg-slate-900 text-white text-sm px-4 py-2 rounded-full shadow-lg';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

export function modal(html) {
  const wrap = document.createElement('div');
  wrap.className = 'fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-3';
  wrap.innerHTML = `<div class="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 relative">
    <button data-close class="absolute right-3 top-3 text-slate-400 hover:text-slate-700" aria-label="Close"><i class="fa fa-times fa-lg"></i></button>${html}</div>`;
  const close = () => wrap.remove();
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(wrap);
  return { el: wrap, close };
}

const scripts = {};
const inject = src => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('Failed to load ' + src)); };
  document.head.appendChild(s);
});
// jsDelivr first, unpkg as fallback (same npm paths).
export function loadScript(src) {
  scripts[src] ??= inject(src).catch(() => inject(src.replace('https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/')));
  return scripts[src];
}

export const aiBadge = '<span class="ml-1 text-[10px] font-bold bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded" title="This character is an AI, not a real person">AI</span>';

export function avatar(npc, size = 'w-10 h-10 text-xl') {
  return `<div class="${size} rounded-full flex items-center justify-center shrink-0" style="background:${npc.bg}">${npc.emoji}</div>`;
}

export function bar(pct, color = 'bg-indigo-500', h = 'h-2') {
  const p = Math.max(0, Math.min(100, pct));
  return `<div class="w-full bg-slate-200 rounded-full ${h} overflow-hidden"><div class="${color} ${h} rounded-full transition-all" style="width:${p}%"></div></div>`;
}

export const card = (inner, cls = '') => `<div class="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 ${cls}">${inner}</div>`;
export const btn = (label, attrs = '', cls = 'bg-indigo-600 text-white') =>
  `<button ${attrs} class="${cls} px-4 py-2 rounded-xl font-semibold text-sm active:scale-95 transition disabled:opacity-40">${label}</button>`;

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
  catch { modal(`<p class="text-sm mb-2">Copy this:</p><textarea class="w-full border rounded p-2 text-xs h-32">${esc(text)}</textarea>`); }
}
