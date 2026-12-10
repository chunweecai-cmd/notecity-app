// Checkout + entitlement client. Checkout is created server-side (/api/paddle-checkout),
// which returns Paddle's own hosted URL — no Paddle.js, no client token, no generic overlay errors.
import { S, save } from './store.js';
import { toast, modal, esc, loadScript } from './ui.js';

// Paddle's default payment link sends the buyer back to our domain with ?_ptxn=txn_…
// Paddle.js picks that up on Initialize and renders the checkout for that transaction.
export async function bootstrapHostedCheckout() {
  if (!new URLSearchParams(location.search).has('_ptxn')) return false;
  const c = await config();
  if (!c?.clientToken) return false;
  try {
    await loadScript('https://cdn.paddle.com/paddle/v2/paddle.js');
    window.Paddle.Initialize({
      token: c.clientToken,
      eventCallback: ev => {
        if (ev?.name !== 'checkout.completed') return;
        // Unlock on the spot; the webhook is the durable record for other devices.
        S.billing = { plan: 'pro', tx: ev.data?.transaction_id || '', until: addDays(30), at: Date.now() };
        save();
        toast('✨ Pro unlocked');
        try { window.ncHit && window.ncHit('purchase'); window.adEvent && window.adEvent('purchase'); } catch {}
      }
    });
    return true;
  } catch {
    toast('Checkout could not load — please refresh');
    return false;
  }
}

let cfg = null;
export async function config() {
  if (cfg) return cfg;
  try { cfg = await (await fetch('/paddle-config.json', { cache: 'no-store' })).json(); } catch { cfg = {}; }
  return cfg;
}

const addDays = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
// One-payment tiers are 'pass', renewing tiers are 'pro'. Days must match paddle-config.json "days".
const DAYS = { starter: 7, month: 30, semester: 120, annual: 365 };
const NAMES = { starter: 'First Week', month: 'Monthly', semester: 'Semester', annual: 'Annual' };
const planOf = kind => (kind === 'month' || kind === 'annual' ? 'pro' : 'pass');

export async function openCheckout(kind, email) {
  const c = await config();
  if (!c?.prices?.[kind]) return toast('This plan is not on sale yet');
  toast('Opening secure checkout…');
  let r, j;
  try {
    r = await fetch('/api/paddle-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, email })
    });
    j = await r.json().catch(() => ({}));
  } catch (e) {
    return fail('Could not reach our server', String(e.message || e));
  }
  if (!j.ok) return fail('Checkout is not available yet', `${j.error || r.status}${j.detail ? ' — ' + j.detail : ''}`);
  location.href = j.url;
}

// Paddle sends the buyer back to /?paid=1&kind=… after a successful payment.
export function handleReturn() {
  const q = new URLSearchParams(location.search);
  if (!q.get('paid')) return false;
  const kind = DAYS[q.get('kind')] ? q.get('kind') : 'month';
  const tx = q.get('transaction_id') || q.get('_ptxn') || '';
  S.billing = { plan: planOf(kind), tx, until: addDays(DAYS[kind]), at: Date.now() };
  save();
  toast(`✨ ${NAMES[kind]} unlocked`);
  try { window.ncHit && window.ncHit('purchase'); window.adEvent && window.adEvent('purchase'); } catch {}
  return true;
}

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
  toast(`✨ Restored: ${j.plan === 'pro' ? 'Pro' : 'Exam Season Pass'}`);
}

export const isPaid = () => {
  const b = S.billing;
  return !!b?.plan && (!b.until || b.until >= new Date().toISOString().slice(0, 10));
};

function fail(title, detail) {
  modal(`<h3 class="font-bold text-sm mb-1">${esc(title)}</h3>
    <p class="text-[13px] text-rose-700 break-words">${esc(String(detail || ''))}</p>
    <p class="text-[11px] text-slate-500 mt-2">Send this line to support and we can fix it quickly.</p>`);
}
