// Sharing: compressed link payloads (guest play without sign-up), emoji grids, PNG share cards with QR.
import { loadScript, toast, copyText } from './ui.js';

const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
export async function encode(obj) {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream('deflate-raw'));
  let s = '';
  for (let i = 0; i < bytes.length; i += 8000) s += String.fromCharCode(...bytes.subarray(i, i + 8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decode(str) {
  const bytes = await pipe(unb64url(str), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes));
}
export const appUrl = hash => `${location.origin}${location.pathname}#${hash}`;

export function emojiGrid(results) {
  return results.map(ok => (ok ? '🟩' : '🟥')).join('');
}

export async function shareText(text, url) {
  if (navigator.share) {
    try { await navigator.share({ text, url }); return; } catch { /* user cancelled → fall back */ }
  }
  copyText(url ? `${text}\n${url}` : text);
}

// PNG share card. Always carries the "AI-generated" label (EU AI Act Art. 50 transparency).
export async function shareCard({ title, big, sub, lines = [], url, emoji = '🏙️' }) {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1350;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#4f46e5'); grad.addColorStop(1, '#a855f7');
  g.fillStyle = grad; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = 'rgba(255,255,255,.12)';
  for (let i = 0; i < 14; i++) g.fillRect(60 + i * 72, 1010 - (i % 5) * 60 - 80, 52, 140 + (i % 5) * 60);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '120px serif'; g.fillText(emoji, 540, 230);
  g.font = 'bold 54px system-ui, sans-serif'; g.fillText(title.slice(0, 32), 540, 340);
  g.font = 'bold 150px system-ui, sans-serif'; g.fillText(big, 540, 520);
  g.font = '40px system-ui, sans-serif'; g.fillText(sub.slice(0, 44), 540, 600);
  g.font = '34px system-ui, sans-serif';
  lines.slice(0, 4).forEach((l, i) => g.fillText(String(l).slice(0, 48), 540, 690 + i * 52));
  if (url) {
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js');
      const qr = window.qrcode(0, 'L'); qr.addData(url); qr.make();
      const n = qr.getModuleCount(), size = 260, cell = size / n, x0 = 540 - size / 2, y0 = 920;
      g.fillStyle = '#fff'; g.fillRect(x0 - 16, y0 - 16, size + 32, size + 32);
      g.fillStyle = '#111';
      for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) g.fillRect(x0 + col * cell, y0 + r * cell, cell + 0.5, cell + 0.5);
    } catch { toast('QR code library failed to load; card saved without QR'); }
  }
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '28px system-ui, sans-serif';
  g.fillText('NoteCity · AI-generated study content · scan to play', 540, 1300);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png'); a.download = 'notecity-card.png'; a.click();
  toast('Share card saved as PNG');
}
