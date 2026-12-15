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

const MEASURE = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')).getContext('2d');

// words of a page made on a computer, in page points; null if the page has (almost) no text = a scan
export async function readTextLayer(doc, i) {
  const page = await doc.getPage(i + 1), vp = page.getViewport({scale: 1}), tc = await page.getTextContent();
  const words = []; let line = 0, lastY = null;
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) { if (it.hasEOL) line++; continue; }
    const m = pdfjsLib.Util.transform(vp.transform, it.transform);
    const x = m[4], y = m[5], fh = Math.hypot(m[2], m[3]) || it.height || 10;
    if (lastY !== null && Math.abs(y - lastY) > fh * 0.5) line++;
    lastY = y;
    // where does each word start inside the text piece? pdf.js only gives the width of the whole piece, so the
    // letters are measured with a similar font and scaled to that width; a margin covers what is left over
    // (an earlier version assumed equal letter widths and could leave the first letter of a word visible)
    const fam = (tc.styles[it.fontName] || {}).fontFamily || 'sans-serif';
    MEASURE.font = `100px ${fam}`;
    const full = MEASURE.measureText(it.str).width || 1, f = it.width / full, pad = fh * 0.3 + 1;
    const at = n => x + MEASURE.measureText(it.str.slice(0, n)).width * f;
    const re = /\S+/g; let mm;
    while ((mm = re.exec(it.str)))
      words.push({t: mm[0], b: [at(mm.index) - pad, y - fh * 0.95, at(mm.index + mm[0].length) + pad, y + fh * 0.25], line});
    if (it.hasEOL) line++;
  }
  return words.map(w => w.t).join('').length < 20 ? null : words;
}

// words -> page text + for each character the word it belongs to (-1 = space). Like the Mac version
// (redact_engine.page_chars), line ends become a space, so a name wrapped onto the next line is still
// found; a new block of text (OCR) adds a second space.
export function buildText(words) {
  let text = '', last = null; const map = [];
  words.forEach((w, k) => {
    if (text) { const sep = last && w.block !== last.block ? '  ' : ' '; text += sep; for (const _ of sep) map.push(-1); }
    for (let c = 0; c < w.t.length; c++) { text += w.t[c]; map.push(k); }
    last = w;
  });
  return {text, map};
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
