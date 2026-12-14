// Pricing (demo checkout, easy cancel), company dashboard (aggregates only), legal summary.
import { S, save, isPro, isOrg, weakest } from './store.js';
import { esc, btn, card, modal, toast, seeded, today, bar } from './ui.js';
import { DEPARTMENTS } from './data.js';
import { allTerms } from './npc.js';
import { openCheckout } from './paddle.js';

const EUUK = () => ['EU', 'UK'].includes(S.profile?.region);
// Four tiers: cheap door, then monthly / term / year. Prices raised per 2026-12-10 review.
const PLANS = [
  { id: 'starter', name: 'First Week', price: 'US$2.99 / 7 days', note: 'Everything unlocked for a week · one payment, no auto-renew' },
  { id: 'month', name: 'Monthly', price: 'US$14.99 / month', note: 'Renews monthly · cancel anytime' },
  { id: 'semester', name: 'Semester', price: 'US$39.99 / 120 days', note: 'One payment covers a whole term · no auto-renew' },
  { id: 'annual', name: 'Annual · 7 days free', price: 'US$69.99 / year after a 7-day free trial', note: 'Best value — US$5.83/month · cancel before day 7 and pay nothing', best: true }
];

export function viewPricing(el) {
  const row = (f, a, b) => `<tr class="border-b"><td class="py-1.5">${f}</td><td class="text-center">${a}</td><td class="text-center font-semibold">${b}</td></tr>`;
  el.innerHTML = `<div class="p-4 space-y-4"><a href="#/me" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Me</a><h1 class="text-xl font-bold">Plans</h1>
    ${card(`<table class="w-full text-xs"><tr class="text-slate-500"><th class="text-left">Feature</th><th>Free</th><th>Pro</th></tr>
      ${row('Your first 2 quizzes', 'Free', 'Free')}${row('Misconception monsters — every mistake named', '✓', '✓')}${row('AI coach: why you fell for it + the rule that stops it*', '3 / day', 'Unlimited')}
      ${row('Repeat-trap alerts & exam countdown', '✓', '✓')}
      ${row('Lecture recordings', '2 / week', 'Unlimited')}${row('Photo scans', '10 / week', 'Unlimited')}${row('PDF / long text', '3 / week', 'Unlimited')}
      ${row('Smart character replies*', '3 / day', '50 / day')}${row('Quests, daily, boss, challenge links', '✓', '✓')}</table>
      <p class="text-[10px] text-slate-400 mt-2">*Needs AI boost (adults only). Free always names your mistake on-device; Pro adds the unlimited AI coach that explains why and watches for the same trap next time.</p>`)}
    ${isPro() ? card(`<div class="font-semibold">You're on ${esc(S.sub?.name || 'Pro')} (demo)</div><div class="text-xs text-slate-500">Next renewal: ${esc(S.sub?.renews || '—')}. We email a reminder 7 days before any renewal or trial end.</div>
      <div class="mt-3">${btn('Manage or cancel subscription', 'data-cancel', 'w-full bg-indigo-600 text-white')}</div><p class="text-[10px] text-slate-400 mt-1">Opens Paddle's secure portal. One click, no calls, no "are you sure" maze. You keep Pro until the period ends.</p>`)
      : PLANS.map(p => card(`<div class="flex justify-between items-center"><div><div class="font-semibold">${p.name}</div><div class="text-xs text-slate-500">${p.price} · ${p.note}</div></div>${btn('Choose', `data-buy="${p.id}"`)}</div>`)).join('')}
    ${card(`<div class="font-semibold text-sm">Add-ons & one-off purchases</div><ul class="text-xs text-slate-600 mt-1 space-y-1">
      <li>🌏 International student add-on — bilingual explanations · US$7.99 / month</li>
      <li>🎨 Cosmetic packs (fixed content, shown before buying) — city themes from US$2.99</li>
      <li>🏢 Team training plan — US$4 per seat / month, invoiced, admin sees aggregates only</li></ul>
      <p class="text-[10px] text-slate-400 mt-2">No loot boxes, no random rewards for money, no virtual currency sold. Prices exclude local sales tax / VAT where applicable.</p>`)}
    <p class="text-[11px] text-slate-400">Payments are processed by Paddle, our Merchant of Record, which collects and remits local sales tax. Paid plans follow our <a href="terms.html" target="_blank" class="underline">Terms</a> and <a href="refund.html" target="_blank" class="underline">Refund Policy</a> (full refund within 14 days of any payment).</p></div>`;
  el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => checkout(el, PLANS.find(p => p.id === b.dataset.buy)));
  const c = el.querySelector('[data-cancel]');
  if (c) c.onclick = async () => {
    // Real cancellation happens on Paddle's customer portal, never only in this browser.
    const email = S.billing?.email || '';
    if (!email) {
      const m = modal(`<h3 class="font-bold text-sm mb-2">Manage or cancel your subscription</h3>
        <p class="text-xs text-slate-500 mb-2">Enter the email you used at checkout. We'll open Paddle's secure portal.</p>
        <input id="pEmail" type="email" placeholder="Email used at checkout" class="w-full border rounded-xl px-3 py-2 text-sm">
        <div class="mt-3">${btn('Open Paddle portal', 'data-go', 'w-full bg-indigo-600 text-white')}</div>`);
      m.el.querySelector('[data-go]').onclick = async () => {
        const e = m.el.querySelector('#pEmail').value.trim();
        if (!e) return toast('Enter the email you paid with');
        m.close();
        await openPortal(e);
      };
      return;
    }
    await openPortal(email);
  };
}

async function openPortal(email) {
  toast('Opening your subscription settings…');
  try {
    const r = await fetch('/api/paddle-portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const j = await r.json();
    if (j?.url) { location.href = j.url; return; }
    toast('Could not open the portal — email support@notecity.app');
  } catch {
    toast('Could not open the portal — email support@notecity.app');
  }
}

// Clear pre-purchase disclosure (FTC negative-option rule, California ARL, EU/UK consumer law).
function checkout(el, p) {
  // Must match the Paddle prices in paddle-config.json — the guard script checks this.
  const TERMS = {
    starter: `<li>You are charged <b>US$2.99 once</b> for 7 days of access.</li><li>This does not renew. No further charge.</li>`,
    month: `<li>You are charged <b>US$14.99</b> now, then US$14.99 every month until you cancel.</li><li>Renews automatically. Cancel anytime in Me → Plans, one click.</li>`,
    semester: `<li>You are charged <b>US$39.99 once</b> for 120 days of access.</li><li>This does not renew. No further charge.</li>`,
    annual: `<li><b>Free for 7 days.</b> Then you are charged <b>US$69.99</b>, and US$69.99 every year until you cancel.</li><li>Cancel any time before day 7 in Me → Plans and you pay nothing. We remind you 3 days before the trial ends.</li>`
  };
  const terms = TERMS[p.id] || TERMS.month;
  const { el: box, close } = modal(`<h3 class="font-bold mb-2">${p.name}</h3>
    <ul class="text-sm space-y-1 list-disc pl-5">${terms}
      <li>Payment is processed by Paddle, our Merchant of Record.</li><li>Full refund within 14 days of any payment.</li></ul>
    ${EUUK() ? '<label class="flex gap-2 text-xs mt-3"><input type="checkbox" id="w">You have a 14-day right to withdraw. If you start using Pro now, you agree it begins immediately and you may owe a proportionate amount if you withdraw later.</label>' : ''}
    <div class="mt-4">${btn('Continue to secure checkout', 'data-ok', 'w-full bg-indigo-600 text-white')}</div>`);
  box.querySelector('[data-ok]').onclick = () => {
    if (EUUK() && !box.querySelector('#w').checked) return toast('Please confirm the withdrawal notice');
    close();
    openCheckout(p.id, S.billing?.email);
  };
}

// Company dashboard: aggregated, minimum group size 5, never individual scores or rankings.
export function viewAdmin(el) {
  if (!isOrg()) { el.innerHTML = '<div class="p-6 text-center text-sm">The team dashboard is for company, government and community-training accounts.</div>'; return; }
  const r = seeded('admin' + today());
  const terms = [...new Set([...weakest(3), ...allTerms()])];
  const rows = DEPARTMENTS.map(d => ({ d, n: 5 + Math.floor(r() * 20), done: Math.round(40 + r() * 55), acc: Math.round(55 + r() * 35), hard: terms[Math.floor(r() * terms.length)] || '—' }));
  el.innerHTML = `<div class="p-4 space-y-4"><a href="#/me" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Me</a><h1 class="text-xl font-bold">Team training dashboard</h1>
    <div class="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800"><b>Aggregate learning insights only.</b> Groups under 5 people are hidden. No individual scores, rankings or activity logs are available, and this data must not be used for hiring, promotion, pay, discipline or performance evaluation.</div>
    ${rows.map(x => card(`<div class="flex justify-between text-sm"><b>${esc(x.d)}</b><span class="text-slate-500">${x.n} people</span></div>
      <div class="text-xs mt-2">Training completed ${x.done}%</div>${bar(x.done, 'bg-emerald-500')}
      <div class="text-xs mt-2">Average accuracy ${x.acc}%</div>${bar(x.acc, 'bg-sky-500')}
      <div class="text-xs mt-2 text-slate-500">Topic most often missed: <b>${esc(x.hard)}</b> → consider a refresher</div>`)).join('')}
    ${btn('<i class="fa fa-download mr-1"></i> Export aggregate CSV', 'data-csv', 'bg-white border text-slate-700')}
    <p class="text-[10px] text-slate-400">Prototype: numbers are simulated.</p></div>`;
  el.querySelector('[data-csv]').onclick = () => {
    const csv = 'department,people,completed_pct,avg_accuracy_pct,most_missed_topic\n' + rows.map(x => [x.d, x.n, x.done, x.acc, `"${x.hard}"`].join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'team-aggregate.csv'; a.click();
  };
}

export function viewLegal(el) {
  const sec = (t, body) => card(`<div class="font-semibold text-sm mb-1">${t}</div><div class="text-xs text-slate-600 space-y-1">${body}</div>`);
  el.innerHTML = `<div class="p-4 space-y-3"><a href="#/me" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Back</a><h1 class="text-xl font-bold">Terms, privacy & accessibility</h1>
    <p class="text-sm">Full texts: <a href="terms.html" target="_blank" class="text-indigo-600 underline">Terms of Service</a> · <a href="privacy.html" target="_blank" class="text-indigo-600 underline">Privacy Policy</a> · <a href="refund.html" target="_blank" class="text-indigo-600 underline">Refund Policy</a></p>
    <p class="text-[11px] text-slate-400">Plain-language summary. If anything here differs from the full texts, the full texts apply.</p>
    ${sec('Who can use NoteCity', '<p>Ages 13+ (16+ in the EU until parental consent is available). Users 13–17 get teen mode. Work-training mode is 18+.</p>')}
    ${sec('AI transparency', '<p>All characters (Kiri, Maya, Leo, Ada, Sam, Jo, Professor Entropy) are AI and labelled as such. Summaries, questions and share cards are marked as auto- or AI-generated and can contain mistakes. Characters do not detect emotions, do not role-play romance, and pause the game to show crisis resources when someone may be at risk.</p>')}
    ${sec('Your content', '<p>You own your notes. Only upload or record material you have the right to use, with the consent of everyone recorded. We respond to copyright notices (DMCA / EU DSA) at the contact below.</p>')}
    ${sec('Privacy', '<p>Data minimisation: nickname, age band, region, note text and game progress. No audio, photos, voiceprints, precise location, ads or trackers. Notes and progress stay in your browser; we keep only anonymous daily visit counts (no IP, cookie or ID). If you turn on AI boost, the text you submit is sent through our endpoint (not stored) to DeepSeek, an AI provider whose servers are in China, under its API terms. You can export or delete everything in the Privacy center. We do not sell or share personal information.</p>')}
    ${sec('Payments', '<p>Subscriptions renew automatically until cancelled; cancel online in one click. Full refund if you ask within 14 days of any payment (this also covers the EU/UK 14-day withdrawal right). No paid random rewards.</p>')}
    ${sec('Accessibility', '<p>We aim for WCAG 2.1 AA (European Accessibility Act, ADA). Every quest can be played with keyboard and screen reader; live mode uses shapes as well as colours.</p>')}
    ${sec('Contact', '<p>Support, refunds, legal, privacy, DSA and copyright: <a href="mailto:support@notecity.app" class="text-indigo-600 underline">support@notecity.app</a></p>')}</div>`;
}
