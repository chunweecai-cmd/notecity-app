// Onboarding with age/region gate, Me hub, privacy center, settings (optional AI boost).
import { S, save, wipe, isTeen, isOrg, isPro, exportData } from './store.js';
import { esc, go, btn, card, modal, toast } from './ui.js';
import { DEPARTMENTS } from './data.js';
import { SCENES, isOrgScene } from './scenes.js';
import { level } from './game.js';
import { getProxyBase, proxyCheck, SHARED_PROVIDER } from './ai.js';
import { restore } from './paddle.js';

const REGIONS = [['US', 'United States'], ['UK', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'], ['EU', 'EU / EEA'], ['OT', 'Somewhere else']];
const AGES = [['u13', 'Under 13'], ['13', '13–15'], ['16', '16–17'], ['18', '18 or older']];
const sel = (id, opts) => `<select id="${id}" class="w-full border rounded-xl px-3 py-2 text-sm bg-white"><option value="">Select…</option>${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`;

export function viewOnboard(el) {
  if (sessionStorage.getItem('nc_blocked')) return blocked(el, sessionStorage.getItem('nc_blocked'));
  el.innerHTML = `<div class="p-5 space-y-4 max-w-md mx-auto">
    <div class="text-center"><div class="text-6xl">✦</div><h1 class="text-2xl font-black">${S.profile?.guest ? 'Keep your progress' : 'NoteCity'}</h1><p class="text-sm text-slate-500">${S.profile?.guest ? 'Your notes stay. This unlocks AI boost, streaks and your city.' : 'Turn a talk, a page or a document into study notes and games.'}</p></div>
    <label class="block text-sm font-semibold">Nickname<input id="name" maxlength="20" class="mt-1 w-full border rounded-xl px-3 py-2 text-sm font-normal" placeholder="e.g. Sky (no full name needed)"></label>
    <label class="block text-sm font-semibold">Where do you live?${sel('region', REGIONS)}</label>
    <label class="block text-sm font-semibold">How old are you?${sel('age', AGES)}</label>
    <div class="text-sm font-semibold">I'm learning from</div>
    <div class="grid grid-cols-2 gap-2">${Object.entries(SCENES).map(([id, s], i) => `<label class="border rounded-xl p-3 text-sm flex gap-2"><input type="radio" name="mode" value="${id}" ${i ? '' : 'checked'}>${s.emoji} ${esc(s.label)}</label>`).join('')}</div>
    <div id="deptBox" class="hidden"><label class="block text-sm font-semibold">Team / department${sel('dept', DEPARTMENTS.map(d => [d, d]))}</label></div>
    <label class="flex gap-2 text-xs"><input type="checkbox" id="terms">I agree to the <a href="terms.html" target="_blank" class="text-indigo-600 underline">Terms</a> and <a href="privacy.html" target="_blank" class="text-indigo-600 underline">Privacy Policy</a>. I understand NoteCity's characters are AI, not people.</label>
    ${btn(S.profile?.guest ? 'Save &amp; continue' : 'Start learning', 'data-go', 'w-full bg-indigo-600 text-white')}
    <p class="text-[11px] text-slate-400 text-center">Prototype: everything is stored only in this browser. No account, no tracking, no ads.</p></div>`;
  el.querySelectorAll('[name=mode]').forEach(r => r.onchange = () => el.querySelector('#deptBox').classList.toggle('hidden', !['work', 'gov'].includes(r.value) || !r.checked));
  el.querySelector('[data-go]').onclick = () => {
    const v = id => el.querySelector('#' + id).value;
    const name = v('name').trim(), region = v('region'), age = v('age'), mode = el.querySelector('[name=mode]:checked').value;
    if (!name || !region || !age) return toast('Please fill in nickname, location and age');
    if (!el.querySelector('#terms').checked) return toast('Please accept the terms to continue');
    // Neutral age gate: block and remember for this session so the answer can't simply be changed (COPPA / UK Children's Code).
    if (age === 'u13') { sessionStorage.setItem('nc_blocked', 'u13'); S.profile = null; save(); return blocked(el, 'u13'); }
    if (region === 'EU' && age === '13') { sessionStorage.setItem('nc_blocked', 'eu'); S.profile = null; save(); return blocked(el, 'eu'); }
    if (isOrgScene(mode) && age !== '18') return toast('Workplace and community scenes are for adults (18+). Choose School / university instead.');
    S.profile = { name, region, age: age === '18' ? 'adult' : 'teen', mode, dept: ['work', 'gov'].includes(mode) ? v('dept') || DEPARTMENTS[0] : '', createdAt: Date.now() };
    save();
    const next = sessionStorage.getItem('nc_next') || '#/';
    sessionStorage.removeItem('nc_next');
    go(next);
    if (isTeen()) setTimeout(() => modal(`<h3 class="font-bold mb-2">Teen mode is on 🛡️</h3><ul class="text-sm list-disc pl-5 space-y-1"><li>Classmates see you as an anonymous student number.</li><li>Chat uses quick messages only; no private messages.</li><li>You can't publish legends or share your Note Twin publicly.</li><li>We'll remind you to take a break every few hours, and that characters are AI.</li></ul>`), 300);
  };
}

function blocked(el, why) {
  el.innerHTML = `<div class="p-8 text-center space-y-3 max-w-md mx-auto"><div class="text-6xl">🌱</div>
    <h1 class="text-xl font-bold">${why === 'u13' ? 'NoteCity is for ages 13 and up' : 'Not available yet for under-16s in the EU'}</h1>
    <p class="text-sm text-slate-500">${why === 'u13' ? 'Ask your teacher about our classroom version, which schools set up for younger students.' : 'We\'re working on a parent-consent flow. Please check back soon.'}</p></div>`;
}

export function viewMe(el) {
  const p = S.profile;
  const link = (icon, label, href, sub = '') => `<a href="${href}" class="flex items-center gap-3 py-3 border-b last:border-0"><i class="fa ${icon} w-5 text-slate-500"></i><div class="flex-1"><div class="text-sm font-semibold">${label}</div>${sub ? `<div class="text-[11px] text-slate-500">${sub}</div>` : ''}</div><i class="fa fa-angle-right text-slate-300"></i></a>`;
  el.innerHTML = `<div class="p-4 space-y-4">
    ${card(`<div class="flex items-center gap-3"><div class="text-4xl">🧑‍🚀</div><div><div class="font-bold">${esc(p.name)}</div>
      <div class="text-xs text-slate-500">Lv ${level(S.prog.xp)} · ${SCENES[p.mode]?.emoji || '🎓'} ${esc(SCENES[p.mode]?.label || 'School / university')}${p.dept ? ' · ' + esc(p.dept) : ''} · ${p.region} · ${isTeen() ? 'Teen mode 🛡️' : 'Adult'}</div>
      <div class="text-xs mt-1">${isPro() ? '<span class="bg-amber-100 text-amber-700 px-2 rounded">PRO (demo)</span>' : '<span class="bg-slate-100 px-2 rounded">Free</span>'}</div></div></div>`)}
    ${card([
      link('fa-star', 'Plans & pricing', '#/pricing', isPro() ? 'Manage or cancel' : 'Unlimited recordings, scans and smart replies'),
      link('fa-shield', 'Privacy center', '#/privacy', 'See, export or delete everything'),
      link('fa-magic', 'AI boost', '#/settings', 'Optional: smarter summaries and feedback'),
      isOrg() ? link('fa-bar-chart', 'Team dashboard', '#/admin', 'Aggregated training progress, never individual scores') : '',
      link('fa-envelope-o', 'Weekly letter', '#/letter'),
      link('fa-file-text-o', 'Terms, privacy & refunds', '#/legal', 'Contact: support@notecity.app')
    ].join(''))}
    <details class="bg-white border border-slate-200 rounded-2xl">
      <summary class="px-4 py-3 text-sm font-semibold cursor-pointer flex items-center justify-between">Restore a purchase <span class="text-slate-400 text-xs">new device?</span></summary>
      <div class="px-4 pb-4 space-y-2">
        <p class="text-[11px] text-slate-500">Paid on another device? Enter the email you used at checkout and the last 4 characters of the Paddle order ID from your receipt.</p>
        <input id="rEmail" type="email" placeholder="Email used at checkout" class="w-full border rounded-xl px-3 py-2 text-sm">
        <input id="rTail" maxlength="8" placeholder="Last 4 of order ID" class="w-full border rounded-xl px-3 py-2 text-sm">
        <button data-restore class="w-full bg-slate-900 text-white rounded-xl py-2 text-sm font-semibold">Restore</button>
      </div>
    </details>
  </div>`;
  const rb = el.querySelector('[data-restore]');
  if (rb) rb.onclick = async () => {
    rb.disabled = true;
    await restore(el.querySelector('#rEmail').value, el.querySelector('#rTail').value);
    rb.disabled = false;
    viewMe(el);
  };
}

export function viewPrivacy(el) {
  const memOn = !S.settings.memoryOff;
  el.innerHTML = `<div class="p-4 space-y-4"><a href="#/me" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Me</a><h1 class="text-xl font-bold">Privacy center</h1>
    ${card(`<div class="font-semibold text-sm mb-1">What we store</div><ul class="text-xs text-slate-600 list-disc pl-5 space-y-1">
      <li>Your nickname, region, age band and mode</li><li>${S.notes.length} notes (text only — never audio or photos)</li><li>Game progress and ${S.npc.events.length} memory events</li>
      <li>All of it stays in this browser (localStorage). We have no accounts and keep no copy of your notes.</li>
      <li>Anonymous visit counts: opening the app, building a note or finishing a quiz adds 1 to a daily total, with a coarse source like "reddit" or "direct". No IP address, cookie or ID is stored.</li></ul>`)}
    ${card(`<div class="font-semibold text-sm mb-1">Who else may process data</div><ul class="text-xs text-slate-600 list-disc pl-5 space-y-1">
      <li>Your browser's speech service, only while you record (Chrome uses Google)</li>
      <li>AI boost, only if you turn it on: the text you submit passes through our Cloudflare endpoint (not stored) to ${esc(SHARED_PROVIDER)}, under DeepSeek's API terms. With your own key, it goes to the provider you chose instead.</li>
      <li>Cloudflare, which hosts the app; public CDNs that deliver its code (jsDelivr, Tailwind)</li></ul>
      <p class="text-xs mt-2"><b>We do not sell or share personal information</b>, use ad trackers, build voiceprints or detect emotions.</p>`)}
    ${card(`<div class="flex justify-between items-center"><div><div class="font-semibold text-sm">Character memory</div><div class="text-[11px] text-slate-500">Lets characters remember your recent quests</div></div>
      <input type="checkbox" id="mem" class="w-5 h-5" ${memOn ? 'checked' : ''}></div>
      <div class="mt-3 flex gap-2 flex-wrap">${btn('Clear memory', 'data-clearmem', 'bg-white border text-slate-700')}${btn('Clear chats', 'data-clearchat', 'bg-white border text-slate-700')}</div>`)}
    ${card(`<div class="font-semibold text-sm mb-2">Your rights (GDPR / UK GDPR / CCPA / PIPEDA / Privacy Act)</div>
      <div class="flex gap-2 flex-wrap">${btn('<i class="fa fa-download mr-1"></i> Export my data', 'data-export', 'bg-white border text-slate-700')}${btn('<i class="fa fa-trash mr-1"></i> Delete everything', 'data-wipe', 'bg-rose-600 text-white')}</div>`)}
  </div>`;
  el.querySelector('#mem').onchange = e => { S.settings.memoryOff = !e.target.checked; save(); toast(e.target.checked ? 'Memory on' : 'Memory off'); };
  el.querySelector('[data-clearmem]').onclick = () => { S.npc.events = []; S.npc.weak = {}; save(); toast('Memory cleared'); viewPrivacy(el); };
  el.querySelector('[data-clearchat]').onclick = () => { S.npc.threads = {}; S.classChat = []; save(); toast('Chats cleared'); };
  el.querySelector('[data-export]').onclick = exportData;
  el.querySelector('[data-wipe]').onclick = () => {
    const { el: box } = modal(`<p class="font-semibold mb-2">Delete everything?</p><p class="text-sm text-slate-500 mb-4">All notes, progress, memory and settings in this browser are permanently erased.</p>${btn('Yes, delete', 'data-yes', 'bg-rose-600 text-white')}`);
    box.querySelector('[data-yes]').onclick = () => { wipe(); location.hash = '#/onboard'; location.reload(); };
  };
}

export function viewSettings(el) {
  const a = Object.assign({ mode: 'own', base: '', key: '', model: '' }, S.settings.ai);
  const proxy = a.mode === 'proxy';
  el.innerHTML = `<div class="p-4 space-y-4"><a href="#/me" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Me</a><h1 class="text-xl font-bold">AI boost (optional)</h1>
    <p class="text-sm text-slate-600">NoteCity works fully without AI: notes, questions and characters run on free on-device rules. AI boost adds smarter summaries, explain-feedback and character replies.</p>
    ${isTeen() ? card('<p class="text-sm">AI boost is not available in teen mode, so your notes are never sent to a third-party AI.</p>') : card(`
      <div class="text-xs font-semibold mb-1">Where does the AI run?</div>
      <label class="flex gap-2 items-start text-sm p-2 rounded-xl border ${proxy ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200'}"><input type="radio" name="mode" value="proxy" ${proxy ? 'checked' : ''} class="mt-0.5">
        <span><b>Use NoteCity's shared endpoint</b><br><span class="text-xs text-slate-500">No key needed. Your text goes through our endpoint (nothing stored) to ${esc(SHARED_PROVIDER)}. Rate-limited with a daily cap; when it's reached, on-device rules take over.</span></span></label>
      <label class="flex gap-2 items-start text-sm p-2 rounded-xl border mt-2 ${proxy ? 'border-slate-200' : 'border-indigo-500 bg-indigo-50/50'}"><input type="radio" name="mode" value="own" ${proxy ? '' : 'checked'} class="mt-0.5">
        <span><b>Use my own provider key</b><br><span class="text-xs text-slate-500">Any OpenAI-compatible API. Stored only in this browser, sent only to that provider.</span></span></label>
      <div id="proxyBox" class="mt-3 ${proxy ? '' : 'hidden'}">
        <div class="text-xs text-slate-500">Endpoint: <code id="proxyUrl" class="text-[11px]">…</code></div>
        <div class="mt-2 flex items-center gap-2">${btn('Test connection', 'data-test', 'bg-white border text-slate-700')}<span id="testMsg" class="text-xs text-slate-500"></span></div>
      </div>
      <div id="ownBox" class="mt-3 ${proxy ? 'hidden' : ''}">
        <label class="block text-xs font-semibold">API base URL<input id="base" value="${esc(a.base)}" class="mt-1 w-full border rounded-xl px-3 py-2 text-sm font-normal" placeholder="https://api.example.com/v1"></label>
        <label class="block text-xs font-semibold mt-2">Model<input id="model" value="${esc(a.model)}" class="mt-1 w-full border rounded-xl px-3 py-2 text-sm font-normal" placeholder="model name"></label>
        <label class="block text-xs font-semibold mt-2">API key<input id="key" type="password" value="${esc(a.key)}" autocomplete="off" class="mt-1 w-full border rounded-xl px-3 py-2 text-sm font-normal"></label>
      </div>
      <label class="flex gap-2 text-xs mt-3"><input type="checkbox" id="consent" ${a.consent ? 'checked' : ''}>I understand the note text and messages I send will be processed by the selected AI provider under its own terms (shared endpoint: ${esc(SHARED_PROVIDER)}). I won't paste personal or confidential information.</label>
      <label class="flex gap-2 text-sm mt-2 font-semibold"><input type="checkbox" id="on" ${a.on ? 'checked' : ''}>Turn on AI boost</label>
      <div class="mt-3">${btn('Save', 'data-save')}</div>`)}
  </div>`;
  const q = id => el.querySelector('#' + id);
  // The lookup is async: by the time it resolves the user may have left Settings, so write only if
  // the node is still on the page (writing blindly threw and tripped the error bar).
  const proxyEl = q('proxyUrl');
  if (proxyEl) getProxyBase().then(b => { if (proxyEl.isConnected) proxyEl.textContent = b; });
  el.querySelectorAll('input[name="mode"]').forEach(r => r.onchange = () => {
    const p = el.querySelector('input[name="mode"]:checked').value === 'proxy';
    q('proxyBox').classList.toggle('hidden', !p);
    q('ownBox').classList.toggle('hidden', p);
  });
  const t = el.querySelector('[data-test]');
  if (t) t.onclick = async () => {
    const m = q('testMsg'); m.textContent = 'Checking…';
    try { await proxyCheck(await getProxyBase()); m.textContent = '✓ Worker online'; m.className = 'text-xs text-emerald-600'; }
    catch { m.textContent = '✗ Not reachable yet — see the setup guide'; m.className = 'text-xs text-rose-600'; }
  };
  const s = el.querySelector('[data-save]');
  if (s) s.onclick = () => {
    const on = q('on').checked, consent = q('consent').checked;
    const mode = el.querySelector('input[name="mode"]:checked').value;
    if (on && !consent) return toast('Please tick the consent box first');
    S.settings.ai = {
      on, consent, mode,
      base: mode === 'proxy' ? '' : q('base').value.trim().replace(/\/$/, ''),
      model: mode === 'proxy' ? 'notecity' : q('model').value.trim(),
      key: mode === 'proxy' ? '' : q('key').value.trim()
    };
    save(); toast(on ? 'AI boost saved' : 'Saved (AI boost off)');
  };
}
