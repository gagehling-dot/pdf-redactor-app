// Shared core of the phone/tablet app (used by app.js and by the measurement page on the Mac):
// open a PDF, read its text with positions, draw pages, read scanned pages with OCR.
// Everything happens in this browser tab; nothing is stored or sent.
import * as pdfjsLib from './vendor/pdfjs/pdf.min.mjs';

const BASE = new URL('./', import.meta.url).href;
pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + 'vendor/pdfjs/pdf.worker.min.mjs';
export {pdfjsLib};

// Phones refuse (or silently leave blank) very large pictures: iPhones allow about 16.7 million pixels
// per picture and limited memory for all of them together, so pictures are kept below this size.
export const MAX_PIXELS = 14e6;

export function openPdf(bytes) {
  return pdfjsLib.getDocument({
    data: bytes, isEvalSupported: false, enableXfa: false,
    wasmUrl: BASE + 'vendor/pdfjs/wasm/',                      // decoders for JPEG 2000 / JBIG2 scans
    iccUrl: BASE + 'vendor/pdfjs/iccs/',
    standardFontDataUrl: BASE + 'vendor/pdfjs/standard_fonts/',
    cMapUrl: BASE + 'vendor/pdfjs/cmaps/', cMapPacked: true,
  }).promise;
}

// free everything pdf.js holds for a document
export function closePdf(doc) { try { (doc.loadingTask || doc).destroy(); } catch {} }

export async function pageSizes(doc) {
  const out = [];
  for (let i = 1; i <= doc.numPages; i++) { const vp = (await doc.getPage(i)).getViewport({scale: 1}); out.push({w: vp.width, h: vp.height}); }
  return out;
}

// width of a text in the font set in MEASURE; "fi", "fl" ... are kept apart, a joined sign can be a letter narrower
const widthOf = t => MEASURE.measureText(t.replace(/f(?=[fijlt])/g, 'f\u200c')).width;
const MEASURE = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')).getContext('2d');

// How much of the page is covered by pictures, and where (page points). A scan with a typed stamp or a
// letter pasted in as a picture has some typed text, but the words in the picture still need OCR.
async function pictures(page, vp) {
  const {OPS, Util} = pdfjsLib, ops = await page.getOperatorList(), out = [], stack = []; let m = vp.transform;
  const add = () => {
    const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]], ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]];
    const r = [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(vp.width, Math.max(...xs)), Math.min(vp.height, Math.max(...ys))];
    if (r[2] > r[0] && r[3] > r[1]) out.push(r);
  };
  const paint = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject]);
  ops.fnArray.forEach((fn, n) => {
    const a = ops.argsArray[n];
    if (fn === OPS.save) stack.push(m);
    else if (fn === OPS.restore) m = stack.pop() || m;
    else if (fn === OPS.transform) m = Util.transform(m, a);
    else if (fn === OPS.paintFormXObjectBegin) { stack.push(m); if (a[0]) m = Util.transform(m, a[0]); }
    else if (fn === OPS.paintFormXObjectEnd) m = stack.pop() || m;
    else if (paint.has(fn)) add();
  });
  page.cleanup();
  return out;
}
// same limits as Pdf.picture_needs_ocr on the Mac
async function pictureNeedsOcr(page, vp, words) {
  const rs = await pictures(page, vp), share = rs.reduce((n, r) => n + (r[2] - r[0]) * (r[3] - r[1]), 0) / (vp.width * vp.height);
  if (share < 0.12) return false;
  let typed = 0;
  for (const w of words) { const x = (w.b[0] + w.b[2]) / 2, y = (w.b[1] + w.b[3]) / 2; if (rs.some(r => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3])) typed += w.t.length; }
  return typed < 800 * Math.min(1, share);
}

// Some programs store every visible hyphen as a "soft hyphen" (U+00AD). pdf.js leaves these out of the text, so
// "Müller-Lüdenscheidt" would arrive as "MüllerLüdenscheidt" and "Kowal-" (end of line) as "Kowal". The drawing
// commands still have them: both are walked through letter by letter, and the hyphens are put back.
// texts: the words as pdf.js gave them, glyphs: the letters as drawn. -> the words with their hyphens
const plain = s => s.normalize('NFKD').replace(/[\s\p{Cf}]/gu, '');
export function lostHyphens(texts, glyphs) {
  const at = []; let drawn = '';
  glyphs.forEach((g, n) => {
    if (g !== '\u00ad') { drawn += plain(g); return; }
    const before = glyphs[n - 1], after = glyphs[n + 1];
    if (before && plain(before) && !(after && /^\s+$/.test(after) && !/\p{L}$/u.test(before))) at.push(drawn.length);     // not a dash between spaces
  });
  if (!at.length || texts.map(plain).join('') !== drawn) return texts;      // the two do not match: change nothing
  let pos = 0;
  return texts.map(t => {
    let out = '';
    for (const c of t) { out += c; const n = plain(c).length; pos += n; if (n && at.includes(pos)) out += '-'; }
    return out;
  });
}
async function drawnGlyphs(page) {
  const {OPS} = pdfjsLib, ops = await page.getOperatorList(), out = [];
  ops.fnArray.forEach((fn, n) => { if (fn === OPS.showText) for (const g of ops.argsArray[n][0]) if (g && typeof g === 'object') out.push(g.unicode || ''); });
  return out;
}

// Typewriter-like fonts: every sign has the same width. pdf.js calls them "sans-serif", and measuring with such a
// font is wrong by several letters. Returns font name -> width of one sign as a share of the font size.
export function fixedWidths(items) {
  const seen = new Map(), out = new Map();
  for (const it of items) {
    const size = Math.hypot(it.transform[0], it.transform[1]);
    if (!size || it.str.length < 4 || !/\p{L}/u.test(it.str)) continue;        // digits are equally wide in most fonts
    const share = Math.round(it.width / it.str.length / size * 1000) / 1000;
    if (!seen.has(it.fontName)) seen.set(it.fontName, new Map());
    const m = seen.get(it.fontName); if (!m.has(share)) m.set(share, new Set()); m.get(share).add(it.str);
  }
  for (const [font, m] of seen) {
    const [share, texts] = [...m].sort((a, b) => b[1].size - a[1].size)[0];
    const all = [...m.values()].reduce((n, t) => n + t.size, 0);
    if (texts.size >= 3 && texts.size > all / 2) out.set(font, share); else if (m.has(0.6)) out.set(font, 0.6);      // 0.6: Courier and its relatives
  }
  return out;
}

// typed words of a page, in page points, and whether the page (also) needs OCR
export async function readTyped(doc, i) {
  const page = await doc.getPage(i + 1), vp = page.getViewport({scale: 1}), tc = await page.getTextContent();
  const words = [], fixed = fixedWidths(tc.items); let line = 0, lastY = null, item = 0;
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) { if (it.hasEOL) line++; continue; }
    const m = pdfjsLib.Util.transform(vp.transform, it.transform);
    const x = m[4], y = m[5], fh = Math.hypot(m[2], m[3]) || it.height || 10;
    const ang = Math.atan2(m[1], m[0]), turned = Math.abs(ang) > 0.02;      // text set sideways or slanted
    if (lastY !== null && Math.abs(y - lastY) > fh * 0.5) line++;
    lastY = y;
    // where does each word start inside the text piece? pdf.js only gives the width of the whole piece, so the
    // letters are measured with a similar font and scaled to that width; a margin covers what is left over
    // (an earlier version assumed equal letter widths and could leave the first letter of a word visible)
    const fam = (tc.styles[it.fontName] || {}).fontFamily || 'sans-serif';
    MEASURE.font = `100px ${fam}`;
    const full = widthOf(it.str) || 1, f = it.width / full, pad = fh * 0.3 + 1;
    const at = n => x + widthOf(it.str.slice(0, n)) * f;
    // justified text: the extra width sits in the spaces, not in the letters. Which of the two it is cannot be
    // known here, so the box covers both places; tighten() then looks at the drawn page
    const nat = fh / 100, gaps = (it.str.match(/\s/g) || []).length, extra = gaps ? (it.width - full * nat) / gaps : 0;
    const at2 = n => gaps ? x + widthOf(it.str.slice(0, n)) * nat + (it.str.slice(0, n).match(/\s/g) || []).length * extra : at(n);
    const each = (fixed.get(it.fontName) || 0) * Math.hypot(it.transform[0], it.transform[1]), more = gaps ? (it.width - it.str.length * each) / gaps : 0;
    const at3 = n => x + n * each + (it.str.slice(0, n).match(/\s/g) || []).length * more;
    const re = /\S+/g, count = (it.str.match(re) || []).length; let mm, nth = 0; item++;
    while ((mm = re.exec(it.str))) {
      const s0 = mm.index, e0 = s0 + mm[0].length, x0 = [at(s0), at2(s0)], x1 = [at(e0), at2(e0)];
      if (each) { x0.push(at3(s0)); x1.push(at3(e0)); }
      let b = [Math.min(...x0) - pad, y - fh * 0.95, Math.max(...x1) + pad, y + fh * 0.25];
      if (each) { x0.splice(0, 3, x0[2], x0[2]); x1.splice(0, 3, x1[2], x1[2]); }        // for tighten(): the exact one
      if (turned) {                          // turn the box around the start of the text piece
        const c = Math.cos(ang), s = Math.sin(ang), pt = (px, py) => [x + (px - x) * c - (py - y) * s, y + (px - x) * s + (py - y) * c];
        const ps = [pt(b[0], b[1]), pt(b[2], b[1]), pt(b[2], b[3]), pt(b[0], b[3])];
        b = [Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1])), Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1]))];
      }
      // u + separate dots = one "ü"; the "soft hyphen" some programs write for every visible hyphen = "-"
      const t = mm[0].normalize('NFC').replace(/\u00ad/g, '-'), prev = words[words.length - 1];
      if (/^\p{M}/u.test(t) && prev && prev.line === line) {        // the dots came as a text piece of their own
        prev.t = (prev.t + t).normalize('NFC'); prev.q = null; nth++;                     // put together from two pieces: the wide box stays
        prev.b = [Math.min(prev.b[0], b[0]), Math.min(prev.b[1], b[1]), Math.max(prev.b[2], b[2]), Math.max(prev.b[3], b[3])];
      } else words.push(turned ? {t, b, line, turned} : {t, b, line, q: {item, nth: nth++, count, x: [x, x + it.width], x0, x1}});   // q: for tighten()
    }
    if (it.hasEOL) line++;
  }
  if (words.length) lostHyphens(words.map(w => w.t), await drawnGlyphs(page)).forEach((x, n) => { words[n].t = x; });
  return {words, scan: words.map(w => w.t).join('').length < 20 || await pictureNeedsOcr(page, vp, words)};
}
// words of a page made on a computer; null if the page needs OCR
export async function readTextLayer(doc, i) { const r = await readTyped(doc, i); return r.scan ? null : r.words; }

// OCR words + typed words of the same page (like merge_layer on the Mac): typed words are exact and replace
// the OCR reading at the same place; typed words the OCR did not see are added at the end
export function mergeTyped(ocr, typed) {
  const share = (a, b) => {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    return w > 0 && h > 0 ? w * h / Math.min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1])) : 0;
  };
  const out = [], used = new Set();
  for (const w of ocr) {
    const hit = typed.map((t, n) => n).filter(n => share(w.b, typed[n].b) > 0.5);
    if (!hit.length) out.push(w);
    for (const n of hit) if (!used.has(n)) { used.add(n); out.push({...typed[n], line: w.line, block: w.block}); }
  }
  typed.forEach((t, n) => { if (!used.has(n)) out.push({...t, line: 't' + t.line, block: 'typed'}); });
  return out;
}

// "Vor- und Nachname": the hyphen stands for a missing part, the word is complete (redact_engine.py _NOT_JOINED)
const NOT_JOINED = new Set(['und', 'oder', 'bzw', 'sowie', 'bis', 'u', 'o', 'als', 'noch', 'aber', 'statt', 'wie', 'auch', 'sondern']);
// is b the word that starts the line below the line ending with a (and not the next column at the same height)?
function continues(a, line) {
  const b = line[0].b; if (a.turned) return true;                    // sideways: only "directly next in the text" can be checked
  const h = Math.max(1e-6, Math.min(a.b[3] - a.b[1], b[3] - b[1])), down = (b[1] + b[3]) / 2 - (a.b[1] + a.b[3]) / 2;
  return down > 0.5 * h && down < 3 * h && Math.max(...line.map(w => w.b[2])) > a.left - 3 * h && b[0] < a.b[2];
}
// words -> page text + for each character the word it belongs to (-1 = space). Like the Mac version
// (redact_engine.page_chars), line ends become a space, so a name wrapped onto the next line is still
// found; a new block of text (OCR) adds a second space. A word divided at the end of a line is put together
// again ("Kowal-" + "ski" = "Kowalski"; "Müller-" + "Lüdenscheidt" keeps its hyphen).
export function buildText(words) {
  const lines = [];
  words.forEach((w, k) => { const l = lines[lines.length - 1]; if (l && l[0].line === w.line && l[0].block === w.block) l.push({...w, k}); else lines.push([{...w, k}]); });
  let text = '', last = null, glue = false; const map = [];
  const put = (w, t) => {
    if (text && !glue) { const sep = last && w.block !== last.block ? '  ' : ' '; text += sep; for (const _ of sep) map.push(-1); }
    for (let c = 0; c < t.length; c++) { text += t[c]; map.push(w.k); }
    last = w; glue = false;
  };
  while (lines.length) {
    const line = lines.shift(), end = line[line.length - 1], m = /^(.*\p{L})[-‐\u00ad]$/u.exec(end.t);
    let next = -1;
    if (m) {
      const a = {...end, left: Math.min(...line.map(w => w.b[0]))};
      for (let n = 0; n < Math.min(lines.length, a.turned ? 1 : 60); n++) if (continues(a, lines[n])) { next = n; break; }
    }
    const word = next < 0 ? '' : (/^\p{L}+/u.exec(lines[next][0].t) || [''])[0], small = !!word && word[0] === word[0].toLowerCase();
    line.forEach((w, j) => {
      const join = word && j === line.length - 1 && !(small && NOT_JOINED.has(word));
      put(w, join && small ? m[1] : w.t); glue = !!join;
    });
    if (glue) lines.unshift(...lines.splice(next, 1));
  }
  return {text, map};
}

// The measured word edges are not exact, so readTyped widens every box; that also covers letters of the words
// beside it. Here the drawn page decides. A piece of text with n words must show n - 1 gaps that are wider
// than the gaps between letters: the edges go into the middle of these gaps (also right for justified text).
// If the gaps are not clear (underlined, coloured background, spaced letters) the wide box stays, because a
// visible letter is worse than a covered neighbour.
// dark: 1 per pixel that is not white, w × h pixels, k pixels per point. Changes the boxes in words.
export function tightEdges(words, dark, w, h, k) {
  const items = new Map();
  for (const wd of words) if (wd.q && !wd.turned) { if (!items.has(wd.q.item)) items.set(wd.q.item, []); items.get(wd.q.item).push(wd); }
  for (const list of items.values()) {
    const {count, x} = list[0].q; if (list.length !== count) continue;
    const box = list[0].b, fh = (box[3] - box[1]) / 1.2, pad = fh * 0.3 + 1, need = Math.max(2, fh * 0.1 * k);
    const y0 = Math.max(0, Math.floor((box[1] + fh * 0.15) * k)), y1 = Math.min(h - 1, Math.ceil((box[3] - fh * 0.03) * k));
    const white = c => { if (c < 0 || c >= w) return true; for (let y = y0; y <= y1; y++) if (dark[y * w + c]) return false; return true; };
    // first and last drawn column of the piece, and the white runs between them
    let a = Math.floor(x[0] * k) - 1, z = Math.ceil(x[1] * k) + 1;
    while (a < z && white(a)) a++; while (z > a && white(z)) z--;
    if (z <= a) continue;
    const runs = []; for (let c = a; c <= z; c++) if (white(c)) { const s = c; while (white(c + 1)) c++; runs.push([s, c + 1]); }
    runs.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
    const wide = i => runs[i] ? runs[i][1] - runs[i][0] : 0, n = count - 1;
    if (n && (wide(n - 1) < need || wide(n - 1) < 1.1 * wide(n))) continue;             // the spaces do not stand out
    const cut = runs.slice(0, n).sort((p, q) => p[0] - q[0]);
    // only a little wider than the gaps between letters (fixed-width fonts, a "1" in a date): then every gap must
    // also lie where the measured widths expect it
    if (n && wide(n - 1) < 1.35 * wide(n) && !cut.every((g, i) => [0, 1].every(v => {
      const mid = (list[i].q.x1[v] + list[i + 1].q.x0[v]) / 2; return Math.abs((g[0] + g[1]) / 2 / k - mid) < fh * 0.12; }))) continue;
    const part = list.map((_, i) => [i ? cut[i - 1][1] : a, i < n ? cut[i][0] : z + 1]);   // where the letters of each word are
    // plausible? every part must be about as wide as its word, measured both ways
    const fits = list.every((wd, i) => { const q = wd.q, got = (part[i][1] - part[i][0]) / k, m = [q.x1[0] - q.x0[0], q.x1[1] - q.x0[1]];
      return got > Math.min(...m) * 0.75 - fh * 0.2 && got < Math.max(...m) * 1.25 + fh * 0.2; });
    if (!fits) continue;
    // outside the piece: up to the middle of the white space there
    let l = 0, r = 0; const far = Math.ceil(pad * 2 * k); while (l < far && white(a - 1 - l)) l++; while (r < far && white(z + 1 + r)) r++;
    list.forEach((wd, i) => {
      const left = i ? cut[i - 1][1] - cut[i - 1][0] : l, right = i < n ? cut[i][1] - cut[i][0] : r;
      wd.b = [(part[i][0] - Math.min(left / 2, pad * k)) / k, wd.b[1], (part[i][1] + Math.min(right / 2, pad * k)) / k, wd.b[3]];
    });
  }
}
export async function tighten(doc, i, words) {
  if (!words.some(w => w.q)) return;
  const {canvas: c, k} = await renderPage(doc, i, 2.5);
  try {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, dark = new Uint8Array(c.width * c.height);
    for (let p = 0, o = 0; p < dark.length; p++, o += 4) if (d[o] < 240 || d[o + 1] < 240 || d[o + 2] < 240) dark[p] = 1;
    tightEdges(words, dark, c.width, c.height, k);
  } finally { freeCanvas(c); }
}

export function freeCanvas(c) { if (c) { c.width = 0; c.height = 0; } }

// draw page i at k pixels per point (made smaller if the picture would be too large); white background
export async function renderPage(doc, i, k) {
  const page = await doc.getPage(i + 1), v1 = page.getViewport({scale: 1});
  k = Math.min(k, Math.sqrt(MAX_PIXELS / (v1.width * v1.height)));
  const vp = page.getViewport({scale: k}), c = document.createElement('canvas');
  c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error(`page ${i + 1}: this device refused a picture of ${c.width}×${c.height} pixels`);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({canvas: c, canvasContext: ctx, viewport: vp}).promise;
  return {canvas: c, k};
}

// share of nearly white pixels (sampled): a scan that drew as an empty page is suspicious
export function blankShare(c) {
  const ctx = c.getContext('2d'), step = Math.max(1, Math.floor(Math.sqrt(c.width * c.height / 40000)));
  let white = 0, n = 0;
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  for (let y = 0; y < c.height; y += step) for (let x = 0; x < c.width; x += step) {
    const o = (y * c.width + x) * 4; n++; if (d[o] > 245 && d[o + 1] > 245 && d[o + 2] > 245) white++;
  }
  return n ? white / n : 1;
}

let worker = null;
export async function ocrWorker() {
  if (worker) return worker;
  worker = await Tesseract.createWorker('deu', 1, {
    workerPath: BASE + 'vendor/tesseract/worker.min.js', corePath: BASE + 'vendor/tesseract/core',
    langPath: BASE + 'vendor/tessdata', gzip: true, cacheMethod: 'none', workerBlobURL: false});
  return worker;
}
// OCR of a drawn page -> words in page points (k = pixels per point of the canvas)
export async function ocrCanvas(canvas, k) {
  const w = await ocrWorker();
  const {data} = await w.recognize(canvas, {}, {blocks: true, text: false});
  const words = []; let line = 0, block = 0;
  for (const b of data.blocks || []) {
    for (const par of b.paragraphs) for (const l of par.lines) {
      for (const x of l.words) if (x.text.trim()) words.push({t: x.text, b: [x.bbox.x0 / k, x.bbox.y0 / k, x.bbox.x1 / k, x.bbox.y1 / k], line, block, conf: x.confidence});
      line++;
    }
    block++;
  }
  return words;
}
// Like _to_gap on the Mac: a word box that starts or ends inside a letter grows sideways while there is ink
// next to it, at most a third of its height, so no strip of the letter stays visible
function toGap(words, canvas, k) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  for (const w of words) {
    const h = (w.b[3] - w.b[1]) * k, reach = Math.max(1, Math.round(0.35 * h)), y = Math.max(0, Math.round(w.b[1] * k)), n = Math.min(H - y, Math.round(h));
    if (n < 1) continue;
    const ink = (x, wd) => { const d = ctx.getImageData(x, y, wd, n).data, c = new Array(wd).fill(false); for (let i = 0; i < wd * n; i++) if (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114 < 140) c[i % wd] = true; return c; };
    const x0 = Math.round(w.b[0] * k), x1 = Math.round(w.b[2] * k), a = Math.max(0, x0 - reach), b = Math.min(W, x1 + reach); let l = 0, r = 0;
    if (x0 > a) { const c = ink(a, x0 - a); while (c.length && c.pop()) l++; }
    if (b > x1) for (const c of ink(x1, b - x1)) { if (!c) break; r++; }
    w.b = [w.b[0] - l / k, w.b[1], w.b[2] + r / k, w.b[3]];
  }
  return words;
}
// Like read_page on the Mac: if a page reads badly it may lie upside down or sideways, so the other directions
// are tried and the clearly best one is used. The boxes always fit the page as it is.
export async function readCanvas(canvas, k) {
  const words = await ocrCanvas(canvas, k);
  if (words.length && words.reduce((n, w) => n + w.conf, 0) / words.length >= 70) return toGap(words, canvas, k);
  const score = ws => ws.reduce((n, w) => n + (w.conf >= 70 ? w.t.length : 0), 0);
  let best = words, top = 1.5 * score(words) + 20;
  if (!words.length) return words;
  const W = canvas.width / k, H = canvas.height / k;
  const back = {180: b => [W - b[2], H - b[3], W - b[0], H - b[1]], 90: b => [b[1], H - b[2], b[3], H - b[0]], 270: b => [W - b[3], b[0], W - b[1], b[2]]};
  for (const turn of [180, 90, 270]) {        // clockwise
    const c = document.createElement('canvas'), side = turn !== 180;
    c.width = side ? canvas.height : canvas.width; c.height = side ? canvas.width : canvas.height;
    const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(turn * Math.PI / 180); x.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    const ws = await ocrCanvas(c, k); freeCanvas(c);
    if (score(ws) > top) { top = score(ws); best = ws.map(w => ({...w, b: back[turn](w.b)})); }
  }
  return toGap(best, canvas, k);
}
