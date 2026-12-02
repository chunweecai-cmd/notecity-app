// AI social layer: NPC feed, matchmaking, class chat, city legends, NPC chat with visible memory.
import { S, save, isTeen, weakest } from './store.js';
import { esc, go, btn, card, avatar, aiBadge, modal, toast, today, seeded, pick } from './ui.js';
import { NPCS, feed, matchSuggestion, legends, npcReply, heartLevel, befriend, chatQuota, crisisLines } from './npc.js';
import { classmates } from './game.js';
import { TRACKS, trackFor, sceneOf } from './scenes.js';
import { aiReady } from './ai.js';

const PRESETS = ['Good luck everyone! 🍀', 'Who wants to duo the boss? ⚔️', 'Just tamed a monster 👾', 'Daily done ✅', 'Need help with this chapter 🙋', 'Nice job team 👏'];

export function report(what) {
  const { el, close } = modal(`<p class="font-semibold mb-2">Report this ${esc(what)}</p>
    ${['Wrong or misleading', 'Harmful or unsafe', 'Harassment or bullying', 'Copyright', 'Other'].map(r => `<label class="flex gap-2 text-sm py-1"><input type="radio" name="r" value="${r}">${r}</label>`).join('')}
    <div class="mt-3">${btn('Send report', 'data-send', 'bg-rose-600 text-white')}</div><p class="text-[11px] text-slate-400 mt-2">Reports are reviewed by a human; you'll be told the outcome (EU DSA notice-and-action).</p>`);
  el.querySelector('[data-send]').onclick = () => { close(); toast('Thanks — report received'); };
}

export function viewSocial(el) {
  const posts = feed(), m = matchSuggestion();
  const note = m && S.notes.find(n => n.points.some(p => p.term === m.term));
  const sc = sceneOf(S.profile?.mode), joined = S.circles || [];
  el.innerHTML = `<div class="p-4 space-y-4"><h1 class="text-xl font-bold">${esc(sc.group)} &amp; circles</h1>
    <p class="text-[11px] text-slate-400">Circles follow a course, exam or topic — not your city. Characters marked ${aiBadge} are AI, not people; ${sc.unit} are simulated in this prototype.</p>
    ${circlesBox(joined)}
    ${m ? card(`<div class="text-sm">🤝 <b>${esc(m.mate)}</b> is also stuck on <b>${esc(m.term)}</b>. Team up for a duo quest?</div>
      <div class="mt-2">${note ? btn('Start duo quest', `data-duo="${note.id}"`) : ''}</div>`) : ''}
    ${m ? card(`<div class="text-sm">🤝 <b>${esc(m.mate)}</b> is also stuck on <b>${esc(m.term)}</b>. Team up for a duo quest?</div>
      <div class="mt-2">${note ? btn('Start duo quest', `data-duo="${note.id}"`) : ''}</div>`) : ''}
    <h2 class="font-bold">Your feed</h2>
    ${posts.map(p => { const npc = NPCS[p.npc], liked = S.likes[p.id];
      return card(`<div class="flex gap-3">${avatar(npc)}<div class="flex-1 text-sm"><a href="#/npc/${p.npc}" class="font-semibold">${esc(npc.name)}</a>${aiBadge}<div class="mt-1">${esc(p.text)}</div>
        <div class="flex gap-4 mt-2 text-xs text-slate-500"><button data-like="${p.id}" class="${liked ? 'text-rose-500' : ''}"><i class="fa fa-heart${liked ? '' : '-o'}"></i> ${p.likes + (liked ? 1 : 0)}</button>
        <a href="#/npc/${p.npc}"><i class="fa fa-comment-o"></i> Reply</a><button data-report="post"><i class="fa fa-flag-o"></i> Report</button></div></div></div>`); }).join('')}
    <h2 class="font-bold">${joined.length ? esc(TRACKS.find(t => t.id === joined[0])?.name || 'Circle') + ' chat' : 'Open chat'}</h2><div id="chat"></div>
    <h2 class="font-bold">Characters</h2>
    <div class="grid grid-cols-3 gap-2">${Object.entries(NPCS).map(([id, n]) => `<a href="#/npc/${id}" class="bg-white border rounded-2xl p-2 text-center"><div class="text-3xl">${n.emoji}</div><div class="text-xs font-semibold">${esc(n.name)}</div><div class="text-[10px] text-rose-500">${'❤'.repeat(heartLevel(id)) || '&nbsp;'}</div></a>`).join('')}</div>
    <h2 class="font-bold">Tips from other learners</h2><div id="legends"></div>
  </div>`;
  el.querySelectorAll('[data-like]').forEach(b => b.onclick = () => { S.likes[b.dataset.like] = !S.likes[b.dataset.like]; save(); viewSocial(el); });
  el.querySelectorAll('[data-report]').forEach(b => b.onclick = () => report(b.dataset.report));
  el.querySelectorAll('[data-join]').forEach(b => b.onclick = () => {
    S.circles = [...new Set([...(S.circles || []), b.dataset.join])].slice(0, 6); save();
    toast(`Joined ${TRACKS.find(t => t.id === b.dataset.join)?.name}`); viewSocial(el);
  });
  el.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => { S.circles = (S.circles || []).filter(c => c !== b.dataset.leave); save(); viewSocial(el); });
  const duo = el.querySelector('[data-duo]');
  if (duo) duo.onclick = () => go(`#/quiz/duo/${duo.dataset.duo}`);
  chat(el.querySelector('#chat'));
  legendBox(el.querySelector('#legends'));
}

// Circles: study tracks by course / exam / topic — location never filters them.
function circlesBox(joined) {
  const fromNotes = S.notes.map(n => trackFor([n.title, ...n.points.map(p => p.term)])?.id).filter(Boolean);
  const suggest = [...new Set(fromNotes)].filter(t => !joined.includes(t)).slice(0, 4);
  const cardOf = (id, on) => {
    const t = TRACKS.find(x => x.id === id);
    if (!t) return '';
    const n = 30 + Math.floor(seeded('cir' + id)() * 990);
    return `<div class="flex items-center gap-2 bg-white border rounded-2xl p-2"><span class="text-2xl">${t.emoji}</span>
      <div class="flex-1 min-w-0"><div class="text-sm font-semibold truncate">${esc(t.name)}</div>
      <div class="text-[11px] text-slate-500">${on ? 'You + ' : ''}${n} learners</div></div>
      ${on ? `<button data-leave="${id}" class="text-xs text-slate-400">Leave</button>` : `<button data-join="${id}" class="text-xs bg-indigo-600 text-white rounded-full px-2 py-1">Join</button>`}</div>`;
  };
  return `<div><div class="flex items-center justify-between"><h2 class="font-bold">Your circles</h2><span class="text-[11px] text-slate-400">by course, not city</span></div>
    <div class="grid gap-2 mt-2">${joined.map(id => cardOf(id, true)).join('') || '<p class="text-sm text-slate-500">Join a circle to compare notes and take on the boss with people studying the same thing.</p>'}</div>
    ${suggest.length ? `<div class="text-[11px] text-slate-400 mt-3 mb-1">Suggested from your notes</div><div class="grid gap-2">${suggest.map(id => cardOf(id, false)).join('')}</div>` : ''}</div>`;
}

function chat(box) {
  const r = seeded('chat' + today());
  const mates = classmates(8, 'chat');
  const sim = mates.slice(0, 4).map(mm => ({ who: mm.name, text: pick(PRESETS, r) }));
  const mine = S.classChat.filter(c => c.day === today());
  box.innerHTML = card(`<div class="space-y-1 text-sm max-h-48 overflow-y-auto">${[...sim, ...mine].map(c => `<div><b class="${c.me ? 'text-indigo-600' : ''}">${esc(c.who)}:</b> ${esc(c.text)}</div>`).join('')}</div>
    <div class="flex flex-wrap gap-1 mt-3">${PRESETS.map((p, i) => `<button data-p="${i}" class="text-xs bg-slate-100 rounded-full px-2 py-1">${esc(p)}</button>`).join('')}</div>
    ${isTeen() ? '<p class="text-[11px] text-slate-400 mt-2">Teen mode: quick messages only, no private messages.</p>'
      : `<div class="flex gap-2 mt-2"><input id="msg" maxlength="140" class="flex-1 border rounded-xl px-3 py-1.5 text-sm" placeholder="Say something kind">${btn('Send', 'data-send')}</div>`}`);
  const send = text => { S.classChat.push({ who: S.profile.name, text, day: today(), me: true }); S.classChat = S.classChat.slice(-30); save(); chat(box); };
  box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => send(PRESETS[+b.dataset.p]));
  const s = box.querySelector('[data-send]');
  if (s) s.onclick = () => { const v = box.querySelector('#msg').value.trim(); if (v) send(v); };
}

function legendBox(box) {
  box.innerHTML = card(`${legends().map(l => `<div class="flex gap-2 text-sm py-1 border-b last:border-0"><span>📜</span><span class="flex-1">${esc(l)}</span><button data-rep class="text-slate-300 text-xs"><i class="fa fa-flag-o"></i></button></div>`).join('')}
    <div class="mt-3"><textarea id="lg" maxlength="200" rows="2" class="w-full border rounded-xl p-2 text-sm" placeholder="Leave a tip for future students (no names, no answers to graded work)"></textarea>
    <label class="flex gap-2 text-xs mt-1 ${isTeen() ? 'text-slate-300' : ''}"><input type="checkbox" id="pub" ${isTeen() ? 'disabled' : ''}>Publish to the city (off by default${isTeen() ? '; not available in teen mode' : ''})</label>
    <div class="mt-2">${btn('Save tip', 'data-add', 'bg-white border text-slate-700')}</div></div>`);
  box.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => report('legend'));
  box.querySelector('[data-add]').onclick = () => {
    const v = box.querySelector('#lg').value.trim();
    if (v.length < 10) return toast('Write a slightly longer tip');
    S.legends.push({ text: v, public: !isTeen() && box.querySelector('#pub').checked, at: today() }); save();
    toast('Tip saved'); legendBox(box);
  };
}

// ---------- NPC chat ----------
const CHIPS = ['Quiz me', 'What am I weak at?', 'What do you remember about me?', 'Are you real?', 'Tell me a legend'];

export function viewNpc(el, id) {
  const npc = NPCS[id];
  if (!npc) return go('#/social');
  const thread = (S.npc.threads[id] ||= []);
  const left = Math.max(0, chatQuota() - (S.npc.chat.day === today() ? S.npc.chat.n : 0));
  el.innerHTML = `<div class="flex flex-col h-[calc(100vh-7.5rem)]">
    <div class="p-3 border-b bg-white flex items-center gap-3"><a href="#/social" class="text-slate-400"><i class="fa fa-angle-left fa-lg"></i></a>${avatar(npc)}
      <div class="flex-1"><div class="font-semibold text-sm">${esc(npc.name)}${aiBadge}</div><div class="text-[11px] text-slate-500">${esc(npc.role)} · ${'❤'.repeat(heartLevel(id)) || 'new friend'}</div></div>
      <button data-mem class="text-xs text-indigo-600"><i class="fa fa-database"></i> Memory</button></div>
    <div class="bg-indigo-50 text-[11px] text-indigo-800 px-3 py-1.5">You're chatting with an AI character, not a human. ${aiReady() ? `Smart replies left today: ${left}/${chatQuota()}.` : 'Answers come from your notes and game data.'}</div>
    <div id="msgs" class="flex-1 overflow-y-auto p-3 space-y-2">${thread.map(bubble).join('') || bubble({ npc: true, text: `Hi ${S.profile.name}! I'm ${npc.name}, ${npc.role}. Ask me about your notes, or say "quiz me".` })}</div>
    <div class="p-2 border-t bg-white"><div class="flex gap-1 overflow-x-auto pb-2">${CHIPS.map(c => `<button data-chip class="text-xs whitespace-nowrap bg-slate-100 rounded-full px-2 py-1">${c}</button>`).join('')}</div>
      <div class="flex gap-2"><input id="in" maxlength="300" class="flex-1 border rounded-xl px-3 py-2 text-sm" placeholder="Message ${esc(npc.name)}">${btn('<i class="fa fa-paper-plane"></i>', 'data-send')}</div></div></div>`;
  const msgs = el.querySelector('#msgs');
  msgs.scrollTop = msgs.scrollHeight;
  const send = async text => {
    if (!text.trim()) return;
    thread.push({ text }); msgs.insertAdjacentHTML('beforeend', bubble({ text }));
    const r = await npcReply(id, text);
    const m = { npc: true, text: r.text, action: r.action, crisis: r.crisis, ai: r.ai };
    thread.push(m); if (thread.length > 40) thread.splice(0, thread.length - 40); befriend(id, 1); save();
    msgs.insertAdjacentHTML('beforeend', bubble(m)); msgs.scrollTop = msgs.scrollHeight;
  };
  el.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => send(b.textContent));
  const inp = el.querySelector('#in');
  el.querySelector('[data-send]').onclick = () => { send(inp.value); inp.value = ''; };
  inp.onkeydown = e => { if (e.key === 'Enter') { send(inp.value); inp.value = ''; } };
  el.querySelector('[data-mem]').onclick = () => memoryPanel(id);
}

function bubble(m) {
  if (m.crisis) return `<div class="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-sm text-rose-800"><b><i class="fa fa-life-ring"></i> You're not alone</b><div class="mt-1">${esc(m.text)}</div><div class="mt-1 font-semibold">${esc(crisisLines())}</div></div>`;
  return `<div class="flex ${m.npc ? '' : 'justify-end'}"><div class="max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.npc ? 'bg-white shadow-sm rounded-tl-none' : 'bg-indigo-600 text-white rounded-tr-none'}">${esc(m.text)}
    ${m.ai ? '<div class="text-[10px] text-slate-400 mt-1">AI-generated reply</div>' : ''}${m.action ? `<a href="${esc(m.action.href)}" class="block mt-2 text-indigo-600 font-semibold text-xs">${esc(m.action.label)} →</a>` : ''}</div></div>`;
}

function memoryPanel(id) {
  const w = weakest(5), ev = S.npc.events;
  modal(`<h3 class="font-bold mb-2">What ${esc(NPCS[id].name)} remembers</h3>
    <p class="text-xs text-slate-500 mb-3">Characters only remember study facts: weak topics and recent quest events. No feelings, no profiles, no voice. Stored in this browser only.</p>
    <div class="text-sm"><b>Tricky topics:</b> ${w.length ? w.map(esc).join(', ') : '—'}</div>
    <div class="text-sm mt-2"><b>Recent events:</b><ul class="list-disc pl-5 text-xs mt-1">${ev.map(e => `<li>${esc(e.at)} · ${esc(e.text)}</li>`).join('') || '<li>—</li>'}</ul></div>
    <div class="mt-4"><a href="#/privacy" data-close class="text-sm text-indigo-600 font-semibold">View, export or clear memory →</a></div>`);
}
