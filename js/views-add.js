// Add a note: 4 inputs (record / photo / text & PDF / captions) -> one generation pipeline.
import { S, save, quota, useQuota, isPro, isTeen, isGuest } from './store.js';
import { esc, go, toast, btn, card, bar } from './ui.js';
import { SAMPLES } from './data.js';
import { sceneOf } from './scenes.js';
import { makeNote, speechSupported, startDictation, ocrImages, readDocument, cleanCaptions, MAX_CHARS } from './ingest.js';
import { aiReady, isProxy, enableSharedAI, SHARED_PROVIDER } from './ai.js';
import { logEvent } from './npc.js';

const TABS = [
  { id: 'rec', label: 'Talk', icon: 'fa-microphone' },
  { id: 'photo', label: 'Page', icon: 'fa-camera' },
  { id: 'doc', label: 'Document', icon: 'fa-file-text-o' },
  { id: 'link', label: 'Captions', icon: 'fa-link' }
];

let tab = 'rec', stopRec = null;

export function viewAdd(el) {
  if (stopRec) { stopRec(); stopRec = null; }
  const sc = sceneOf(S.profile?.mode);
  const who = sc.speaker;
  const q = new URLSearchParams((location.hash.split('?')[1] || ''));
  if (q.get('t')) tab = q.get('t') === 'sample' ? 'rec' : q.get('t');
  el.innerHTML = `<div class="p-4 space-y-4">
    <h1 class="text-xl font-bold">What did you learn? <span class="text-xs font-normal text-slate-400">${sc.emoji} ${esc(sc.label)}</span></h1>
    <div class="grid grid-cols-4 gap-2">${TABS.map(t => `<button data-tab="${t.id}" class="rounded-xl py-2 text-xs font-semibold ${t.id === tab ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border'}"><i class="fa ${t.icon} block text-lg mb-1"></i>${t.label}</button>`).join('')}</div>
    <div id="pane"></div>
    ${aiOffer()}
    <div>
      <input id="title" maxlength="80" class="w-full border rounded-xl px-3 py-2 text-sm mb-2" placeholder="Title (optional)">
      <textarea id="text" rows="8" class="w-full border rounded-xl p-3 text-sm" placeholder="Your note text appears here. You can edit it before generating."></textarea>
      <div class="flex justify-between text-[11px] text-slate-400 mt-1"><span id="count">0 / ${MAX_CHARS}</span>
        <span>Engine: ${aiReady() ? (isProxy() ? 'AI boost' : 'AI boost (your own key)') : 'free on-device rules'}</span></div>
    </div>
    <label class="flex gap-2 items-start text-xs text-slate-500"><input type="checkbox" id="own" class="mt-0.5">
      <span>This is material I'm allowed to study from — my own notes, a class I attended, or something I have permission to use. Not a paid course I'd be copying for others.</span></label>
    <div class="flex gap-2 flex-wrap">${btn('<i class="fa fa-magic mr-1"></i> Build my quest', 'id="gen"')}
      ${btn('Try a sample', 'id="sample"', 'bg-white border text-slate-700')}</div>
    <p class="text-[11px] text-slate-400">Notes stay in this browser. Only upload material you have the right to use — not someone else's paid course content. Record ${esc(who)} only with the permission of everyone speaking.</p>
  </div>`;
  const ta = el.querySelector('#text');
  const count = () => { const c = el.querySelector('#count'); if (c) c.textContent = `${ta.value.length} / ${MAX_CHARS}`; };
  ta.oninput = count;
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; viewAdd(el); });
  // Text pasted on the landing page arrives here once, then is cleared.
  const draft = sessionStorage.getItem('nc_draft');
  if (draft) { ta.value = draft; count(); sessionStorage.removeItem('nc_draft'); }
  el.querySelector('#sample').onclick = () => {
    const s = SAMPLES[sc.sample];
    el.querySelector('#title').value = s.title; ta.value = s.text; count();
  };
  el.querySelector('#gen').onclick = () => generate(el);
  const on = el.querySelector('[data-aion]');
  if (on) on.onclick = () => { enableSharedAI(); save(); toast('AI boost on'); keepDraft(el, () => viewAdd(el)); };
  const no = el.querySelector('[data-aino]');
  if (no) no.onclick = () => { sessionStorage.setItem('nc_ai_offer', 'no'); el.querySelector('#aiOffer').remove(); };
  pane(el.querySelector('#pane'), ta, count);
  // Sample is our own text, so the copyright tick is pre-checked: one tap from the home page to a ready quest.
  if (q.get('t') === 'sample') { el.querySelector('#sample').click(); el.querySelector('#own').checked = true; }
}

function quotaLine(kind) {
  if (isPro()) return '<span class="text-emerald-600">Pro · unlimited</span>';
  const left = quota(kind);
  return `${left > 0 ? left : 0} free this week · <a href="#/pricing" class="text-indigo-600 underline">Go Pro</a>`;
}

function paywall(kind) {
  if (quota(kind) > 0) return false;
  showPaywall(kind);
  return true;
}
function showPaywall(kind) {
  const what = { rec: 'recordings', photo: 'photo scans', doc: 'documents' }[kind];
  toast(`You've used this week's free ${what}. Pro removes the limit.`);
  go('#/pricing');
}

function pane(p, ta, count) {
  const set = t => { ta.value = t; count(); };
  if (tab === 'rec') {
    if (!speechSupported()) {
      p.innerHTML = card(`<p class="text-sm">Live recording needs Chrome or Edge on desktop/Android. You can still paste a transcript below, or use the Captions tab.</p>`);
      return;
    }
    p.innerHTML = card(`<div class="text-xs text-slate-500 mb-2">${quotaLine('rec')}</div>
      <label class="flex gap-2 items-start text-xs mb-2"><input type="checkbox" id="consent" class="mt-0.5">
        <span>Everyone being recorded knows and agrees (required in all-party consent states such as California, and under GDPR). I'm allowed to record here.</span></label>
      <p class="text-[11px] text-amber-700 bg-amber-50 rounded-lg p-2 mb-3"><i class="fa fa-info-circle"></i> Your browser's speech service turns audio into text (in Chrome, audio is processed by Google). NoteCity never stores the audio — only the text below. No voiceprints are created.</p>
      <div class="flex items-center gap-3">${btn('<i class="fa fa-circle mr-1"></i> Start', 'id="rec"', 'bg-rose-600 text-white')}
        <span id="recstate" class="text-sm text-slate-500"></span></div>
      <div id="interim" class="text-xs text-slate-400 italic mt-2"></div>`);
    const b = p.querySelector('#rec'), st = p.querySelector('#recstate');
    b.onclick = () => {
      if (stopRec) { stopRec(); stopRec = null; b.innerHTML = '<i class="fa fa-circle mr-1"></i> Start'; return; }
      if (!p.querySelector('#consent').checked) return toast('Please confirm everyone agreed to be recorded');
      if (paywall('rec')) return;
      useQuota('rec');
      const before = ta.value ? ta.value + ' ' : '';
      stopRec = startDictation((fin, interim) => { set(before + fin); const i = p.querySelector('#interim'); if (i) i.textContent = interim; },
        (state, err) => {
          st.innerHTML = state === 'recording' ? '<span class="text-rose-600 animate-pulse">● Recording</span>' : state === 'error' ? `Error: ${esc(err)}` : 'Stopped';
          if (state === 'stopped') { stopRec = null; b.innerHTML = '<i class="fa fa-circle mr-1"></i> Start'; }
        });
      b.innerHTML = '<i class="fa fa-stop mr-1"></i> Stop';
    };
  } else if (tab === 'photo') {
    p.innerHTML = card(`<div class="text-xs text-slate-500 mb-2">${quotaLine('photo')}</div>
      <p class="text-sm mb-2">Snap your paper notes, worksheet or textbook page. Text is read on your device (no upload).</p>
      <input type="file" id="img" accept="image/*" capture="environment" multiple class="text-sm">
      <div id="ocrp" class="mt-3"></div>`);
    p.querySelector('#img').onchange = async e => {
      const files = [...e.target.files].slice(0, 5);
      if (!files.length) return;
      if (quota('photo') < files.length) return showPaywall('photo');
      const pr = p.querySelector('#ocrp');
      pr.innerHTML = `<div class="text-xs mb-1">Reading… (first run downloads ~10 MB language data)</div>${bar(0)}`;
      try {
        const txt = await ocrImages(files, pct => { pr.innerHTML = `<div class="text-xs mb-1">Reading… ${pct}%</div>${bar(pct)}`; });
        useQuota('photo', files.length);
        set(ta.value ? ta.value + '\n\n' + txt : txt);
        pr.innerHTML = '<div class="text-xs text-emerald-600">Done. Check the text below — fix anything the scanner misread.</div>';
      } catch (err) { pr.innerHTML = `<div class="text-xs text-rose-600">${esc(err.message)}</div>`; }
    };
  } else if (tab === 'doc') {
    p.innerHTML = card(`<div class="text-xs text-slate-500 mb-2">${quotaLine('doc')}</div>
      <p class="text-sm mb-2">Condense a reading, chapter or handbook (PDF / TXT, up to 40 pages), or just paste text below.</p>
      <input type="file" id="doc" accept=".pdf,.txt,.md,text/plain,application/pdf" class="text-sm"><div id="docp" class="mt-3"></div>`);
    p.querySelector('#doc').onchange = async e => {
      const f = e.target.files[0];
      if (!f || paywall('doc')) return;
      const pr = p.querySelector('#docp');
      try {
        const txt = await readDocument(f, pct => { pr.innerHTML = bar(pct); });
        useQuota('doc');
        set(txt.slice(0, MAX_CHARS));
        if (!p.ownerDocument.querySelector('#title').value) p.ownerDocument.querySelector('#title').value = f.name.replace(/\.\w+$/, '');
        pr.innerHTML = `<div class="text-xs text-emerald-600">Loaded ${txt.length.toLocaleString()} characters${txt.length > MAX_CHARS ? ' (trimmed)' : ''}.</div>`;
      } catch (err) { pr.innerHTML = `<div class="text-xs text-rose-600">${esc(err.message)}</div>`; }
    };
  } else {
    p.innerHTML = card(`<p class="text-sm mb-2">Lecture video or recorded meeting? Open its transcript / captions (YouTube: ⋯ → Show transcript; Zoom/Teams/Panopto: download .vtt) and paste it here. Timestamps are removed automatically.</p>
      <textarea id="cap" rows="4" class="w-full border rounded-xl p-2 text-xs" placeholder="00:00:01.000 --> 00:00:04.000&#10;today we're going to talk about..."></textarea>
      <div class="mt-2">${btn('Clean & use', 'id="clean"', 'bg-white border text-slate-700')}</div>`);
    p.querySelector('#clean').onclick = () => {
      const raw = p.querySelector('#cap').value;
      if (!raw.trim()) return toast('Paste captions first');
      set(cleanCaptions(raw));
    };
  }
}

// One-tap opt-in to the shared endpoint. The button itself is the consent, so the provider is named on the card.
function aiOffer() {
  if (isGuest()) return `<a href="#/onboard" class="block text-xs text-slate-500 bg-white border border-slate-100 rounded-2xl p-3"><i class="fa fa-magic text-indigo-600 mr-1"></i> Want smarter notes? <b class="text-indigo-600">20-second setup unlocks AI boost →</b></a>`;
  if (aiReady() || isTeen() || sessionStorage.getItem('nc_ai_offer') === 'no') return '';
  return card(`<div id="aiOffer"><div class="font-semibold text-sm"><i class="fa fa-magic text-indigo-600 mr-1"></i> Smarter notes with AI boost?</div>
    <p class="text-xs text-slate-600 mt-1">Better summaries, key ideas and feedback on your explanations. Free, no key needed.
      The text you submit goes through our endpoint (nothing stored) to ${esc(SHARED_PROVIDER)}. Don't paste personal or confidential information.</p>
    <div class="flex gap-2 mt-2 items-center">${btn('Turn on AI boost', 'data-aion')}<button data-aino class="text-xs text-slate-500 underline">No thanks</button>
      <a href="#/settings" class="text-xs text-slate-500 underline ml-auto">Options</a></div></div>`);
}

// Re-render without losing what the user already typed.
function keepDraft(el, render) {
  const t = el.querySelector('#title').value, x = el.querySelector('#text').value;
  render();
  el.querySelector('#title').value = t; el.querySelector('#text').value = x;
  el.querySelector('#text').dispatchEvent(new Event('input'));
}

async function generate(el) {
  if (stopRec) { stopRec(); stopRec = null; }
  const own = el.querySelector('#own');
  if (own && !own.checked) {
    const lab = own.closest('label');
    lab.classList.add('ring-2', 'ring-rose-400', 'rounded-lg', 'p-1', 'bg-rose-50', 'text-rose-700');
    lab.scrollIntoView({ behavior: 'smooth', block: 'center' });
    own.focus();
    toast('Tick the box above first — confirm this is material you can study from.', 3500);
    own.onchange = () => { if (own.checked) { lab.classList.remove('ring-2', 'ring-rose-400', 'bg-rose-50', 'text-rose-700'); generate(el); } };
    return;
  }
  const b = el.querySelector('#gen');
  b.disabled = true; b.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Building…';
  try {
    const { note, reused, aiFailed } = await makeNote({ title: el.querySelector('#title').value, text: el.querySelector('#text').value, source: tab });
    if (reused) toast('You already have this note — opening it (no credit used)');
    else { logEvent(`added a note "${note.title}"`); toast(`🏗️ New building in your city: ${note.title}`); }
    if (aiFailed) setTimeout(() => toast('AI boost is unavailable right now — built with on-device rules instead', 4000), 900);
    go(`#/note/${note.id}`);
  } catch (err) {
    toast(err.message, 3500);
    b.disabled = false; b.innerHTML = '<i class="fa fa-magic mr-1"></i> Build my quest';
  }
}
