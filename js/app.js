// Router + app shell (header stats, bottom nav) + teen break reminder.
import { S, save, isTeen, isLanding, ensureGuest } from './store.js';
import { esc, modal, today } from './ui.js';
import { level } from './game.js';
import { viewHome, viewNotes } from './views-home.js';
import { viewWorld, viewNote, viewLetter, viewPet } from './views-city.js';
import { viewAdd } from './views-add.js';
import { viewPlayHub, viewQuiz, viewMonsters, viewDaily, viewBoss, viewChallenge } from './views-play.js';
import { viewSwipe, viewImposter } from './views-games.js';
import { viewSeason, viewShop } from './views-season.js';
import { viewLive } from './live.js';
import { viewSocial, viewNpc } from './views-social.js';
import { viewTwin, viewGuestTwin } from './views-twin.js';
import { viewOnboard, viewMe, viewPrivacy, viewSettings } from './views-me.js';
import { viewPricing, viewAdmin, viewLegal } from './views-pay.js';
import { viewBox } from './blindbox.js';
// 命名空间导入：即使浏览器缓存到旧版 paddle.js、缺少某个导出，也只是那个功能不可用，
// 不会因为模块链接失败让整站白屏（2026-12-07 就是这样全站崩的）。
import * as paddle from './paddle.js';
import { initAds, adEvent } from './analytics.js';

// [pattern, view, guest-allowed]
const ROUTES = [
  [/^\/c\/(.+)$/, viewChallenge, true],
  [/^\/t\/(.+)$/, viewGuestTwin, true],
  [/^\/legal$/, viewLegal, true],
  [/^\/onboard$/, viewOnboard, true],
  [/^\/?$/, viewHome, true],
  [/^\/notes$/, viewNotes],
  [/^\/world$/, viewWorld],
  [/^\/add$/, viewAdd],
  [/^\/note\/(\w+)$/, viewNote],
  [/^\/quiz\/(dungeon|duo|ghost)\/(\w+)$/, viewQuiz],
  [/^\/twin\/(\w+)$/, viewTwin],
  [/^\/live\/(\w+)$/, viewLive],
  [/^\/play$/, viewPlayHub],
  [/^\/swipe(?:\/(\w+))?$/, viewSwipe],
  [/^\/imposter(?:\/(\w+))?$/, viewImposter],
  [/^\/monsters$/, viewMonsters],
  [/^\/pet$/, viewPet],
  [/^\/daily$/, viewDaily],
  [/^\/boss$/, viewBoss],
  [/^\/season$/, viewSeason],
  [/^\/shop$/, viewShop],
  [/^\/letter$/, viewLetter],
  [/^\/social$/, viewSocial],
  [/^\/npc\/(\w+)$/, viewNpc],
  [/^\/box$/, viewBox],
  [/^\/me$/, viewMe],
  [/^\/privacy$/, viewPrivacy],
  [/^\/settings$/, viewSettings],
  [/^\/pricing$/, viewPricing, true],
  [/^\/admin$/, viewAdmin]
];

const NAV = [['#/', 'fa-home', 'Home'], ['#/notes', 'fa-book', 'Library'], ['#/play', 'fa-gamepad', 'Arcade'], ['#/me', 'fa-user', 'Me']];

function shell(path, guest) {
  const head = document.getElementById('head'), nav = document.getElementById('nav');
  // The marketing landing gets a wide canvas on desktop; app screens stay phone-width.
  // Landing is one shared rule (store.isLanding) so the shell and viewHome can never disagree about
  // which page is being shown — that mismatch put the landing inside the phone shell once.
  const landing = path === '/' && isLanding();
  document.body.classList.toggle('nc-wide', landing);
  const brand = `<a href="#/" class="flex items-center gap-1.5 flex-1"><span class="text-lg">✦</span><span class="display font-black text-[17px] text-slate-900 tracking-tight">NoteCity</span></a>`;
  // Bare shell (no stats, no nav) on the landing and for anyone without a profile. `guest` routes
  // (home, onboard, challenge links) are real destinations for signed-in users, so they keep the
  // stats header and the bottom nav.
  // D9: a guest who has not finished a first run sees one path only — no nav to wander off through.
  const firstRun = S.profile?.guest && !S.pet?.rarity && !(S.monsters || []).length && !(S.tamed || []).length;
  if (!S.profile || landing || firstRun) {
    head.innerHTML = `<div class="px-4 py-2.5 flex items-center">${brand}<span class="nc-chip">beta</span></div>`;
    nav.innerHTML = ''; nav.classList.add('hidden');
    return;
  }
  const p = S.prog;
  head.innerHTML = `<div class="px-4 py-2.5 flex items-center gap-3 text-sm">${brand}
    <span title="Streak">🔥${p.streak}</span><span title="Coins">🪙${p.coins}</span><span class="bg-indigo-100 text-indigo-700 rounded-full px-2 font-semibold">Lv ${level(p.xp)}</span><span class="nc-chip">beta</span></div>`;
  const top = '/' + (path.split('/')[1] || '');
  const active = { '/': '#/', '/world': '#/', '/letter': '#/', '/notes': '#/notes', '/add': '#/notes', '/note': '#/notes', '/play': '#/play', '/quiz': '#/play', '/monsters': '#/play', '/daily': '#/play', '/boss': '#/play', '/swipe': '#/play', '/imposter': '#/play', '/season': '#/play', '/shop': '#/play', '/social': '#/play', '/circles': '#/play', '/npc': '#/play', '/box': '#/play', '/twin': '#/play' }[top] || '#/me';
  nav.classList.remove('hidden');
  nav.innerHTML = NAV.map(([h, icon, label]) => `<a href="${h}" class="flex-1 text-center py-2 text-[11px] ${h === active ? 'text-indigo-600 font-semibold' : 'text-slate-400'}"><i class="fa ${icon} text-lg block"></i>${label}</a>`).join('');
}

function route() {
  const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  const view = document.getElementById('view');
  for (const [re, fn, guest] of ROUTES) {
    const m = path.match(re);
    if (!m) continue;
    // Capture links (#/add?t=…) open straight into the tool with a guest profile; the setup form comes later.
    if (!guest && !S.profile && !(path === '/add' && ensureGuest())) { location.hash = '#/onboard'; return; }
    if (path === '/onboard' && S.profile && !S.profile.guest) { location.hash = '#/'; return; }
    shell(path, guest);
    window.scrollTo(0, 0);
    // Rendering state is exposed on <body> so scripts/layout-check.mjs (and a curious human in
    // devtools) can tell "this route finished rendering" from "still loading" or "it threw".
    document.body.dataset.route = path;
    delete document.body.dataset.renderError;
    try { fn(view, ...m.slice(1)); } catch (err) { console.error(err); document.body.dataset.renderError = err.message; view.innerHTML = `<div class="p-6 text-sm text-rose-600">Something went wrong: ${esc(err.message)}</div>`; }
    return;
  }
  location.hash = '#/';
}

// Teen mode: every 3 hours of use, remind the user to take a break and that characters are AI (California SB 243).
const BREAK_MIN = 180;
function tick() {
  if (!S.profile || document.hidden) return;
  if (S.session.day !== today()) S.session = { day: today(), minutes: 0 };
  S.session.minutes += 1; save();
  if (isTeen() && S.session.minutes % BREAK_MIN === 0) {
    modal(`<div class="text-center space-y-2"><div class="text-5xl">🌿</div><h3 class="font-bold">Time for a break</h3>
      <p class="text-sm text-slate-600">You've been studying for ${S.session.minutes / 60} hours today. Stretch, drink some water, look outside. Reminder: Kiri and the other characters are AI, not people.</p></div>`);
  }
}

// New-deploy notice: static hosts cache old JS; offer a one-click refresh instead of a mystery.
const BUILD = '20261209b';
async function checkBuild() {
  if (document.getElementById('nc-build')) return;
  try {
    const j = await (await fetch('version.json', { cache: 'no-store' })).json();
    if (!j.build || j.build === BUILD) return;
    const d = document.createElement('div');
    d.id = 'nc-build';
    d.className = 'fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs rounded-full px-4 py-2 shadow-lg whitespace-nowrap';
    d.innerHTML = 'A new version is ready <button class="underline font-semibold ml-1">Refresh</button>';
    d.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(d);
  } catch {}
}

// If something throws outside a view (module load, timer, stray promise), leave the user a way out
// instead of a dead white page: one plain bar, one button, and a hit for the daily monitor.
let brokeOnce = false;
function broke() {
  if (brokeOnce) return;
  brokeOnce = true;
  try { window.ncHit && window.ncHit('ui_error'); } catch {}
  const d = document.createElement('div');
  d.className = 'fixed inset-x-3 bottom-24 z-50 rounded-2xl bg-slate-900 text-white text-sm px-4 py-3 shadow-lg flex items-center gap-3';
  d.innerHTML = '<span class="flex-1">Something broke on this screen. Your notes are still saved in this browser.</span><button class="underline font-semibold shrink-0">Reload</button>';
  d.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(d);
}
window.addEventListener('error', e => {
  // Cross-origin scripts (the CDN) only ever say "Script error." — not ours to report.
  if (e.message === 'Script error.' || (e.filename && !e.filename.includes(location.host))) return;
  broke();
});
window.addEventListener('unhandledrejection', () => broke());

window.addEventListener('hashchange', route);
setInterval(tick, 60000);
paddle.handleReturn?.();
paddle.bootstrapHostedCheckout?.();
window.adEvent = adEvent;
initAds();
route();
setTimeout(checkBuild, 3000);
setInterval(checkBuild, 300000);
