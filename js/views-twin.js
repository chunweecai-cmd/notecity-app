// Note Twin: a study character built from one person's notes. Answers only by quoting those notes.
// Owners can share a read-only twin link (adults only); guests ask it questions without signing up.
import { S, isTeen } from './store.js';
import { esc, go, btn, card, toast } from './ui.js';
import { search, buildIndex, twinLevel } from './twin.js';
import { encode, decode, appUrl, shareText } from './share.js';
import { report } from './views-social.js';

function ui(el, { title, owner, notes, back, guest }) {
  const index = buildIndex(notes), lv = twinLevel(notes);
  el.innerHTML = `<div class="p-4 space-y-4">${back ? `<a href="${back}" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Back</a>` : ''}
    <div class="text-center"><div class="text-6xl">🧠</div><h1 class="text-xl font-bold">${esc(owner)}'s Note Twin</h1>
      <div class="text-xs text-slate-500">${esc(title)} · Lv ${lv.level} · knows ${lv.facts} facts</div></div>
    <p class="text-[11px] bg-indigo-50 text-indigo-800 rounded-xl p-2">An automated study character, not a person. It only quotes ${guest ? 'the shared' : 'your'} notes and says so when it doesn't know — it never makes things up.</p>
    <div id="log" class="space-y-2"></div>
    <div class="flex gap-2"><input id="q" maxlength="200" class="flex-1 border rounded-xl px-3 py-2 text-sm" placeholder="Ask, e.g. what is ATP?">${btn('Ask', 'data-ask')}</div>
    <div id="extra"></div></div>`;
  const log = el.querySelector('#log'), q = el.querySelector('#q');
  const ask = () => {
    const v = q.value.trim(); if (!v) return;
    const hit = search(v, index);
    log.insertAdjacentHTML('beforeend', `<div class="text-right"><span class="inline-block bg-indigo-600 text-white rounded-2xl px-3 py-1.5 text-sm">${esc(v)}</span></div>`
      + card(hit ? `<div class="text-sm">${esc(hit.sentence)}</div><div class="text-[10px] text-slate-400 mt-1">Source: “${esc(hit.title)}” · quoted from notes${guest ? ' · <button data-rep class="underline">report</button>' : ''}</div>`
        : '<div class="text-sm text-slate-500">That isn\'t in these notes, so I won\'t guess.</div>', 'p-3'));
    log.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => report('answer'));
    q.value = '';
  };
  el.querySelector('[data-ask]').onclick = ask;
  q.onkeydown = e => { if (e.key === 'Enter') ask(); };
  return el.querySelector('#extra');
}

export function viewTwin(el, id) {
  const n = S.notes.find(x => x.id === id);
  if (!n) return go('#/');
  const extra = ui(el, { title: n.title, owner: S.profile.name, notes: [n], back: `#/note/${id}` });
  if (isTeen()) { extra.innerHTML = '<p class="text-[11px] text-slate-400">Sharing your twin outside your account is turned off in teen mode.</p>'; return; }
  extra.innerHTML = card(`<div class="font-semibold text-sm">Share your twin</div>
    <p class="text-xs text-slate-500 mt-1">Friends can ask it questions without signing up. The link contains this note's text, so only share notes you're happy to make public — and not paid course material.</p>
    <label class="flex gap-2 text-xs mt-2"><input type="checkbox" id="ok">I wrote these notes and I'm OK sharing them.</label>
    <div class="mt-2">${btn('<i class="fa fa-link mr-1"></i> Copy twin link', 'data-share')}</div>`);
  extra.querySelector('[data-share]').onclick = async () => {
    if (!extra.querySelector('#ok').checked) return toast('Please confirm first');
    const url = appUrl('/t/' + await encode({ o: S.profile.name, t: n.title, x: n.text.slice(0, 6000) }));
    shareText(`Ask my Note Twin anything about "${n.title}" 🧠`, url);
  };
}

export async function viewGuestTwin(el, payload) {
  let d;
  try { d = await decode(payload); } catch { el.innerHTML = '<div class="p-6 text-center">This twin link is broken.</div>'; return; }
  const extra = ui(el, { title: d.t, owner: d.o, notes: [{ title: d.t, text: d.x }], guest: true });
  extra.innerHTML = card(`<div class="text-sm font-semibold">Want a twin of your own notes?</div><p class="text-xs text-slate-500 mt-1">Turn lectures, photos of notes and readings into quests. Free.</p><div class="mt-2">${btn('Build my city', 'data-own', 'bg-emerald-600 text-white')}</div>`);
  extra.querySelector('[data-own]').onclick = () => go(S.profile ? '#/add' : '#/onboard');
}
