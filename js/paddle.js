// Paddle Billing checkout + entitlement client for NoteCity.
// Fill paddle-config.json with a sandbox client-side token and price IDs; nothing else changes.
import { S, save } from './store.js';
import { loadScript, toast, modal, esc } from './ui.js';

let cfg = null;
let ready = null;

export async function config() {
  if (cfg) return cfg;
  cfg = await (await fetch('/paddle-config.json', { cache: 'no-store' })).json();
  return cfg;
}

export const paddleReady = () => !!(cfg?.clientToken && cfg?.prices?.month);

async function init() {
  if (ready) return ready;
  ready = (async () => {
    const c = await config();
    if (!c.clientToken) throw new Error('Checkout is not configured yet');
    await loadScript('https://cdn.paddle.com/paddle/v2/paddle.js');
    if (c.env === 'sandbox') window.Paddle.Environment.set('sandbox');
    // pwCustomer lets Retain see the buyer; email is enough for our prototype.
    window.Paddle.Initialize({ token: c.clientToken, eventCallback: onEvent });
    return window.Paddle;
  })();
  return ready;
}

// Fires for checkout events; the authoritative grant still comes from the webhook.
function onEvent(ev) {
  if (ev?.name === 'checkout.completed') {
    const email = ev.data?.customer?.email || '';
    const tx = ev.data?.transaction_id || '';
    grantLocal({ email, tx, plan: planFromTx(ev.data), until: planFromTx(ev.data) === 'pro' ? addDays(30) : addDays(120) });
    try { window.ncHit && window.ncHit('purchase'); } catch {}
  }
}

const addDays = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const planFromTx = d => (d?.items?.[0]?.price?.billing_cycle ? 'pro' : 'pass');

function grantLocal({ email, tx, plan, until }) {
  S.billing = { plan, email, tx, until, at: Date.now() };
  save();
  toast(`✨ ${plan === 'pro' ? 'Pro' : 'Semester pass'} unlocked until ${until}`);
}

export async function openCheckout(kind, email) {
  const c = await config();
  const price = c.prices?.[kind];
  if (!price) return toast('This plan is not on sale yet');
  let Paddle;
  try {
    Paddle = await init();
  } catch (e) {
    return fail('Paddle.js failed to start', e);
  }
  // Price the basket first. A bad token, a price from another seller or an unapproved domain
  // fails here; show the message in our own dialog so Paddle's overlay cannot cover it.
  try {
    await Paddle.PricePreview({ items: [{ priceId: price, quantity: 1 }] });
  } catch (e) {
    return fail('Paddle rejected this price', e);
  }
  try {
    const opts = { items: [{ priceId: price, quantity: 1 }], settings: { displayMode: 'overlay', theme: 'light' } };
    if (email) opts.customer = { email };
    Paddle.Checkout.open(opts);
  } catch (e) {
    fail('Checkout would not open', e);
  }
}

// Readable, copyable error dialog. The raw object is what Paddle support needs.
function fail(title, e) {
  const d = e?.detail?.error || e?.error || {};
  const msg = d.detail || d.code || d.message || e?.message || String(e);
  const raw = (() => { try { return JSON.stringify(e?.detail || e, null, 2).slice(0, 600); } catch { return String(e); } })();
  modal(`<h3 class="font-bold text-sm mb-1">${esc(title)}</h3>
    <p class="text-[13px] text-rose-700 break-words">${esc(String(msg))}</p>
    <textarea readonly class="w-full h-28 border rounded p-2 text-[11px] mt-2 font-mono">${esc(raw)}</textarea>
    <p class="text-[11px] text-slate-500 mt-2">Screenshot this and send it to support.</p>`);
}

// Restore on a new device: email + last 4 of the Paddle transaction id (from the receipt).
export async function restore(email, tail) {
  const r = await fetch('/api/entitlement', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: String(email || '').trim().toLowerCase(), tail: String(tail || '').trim() })
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) return toast(j.error === 'not_found' ? 'No purchase found for that email' : 'Could not restore right now');
  S.billing = { plan: j.plan, email: j.email, until: j.until, at: Date.now() };
  save();
  toast(`✨ Restored: ${j.plan === 'pro' ? 'Pro' : 'Semester pass'}`);
}

export const isPaid = () => {
  const b = S.billing;
  return !!b?.plan && (!b.until || b.until >= new Date().toISOString().slice(0, 10));
};
