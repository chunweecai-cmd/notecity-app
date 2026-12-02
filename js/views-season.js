// Season pass (free track, cosmetic only) and decoration shop (coins earned by playing — no real-money currency).
import { S, save } from './store.js';
import { esc, btn, card, bar, toast } from './ui.js';
import { SHOP, SEASON_REWARDS } from './data.js';
import { seasonId, seasonTier, SEASON_STEP } from './game.js';

const back = '<a href="#/play" class="text-sm text-slate-500"><i class="fa fa-angle-left"></i> Play</a>';

export function viewSeason(el) {
  const sid = seasonId();
  if (S.prog.season.id !== sid) { S.prog.season = { id: sid, xp: 0, claimed: [] }; save(); }
  const tier = seasonTier(), xp = S.prog.season.xp;
  el.innerHTML = `<div class="p-4 space-y-4">${back}
    <h1 class="text-xl font-bold">Season ${sid.slice(1)} pass</h1>
    <p class="text-xs text-slate-500">4-week season · ${SEASON_STEP} XP per tier · rewards are cosmetic and you always see exactly what you get. No random boxes, nothing to buy here.</p>
    ${bar((xp % SEASON_STEP) / SEASON_STEP * 100, 'bg-violet-500', 'h-3')}
    <div class="text-sm text-center">${xp} XP · tier ${tier}/${SEASON_REWARDS.length}</div>
    <div class="grid grid-cols-2 gap-2">${SEASON_REWARDS.map((r, i) => {
      const got = S.prog.season.claimed.includes(i), open = i < tier;
      return `<div class="rounded-xl border p-3 text-sm ${open ? 'bg-white' : 'bg-slate-50 text-slate-400'}"><div class="text-[10px]">Tier ${i + 1}</div><div class="font-semibold">${esc(r)}</div>
        ${got ? '<div class="text-emerald-600 text-xs mt-1">✓ Claimed</div>' : open ? btn('Claim', `data-claim="${i}"`, 'bg-violet-600 text-white mt-2') : '<div class="text-xs mt-1">🔒</div>'}</div>`;
    }).join('')}</div></div>`;
  el.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
    S.prog.season.claimed.push(+b.dataset.claim); save(); toast(`Unlocked ${SEASON_REWARDS[+b.dataset.claim]}`); viewSeason(el);
  });
}

export function viewShop(el) {
  el.innerHTML = `<div class="p-4 space-y-4">${back}
    <div class="flex justify-between items-center"><h1 class="text-xl font-bold">Decorate your city</h1><span class="font-semibold">🪙 ${S.prog.coins}</span></div>
    <p class="text-xs text-slate-500">Coins are earned only by studying and can't be bought. Decorations are purely visual.</p>
    <div class="grid grid-cols-2 gap-2">${SHOP.map(s => {
      const own = S.prog.decor.includes(s.id);
      return card(`<div class="text-4xl">${s.icon}</div><div class="font-semibold text-sm">${esc(s.name)}</div>
        ${own ? '<div class="text-xs text-emerald-600 mt-1">✓ In your city</div>' : btn(`🪙 ${s.cost}`, `data-buy="${s.id}" ${S.prog.coins < s.cost ? 'disabled' : ''}`, 'bg-amber-500 text-white mt-2')}`, 'text-center');
    }).join('')}</div>
    ${card(`<div class="font-semibold text-sm">Premium cosmetic packs</div><p class="text-xs text-slate-500 mt-1">Fixed-content skins priced in real currency (e.g. "Night Market" city theme, US$2.99). Contents shown before purchase. <a href="#/pricing" class="text-indigo-600">See pricing</a></p>`)}
  </div>`;
  el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const item = SHOP.find(s => s.id === b.dataset.buy);
    if (S.prog.coins < item.cost) return;
    S.prog.coins -= item.cost; S.prog.decor.push(item.id); save();
    toast(`${item.icon} ${item.name} placed in your city`); viewShop(el);
  });
}
