// Four inputs -> one pipeline. Capture runs in the browser (free); generation is rule-based unless AI boost is on.
import { S, save, uid, sha256 } from './store.js';
import { sceneOf } from './scenes.js';
import { loadScript } from './ui.js';
import { knowledgePoints, summarize, detectDistrict, sentences } from './nlp.js';
import { buildQuestions } from './questions.js';
import { aiReady, aiPoints } from './ai.js';

export const MAX_CHARS = 30000;

// text -> fingerprint dedup -> knowledge points -> questions -> saved note
export async function makeNote({ title, text, source }) {
  text = text.trim().slice(0, MAX_CHARS);
  if (sentences(text).length < 3) throw new Error('Need at least 3 full sentences to build a quest.');
  const hash = await sha256(text);
  const dup = S.notes.find(n => n.hash === hash);
  if (dup) return { note: dup, reused: true };
  const id = uid();
  let points, summary, engine = 'rules', aiFailed = false;
  if (aiReady()) {
    try { ({ points, summary } = await aiPoints(text)); engine = 'ai'; } catch { aiFailed = true; /* fall back to rules */ }
  }
  points ??= knowledgePoints(text);
  summary = summary?.length ? summary : summarize(text);
  if (points.length < 2) throw new Error('Could not find enough key ideas. Try a longer or clearer text.');
  const note = {
    id, hash, title: title?.trim() || summary[0].slice(0, 48), text, source, engine,
    district: detectDistrict(text, sceneOf(S.profile?.mode).districts),
    summary, points, questions: buildQuestions(id, points), createdAt: Date.now(), mastery: {}
  };
  S.notes.unshift(note);
  save();
  try { window.ncHit && window.ncHit('note'); } catch {}
  return { note, reused: false, aiFailed };
}

// ---------- 1. Live recording via the browser's speech recognition ----------
export const speechSupported = () => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
export function startDictation(onText, onState) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new R();
  rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US';
  let finalText = '', stopped = false;
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t.trim() + '. '; else interim += t;
    }
    onText(finalText, interim);
  };
  rec.onerror = e => onState('error', e.error);
  rec.onend = () => { if (!stopped) { try { rec.start(); } catch { onState('stopped'); } } else onState('stopped'); };
  rec.start(); onState('recording');
  return () => { stopped = true; rec.stop(); };
}

// ---------- 2. Photo -> OCR (Tesseract.js, runs locally in the browser) ----------
export async function ocrImages(files, onProgress) {
  await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
  let out = '';
  for (let i = 0; i < files.length; i++) {
    const { data } = await window.Tesseract.recognize(files[i], 'eng', {
      logger: m => m.status === 'recognizing text' && onProgress(Math.round(((i + m.progress) / files.length) * 100))
    });
    out += data.text.replace(/-\n/g, '').replace(/\n(?!\n)/g, ' ') + '\n\n';
  }
  return out.trim();
}

// ---------- 3. Long text: PDF (pdf.js, local) or .txt ----------
export async function readDocument(file, onProgress) {
  if (/\.txt$|\.md$/i.test(file.name) || file.type.startsWith('text/')) return file.text();
  if (!/\.pdf$/i.test(file.name)) throw new Error('Supported: PDF, TXT, MD');
  const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  await loadScript(base + 'pdf.min.js');
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = '';
  const pages = Math.min(pdf.numPages, 40);
  for (let p = 1; p <= pages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    out += tc.items.map(it => it.str).join(' ') + '\n';
    onProgress(Math.round(p / pages * 100));
    if (out.length > MAX_CHARS) break;
  }
  return out;
}

// ---------- 4. Link: captions / transcript pasted by the user ----------
// Strips SRT/VTT timing lines so pasted YouTube or lecture-capture captions become plain text.
export function cleanCaptions(raw) {
  const text = raw.replace(/^WEBVTT.*$/m, '')
    .replace(/^\d+\s*$/gm, '')
    .replace(/^\d{1,2}:\d{2}(:\d{2})?[.,]\d{3}\s*-->.*$/gm, '')
    .replace(/^\[?\d{1,2}:\d{2}(:\d{2})?\]?\s*/gm, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{2,}/g, '\n').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
  return punctuate(text);
}

// Auto-captions and dictation often have no punctuation; chunk into ~16-word sentences so the engine can work.
export function punctuate(text) {
  const ws = text.split(' ');
  if ((text.match(/[.!?]/g) || []).length > ws.length / 30) return text;
  const out = [];
  for (let i = 0; i < ws.length; i += 16) {
    const s = ws.slice(i, i + 16).join(' ');
    out.push(s.charAt(0).toUpperCase() + s.slice(1) + '.');
  }
  return out.join(' ');
}
