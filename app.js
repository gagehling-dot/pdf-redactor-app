// PDF Redactor, phone/tablet test version. Everything runs in this browser tab:
// pdf.js reads and draws pages, Tesseract reads scans, pdf-lib builds the result.
// The document stays in memory; nothing is stored or sent (see the CSP in index.html).
import * as pdfjsLib from './vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', location.href).href;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------- language
const T = {
  en: {test: 'test version', open: 'Open PDF', save: 'Save redacted PDF', lock: 'Everything stays on this device. Nothing is sent anywhere.',
    preview: 'preview as redacted', empty: 'Open a PDF to start. Use invented test files only.', find: 'Find a word', termph: 'Name, place …',
    go: 'Find', auto: 'Automatic detection', detect: 'Detect', marks: 'Marks', nomarks: 'No marks yet.', times: 'Timings (this device)',
    tabpage: 'Page', tabfinds: 'Finds', names: 'Names', places: 'Places', dates: 'Dates', numbers: 'Phone, e-mail, IBAN',
    cases: 'Case numbers', search: 'Your search words', page: 'Page', of: 'of', scan: 'scan', loading: 'Opening …',
    ocr: 'Reading scanned pages', ocrstart: 'Loading text recognition (first time takes longer) …', ready: 'Ready.',
    tOpen: 'open file', tText: 'read text', tOcr: 'text recognition', tPerPage: 'per scanned page', tDetect: 'detection',
    tSave: 'save', tCheck: 'check after saving', saving: 'Saving page', checking: 'Checking the result: reading marked pages again',
    created: 'Redacted PDF created', passed: 'Automatic check passed', problems: 'Automatic check FOUND PROBLEMS',
    leftover: 'marked word(s) are still readable in the result. Do NOT use this file.',
    review: 'Please look through every page of the result yourself. The program can only check words it was able to read.',
    download: 'Download', close: 'Close', size: 'File size', nothing: 'Nothing is marked yet.', hits: 'proposal(s)', none: 'Nothing found.',
    wait: 'Text recognition is still running. Wait until all pages are read.', manual: 'Drawn areas: not supported in this test version.'},
  de: {test: 'Testversion', open: 'PDF öffnen', save: 'Geschwärzte PDF speichern', lock: 'Alles bleibt auf diesem Gerät. Nichts wird gesendet.',
    preview: 'Vorschau wie geschwärzt', empty: 'Öffnen Sie eine PDF. Nur erfundene Testdateien verwenden.', find: 'Wort suchen', termph: 'Name, Ort …',
    go: 'Suchen', auto: 'Automatische Erkennung', detect: 'Erkennen', marks: 'Markierungen', nomarks: 'Noch keine Markierungen.', times: 'Zeiten (dieses Gerät)',
    tabpage: 'Seite', tabfinds: 'Treffer', names: 'Namen', places: 'Orte', dates: 'Datumsangaben', numbers: 'Telefon, E-Mail, IBAN',
    cases: 'Aktenzeichen', search: 'Ihre Suchwörter', page: 'Seite', of: 'von', scan: 'Scan', loading: 'Wird geöffnet …',
    ocr: 'Gescannte Seiten werden gelesen', ocrstart: 'Texterkennung wird geladen (beim ersten Mal dauert es länger) …', ready: 'Bereit.',
    tOpen: 'Datei öffnen', tText: 'Text lesen', tOcr: 'Texterkennung', tPerPage: 'pro gescannter Seite', tDetect: 'Erkennung',
    tSave: 'Speichern', tCheck: 'Prüfung nach dem Speichern', saving: 'Seite wird gespeichert', checking: 'Ergebnis wird geprüft: markierte Seiten werden erneut gelesen',
    created: 'Geschwärzte PDF erstellt', passed: 'Automatische Prüfung bestanden', problems: 'Automatische Prüfung hat PROBLEME GEFUNDEN',
    leftover: 'markierte Wörter sind im Ergebnis noch lesbar. Diese Datei NICHT verwenden.',
    review: 'Bitte sehen Sie jede Seite des Ergebnisses selbst durch. Das Programm kann nur Wörter prüfen, die es lesen konnte.',
    download: 'Herunterladen', close: 'Schließen', size: 'Dateigröße', nothing: 'Noch nichts markiert.', hits: 'Vorschläge', none: 'Nichts gefunden.',
    wait: 'Die Texterkennung läuft noch. Warten Sie, bis alle Seiten gelesen sind.', manual: 'Von Hand gezogene Bereiche: in dieser Testversion nicht möglich.'},
};
let lang = navigator.language && !navigator.language.startsWith('de') ? 'en' : 'de';
const t = k => (T[lang] && T[lang][k]) || T.en[k] || k;
function applyLang() {
  document.documentElement.lang = lang; $('#lang').value = lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(e => { e.placeholder = t(e.dataset.tp); });
  renderKinds(); renderList(); renderTimes(); if (doc) showPage(cur);
}

// ---------------------------------------------------------------- word lists (same as the Mac version)
let R = null;          // rules.json
let towns = null;      // first word -> [town names, longest first]
async function loadRules() {
  R = await (await fetch('data/rules.json')).json();
  for (const k of ['first_names', 'roles', 'title_words', 'stop', 'rel_words', 'common_word_names', 'not_places', 'regions', 'place_starters']) R[k] = new Set(R[k]);
  towns = new Map();
  for (const n of R.towns) { const f = n.split(/[\s-]/)[0]; if (!towns.has(f)) towns.set(f, []); towns.get(f).push(n); }
  for (const v of towns.values()) v.sort((a, b) => b.length - a.length);
}

// ---------------------------------------------------------------- state (memory only)
let doc = null, bytes = null, pages = [], cur = 0, scale = 1, hits = [], nid = 1, ocrWorker = null, ocrBusy = false;
const times = {};
const KINDS = [['names', 1], ['places', 1], ['dates', 1], ['numbers', 1], ['cases', 1]];

// ---------------------------------------------------------------- open a PDF
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  status(t('loading')); hits = []; renderList(); for (const k in times) delete times[k];
  const t0 = performance.now();
  bytes = new Uint8Array(await f.arrayBuffer());
  doc = await pdfjsLib.getDocument({data: bytes.slice(), isEvalSupported: false}).promise;   // pdf.js keeps its own copy
  pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i), vp = p.getViewport({scale: 1});
    pages.push({w: vp.width, h: vp.height, words: [], text: '', map: [], kind: 'text', ocr: 'no'});
  }
  times.open = performance.now() - t0;
  const t1 = performance.now();
  for (let i = 0; i < pages.length; i++) await readTextLayer(i);
  times.text = performance.now() - t1;
  $('#empty').hidden = true; $('#pagewrap').hidden = false;
  for (const id of ['bSave', 'bFind', 'bDetect']) $('#' + id).disabled = false;
  cur = 0; await showPage(0); renderTimes();
  const scans = pages.filter(p => p.kind === 'scan').length;
  if (scans) runOcr(); else status(t('ready'));
};

async function readTextLayer(i) {
  const page = await doc.getPage(i + 1), vp = page.getViewport({scale: 1}), tc = await page.getTextContent();
  const words = []; let line = 0, lastY = null;
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) { if (it.hasEOL) line++; continue; }
    const m = pdfjsLib.Util.transform(vp.transform, it.transform);
    const x = m[4], y = m[5], fh = Math.hypot(m[2], m[3]) || it.height || 10;
    if (lastY !== null && Math.abs(y - lastY) > fh * 0.5) line++;
    lastY = y;
    const cw = it.str.length ? it.width / it.str.length : 0;       // approximate: same width per character
    const re = /\S+/g; let mm;
    while ((mm = re.exec(it.str))) words.push({t: mm[0], b: [x + mm.index * cw, y - fh * 0.85, x + (mm.index + mm[0].length) * cw, y + fh * 0.2], line});
    if (it.hasEOL) line++;
  }
  const p = pages[i];
  if (words.map(w => w.t).join('').length < 20) { p.kind = 'scan'; p.ocr = 'pending'; return; }
  setWords(i, words);
}

function setWords(i, words) {
  let text = '', map = [], last = null;
  words.forEach((w, k) => {
    if (text) { text += (w.line !== last ? '\n' : ' '); map.push(-1); }
    for (let c = 0; c < w.t.length; c++) { text += w.t[c]; map.push(k); }
    last = w.line;
  });
  Object.assign(pages[i], {words, text, map});
}

// ---------------------------------------------------------------- OCR for scanned pages
async function ocrWorkerReady() {
  if (ocrWorker) return ocrWorker;
  status(t('ocrstart'));
  const abs = p => new URL(p, location.href).href;
  ocrWorker = await Tesseract.createWorker('deu', 1, {
    workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/core'),
    langPath: abs('vendor/tessdata'), gzip: true, cacheMethod: 'none', workerBlobURL: false});
  return ocrWorker;
}
async function ocrCanvas(canvas, k) {      // -> words in page points
  const w = await ocrWorkerReady();
  const {data} = await w.recognize(canvas, {}, {blocks: true, text: false});
  const words = []; let line = 0;
  for (const b of data.blocks || []) for (const par of b.paragraphs) for (const l of par.lines) {
    for (const x of l.words) if (x.text.trim()) words.push({t: x.text, b: [x.bbox.x0 / k, x.bbox.y0 / k, x.bbox.x1 / k, x.bbox.y1 / k], line, conf: x.confidence});
    line++;
  }
  return words;
}
async function runOcr() {
  if (ocrBusy) return; ocrBusy = true;
  const todo = pages.map((p, i) => i).filter(i => pages[i].ocr === 'pending');
  $('#prog').hidden = false; $('#prog').max = todo.length; $('#prog').value = 0;
  const t0 = performance.now(); let n = 0;
  for (const i of todo) {
    status(`${t('ocr')}: ${n + 1} ${t('of')} ${todo.length}`);
    const k = 300 / 72, canvas = await renderToCanvas(i, k);
    setWords(i, await ocrCanvas(canvas, k)); pages[i].ocr = 'done';
    n++; $('#prog').value = n; times.ocr = performance.now() - t0; times.ocrPages = n; renderTimes();
    if (i === cur) showPage(cur);
  }
  $('#prog').hidden = true; ocrBusy = false; status(t('ready'));
}

// ---------------------------------------------------------------- drawing pages
async function renderToCanvas(i, k) {
  const page = await doc.getPage(i + 1), vp = page.getViewport({scale: k});
  const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({canvas: c, canvasContext: ctx, viewport: vp}).promise;
  return c;
}
let renderSeq = 0;
async function showPage(i) {
  if (!doc) return;
  cur = Math.max(0, Math.min(pages.length - 1, i)); const p = pages[cur], seq = ++renderSeq;
  const avail = $('#stage').clientWidth - 24; scale = Math.min(2.5, Math.max(0.3, avail / p.w));
  const dpr = window.devicePixelRatio || 1, page = await doc.getPage(cur + 1), vp = page.getViewport({scale: scale * dpr});
  if (seq !== renderSeq) return;
  const c = $('#pc'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  c.style.width = (p.w * scale) + 'px'; c.style.height = (p.h * scale) + 'px';
  await page.render({canvas: c, canvasContext: c.getContext('2d'), viewport: vp}).promise;
  $('#plabel').textContent = `${t('page')} ${cur + 1} ${t('of')} ${pages.length}` + (p.kind === 'scan' ? ` (${t('scan')})` : '');
  renderOv();
}
function renderOv(flash) {
  const ov = $('#ov'); ov.innerHTML = ''; const pv = $('#preview').checked, z = scale;
  for (const h of hits) {
    if (h.page !== cur || (pv && !h.on)) continue;
    for (const r of h.rects) {
      const d = document.createElement('div'); d.className = 'box' + (pv ? ' pv' : (h.on ? '' : ' off')) + (flash === h.id ? ' flash' : '');
      d.style.cssText = `left:${r[0] * z}px;top:${r[1] * z}px;width:${(r[2] - r[0]) * z}px;height:${(r[3] - r[1]) * z}px`;
      if (!pv) d.onclick = () => { h.on = !h.on; renderOv(); renderList(); };
      ov.appendChild(d);
    }
  }
}
$('#prev').onclick = () => showPage(cur - 1); $('#next').onclick = () => showPage(cur + 1);
$('#preview').onchange = () => renderOv();
window.addEventListener('resize', () => { if (doc) showPage(cur); });

// ---------------------------------------------------------------- finding text
const UP = 'A-ZÄÖÜ', LOW = 'a-zäöüß';
const TOKEN = `(?:[${UP}][${LOW}]+(?:-[${UP}][${LOW}]+)*|[${UP}]{2,}(?:-[${UP}]{2,})*)`;
// German spellings: ü = ue, ß = ss, upper/lower case, genitive -s, line breaks between words
function termRegex(term) {
  const v = {'ä': '(?:ä|ae)', 'ö': '(?:ö|oe)', 'ü': '(?:ü|ue)', 'ß': '(?:ß|ss)', 'Ä': '(?:Ä|Ae)', 'Ö': '(?:Ö|Oe)', 'Ü': '(?:Ü|Ue)'};
  let s = term.trim().replace(/ae/gi, m => '\u0001' + m).replace(/oe/gi, m => '\u0002' + m).replace(/ue/gi, m => '\u0003' + m).replace(/ss/gi, m => '\u0004' + m);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\u0001') { out += '(?:ae|ä)'; i += 2; continue; }
    if (c === '\u0002') { out += '(?:oe|ö)'; i += 2; continue; }
    if (c === '\u0003') { out += '(?:ue|ü)'; i += 2; continue; }
    if (c === '\u0004') { out += '(?:ss|ß)'; i += 2; continue; }
    if (v[c]) { out += v[c]; continue; }
    if (/\s/.test(c)) { out += '\\s+'; continue; }
    if (c === '-') { out += '-\\s*'; continue; }
    out += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`(?<![\\p{L}\\d])${out}(?:s|'s?)?(?![\\p{L}\\d])`, 'giu');
}
function spanRects(i, s, e) {      // character span -> boxes (one per line), from the words it touches
  const p = pages[i], seen = new Set(), byLine = new Map();
  for (let k = s; k < e; k++) { const w = p.map[k]; if (w >= 0) seen.add(w); }
  for (const w of seen) { const x = p.words[w], r = byLine.get(x.line); byLine.set(x.line, r ? [Math.min(r[0], x.b[0]), Math.min(r[1], x.b[1]), Math.max(r[2], x.b[2]), Math.max(r[3], x.b[3])] : [...x.b]); }
  return [...byLine.values()];
}
function context(text, s, e) { return (s > 30 ? '…' : '') + text.slice(Math.max(0, s - 30), s) + '[[' + text.slice(s, e) + ']]' + text.slice(e, e + 30) + (e + 30 < text.length ? '…' : ''); }
function addHit(list, i, s, e, kind, label) {
  const rects = spanRects(i, s, e); if (!rects.length) return;
  const key = i + ':' + rects.map(r => r.map(v => v.toFixed(1)).join(',')).join(';');
  if (hits.some(h => h.key === key) || list.some(h => h.key === key)) return;
  list.push({id: nid++, key, page: i, rects, text: pages[i].text.slice(s, e), kind, label, on: true, ctx: context(pages[i].text, s, e)});
}

$('#bFind').onclick = find; $('#term').onkeydown = e => { if (e.key === 'Enter') find(); };
function find() {
  const term = $('#term').value.trim(); if (!term || !doc) return;
  const rx = termRegex(term), list = [];
  pages.forEach((p, i) => { for (const m of p.text.matchAll(rx)) addHit(list, i, m.index, m.index + m[0].length, 'search', term); });
  hits.push(...list); renderList(); renderOv();
  status(list.length ? `„${term}“: ${list.length} ${t('hits')}` : t('none'));
  if (list.length) showPage(list[0].page);
}

// ---------------------------------------------------------------- automatic detection (subset of the Mac rules)
const MONTHS = '(?:Januar|Februar|M(?:ä|ae)rz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)';
const PATTERNS = {
  dates: [`(?<!\\d)\\d{1,2} ?\\. ?\\d{1,2} ?\\. ?(?:\\d{4}|\\d{2})(?!\\d)`, `(?<!\\d)\\d{1,2}\\. ?${MONTHS}(?: +'?\\d{2,4})?`, `${MONTHS} +'?\\d{4}`,
    `(?<!\\d)\\d{4}-\\d{2}-\\d{2}(?!\\d)`, `(?<!\\d)\\d{1,2}\\/\\d{4}(?!\\d)`, `(?<![\\p{L}])(?:Frühjahr|Sommer|Herbst|Winter|Anfang|Mitte|Ende) +(?:19|20)\\d{2}(?!\\d)`],
  numbers: [`(?<![\\w.])(?:\\+49|0049|0)[\\s\\-/()]*\\d(?:[\\s\\-/()]*\\d){6,12}(?!\\d)`, `[\\w.+-]+ ?@ ?[\\w-]+(?: ?\\. ?[\\w-]+)*\\.[a-z]{2,}`   /* OCR may add spaces around @ and dots */,
    `\\b[A-Z]{2}\\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\\b`, `(?<!\\d)\\d{5}(?!\\d)`],
  cases: [`\\b\\d{1,3} ?[A-Za-zÄÖÜ]{1,4} ?\\d{1,5}\\/\\d{2,4}\\b`],
};
const ABSTRACT = /(?:ung|ungen|heit|keit|schaft|nis|tät|ion|ismus)$/i;
function nameWordOk(w) { return !R.stop.has(w) && !R.title_words.has(w) && !R.roles.has(w) && !R.rel_words.has(w) && !(ABSTRACT.test(w) && !R.first_names.has(w)); }
const reEscape = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME = `${TOKEN}(?:[ ](?:von |van |de |zu )?${TOKEN}){0,2}`;
let _cueRx = null;     // "Herr / Frau / Rechtsanwalt / Mutter ... + name", built once
const cueRx = () => _cueRx || (_cueRx = new RegExp(`(?<![\\p{L}])(?:${[...R.roles, ...R.rel_words, 'Herr', 'Herrn', 'Frau', 'Familie']
  .sort((a, b) => b.length - a.length).map(reEscape).join('|')})[ ,:]+(?:(?:Dr|Prof|med)\\.? ?)*(${NAME})`, 'gu'));
function nameSpans(text) {
  const out = [], push = (s, e) => {      // cut leading/trailing title, role and stop words, like the Mac version
    let words = text.slice(s, e).split(/(\s+)/);   // keep the spaces to count positions
    const ok = w => nameWordOk(w.replace(/[.,;:]$/, ''));
    while (words.length && !ok(words[0])) { s += words[0].length + (words[1] || '').length; words = words.slice(2); }
    while (words.length && !ok(words[words.length - 1])) words = words.slice(0, -2);
    const n = words.join('');
    if (n.length >= 2 && words.filter((w, k) => k % 2 === 0).every(ok)) out.push([s, s + n.length]);
  };
  for (const m of text.matchAll(cueRx())) push(m.index + m[0].length - m[1].length, m.index + m[0].length);
  for (const m of text.matchAll(new RegExp(`(?<![\\p{L}])(?:Dr|Prof)\\. ?(?:med\\. ?)?(${NAME})`, 'gu'))) push(m.index + m[0].length - m[1].length, m.index + m[0].length);
  for (const m of text.matchAll(new RegExp(`(?<![\\p{L}-])(${TOKEN})[ ](${TOKEN})(?![\\p{L}-])`, 'gu')))     // known first name + surname
    if (m[1].split('-').every(x => R.first_names.has(x)) && nameWordOk(m[2])) out.push([m.index, m.index + m[0].length]);
  for (const m of text.matchAll(new RegExp(`(?<![\\p{L}-])(${TOKEN}), ?(${TOKEN})(?![\\p{L}-])`, 'gu')))   // "Kowalski, Jan"
    if (m[2].split('-').every(x => R.first_names.has(x[0] + x.slice(1).toLowerCase())) && nameWordOk(m[1]) && !towns.has(m[1]) && !R.first_names.has(m[1])) out.push([m.index, m.index + m[0].length]);
  return out;
}
function placeSpans(text) {
  const out = [];
  for (const m of text.matchAll(new RegExp(`(?<![\\p{L}-])[${UP}][\\p{L}]+`, 'gu'))) {
    const cand = towns.get(m[0]) || (R.regions.has(m[0]) ? [m[0]] : null); if (!cand) continue;
    for (const n of cand) if (text.startsWith(n, m.index) && !/[\p{L}-]/u.test(text[m.index + n.length] || '')) { out.push([m.index, m.index + n.length]); break; }
  }
  return out;
}
$('#bDetect').onclick = () => {
  if (pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const kinds = [...document.querySelectorAll('#kinds input:checked')].map(i => i.dataset.k), t0 = performance.now(), list = [];
  pages.forEach((p, i) => {
    const text = p.text;
    for (const k of kinds) {
      if (PATTERNS[k]) for (const src of PATTERNS[k]) for (const m of text.matchAll(new RegExp(src, 'giu'))) addHit(list, i, m.index, m.index + m[0].length, k, k);
    }
    if (kinds.includes('names')) {
      const spans = nameSpans(text); spans.forEach(([s, e]) => addHit(list, i, s, e, 'names', 'names'));
      const surnames = new Set(spans.flatMap(([s, e]) => text.slice(s, e).split(/[\s,]+/)).filter(w => w.length >= 3 && nameWordOk(w) && !R.first_names.has(w)));
      for (const w of surnames) for (const m of text.matchAll(termRegex(w))) addHit(list, i, m.index, m.index + m[0].length, 'names', 'names');   // other mentions
    }
    if (kinds.includes('places')) placeSpans(text).forEach(([s, e]) => addHit(list, i, s, e, 'places', 'places'));
  });
  hits.push(...list); times.detect = performance.now() - t0;
  renderList(); renderOv(); renderTimes(); status(`${list.length} ${t('hits')}`);
};
function renderKinds() { $('#kinds').innerHTML = KINDS.map(([k, on]) => `<label class="chk"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}> ${esc(t(k))}</label>`).join(''); }

// ---------------------------------------------------------------- list of marks
function renderList() {
  const L = $('#list'); if (!hits.length) { L.textContent = t('nomarks'); return; }
  L.innerHTML = ''; L.className = '';
  const groups = new Map();
  for (const h of hits) { const k = h.kind + '|' + h.text.toLowerCase().replace(/\s+/g, ' '); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(h); }
  for (const [, arr] of groups) {
    const on = arr.filter(h => h.on).length, g = document.createElement('div'); g.className = 'grp';
    g.innerHTML = `<div class="gh"><input type="checkbox" ${on === arr.length ? 'checked' : ''}><span class="t"></span><span class="hint">${esc(t(arr[0].kind))} · ${on}/${arr.length}</span></div>`;
    g.querySelector('.t').textContent = arr[0].text;
    g.querySelector('input').onchange = e => { arr.forEach(h => h.on = e.target.checked); renderList(); renderOv(); };
    for (const h of arr) {
      const it = document.createElement('div'); it.className = 'it' + (h.on ? '' : ' off');
      it.innerHTML = `<input type="checkbox" ${h.on ? 'checked' : ''}><span class="p">S.${h.page + 1}</span><span class="c">${esc(h.ctx).replace('[[', '<b>').replace(']]', '</b>')}</span>`;
      it.querySelector('input').onclick = e => e.stopPropagation();
      it.querySelector('input').onchange = e => { h.on = e.target.checked; renderList(); renderOv(); };
      it.onclick = async () => { document.body.classList.remove('showpanel'); setTab('viewer'); await showPage(h.page); renderOv(h.id);
        const b = document.querySelector('.box.flash'); if (b) b.scrollIntoView({block: 'center', inline: 'center', behavior: 'smooth'}); };
      g.appendChild(it);
    }
    L.appendChild(g);
  }
}

// ---------------------------------------------------------------- saving: pages become pictures
$('#bSave').onclick = async () => {
  if (pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const marked = hits.filter(h => h.on); if (!marked.length) { status(t('nothing')); return; }
  const {PDFDocument} = PDFLib, out = await PDFDocument.create({updateMetadata: false}), t0 = performance.now();
  $('#prog').hidden = false; $('#prog').max = pages.length;
  for (let i = 0; i < pages.length; i++) {
    status(`${t('saving')} ${i + 1} ${t('of')} ${pages.length}`); $('#prog').value = i;
    const k = 200 / 72, c = await renderToCanvas(i, k), ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    for (const h of marked) if (h.page === i) for (const r of h.rects) ctx.fillRect(r[0] * k - 3, r[1] * k - 3, (r[2] - r[0]) * k + 6, (r[3] - r[1]) * k + 6);
    const jpg = new Uint8Array(await (await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8))).arrayBuffer());
    const img = await out.embedJpg(jpg), pg = out.addPage([pages[i].w, pages[i].h]);
    pg.drawImage(img, {x: 0, y: 0, width: pages[i].w, height: pages[i].h});
    c.width = c.height = 0;                   // free the memory of the picture
  }
  const result = await out.save({useObjectStreams: true});
  times.save = performance.now() - t0;
  // check after saving: read the SAVED file again with OCR (marked pages) and look for the marked words
  const t1 = performance.now(), check = await pdfjsLib.getDocument({data: result.slice(), isEvalSupported: false}).promise;
  const words = [...new Set(marked.map(h => h.text.trim()).filter(x => x.length >= 3))], mpages = [...new Set(marked.map(h => h.page))];
  let leftover = 0, n = 0;
  for (const i of mpages) {
    status(`${t('checking')} (${++n} ${t('of')} ${mpages.length})`); $('#prog').value = n; $('#prog').max = mpages.length;
    const page = await check.getPage(i + 1), vp = page.getViewport({scale: 300 / 72}), c = document.createElement('canvas');
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    await page.render({canvas: c, canvasContext: c.getContext('2d'), viewport: vp}).promise;
    const text = (await ocrCanvas(c, 300 / 72)).map(w => w.t).join(' '); c.width = c.height = 0;
    for (const w of words) leftover += (text.match(termRegex(w)) || []).length;
  }
  times.check = performance.now() - t1; $('#prog').hidden = true; renderTimes(); status(t('ready'));
  showResult(result, leftover);
};
function showResult(result, leftover) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `redacted_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.pdf`;
  const url = URL.createObjectURL(new Blob([result], {type: 'application/pdf'}));
  $('#card').innerHTML = `<h2>${esc(t('created'))}</h2>
    <p class="${leftover ? 'bad' : 'ok'}">${leftover ? '⚠ ' + esc(t('problems')) : '✓ ' + esc(t('passed'))}</p>
    ${leftover ? `<p class="bad">${leftover} ${esc(t('leftover'))}</p>` : ''}
    <div class="warn"><b>${esc(t('review'))}</b></div>
    <p class="hint">${esc(t('size'))}: ${(result.length / 1e6).toFixed(2)} MB</p>
    <div class="btns"><button class="btn" id="mx">${esc(t('close'))}</button><a class="btn primary" id="dl" href="${url}" download="${name}">${esc(t('download'))}</a></div>`;
  $('#modal').hidden = false;
  $('#mx').onclick = () => { $('#modal').hidden = true; URL.revokeObjectURL(url); };
}

// ---------------------------------------------------------------- small helpers
function status(s) { $('#status').textContent = s; }
function renderTimes() {
  const f = ms => ms == null ? '–' : (ms / 1000).toFixed(1) + ' s', rows = [[t('tOpen'), f(times.open)], [t('tText'), f(times.text)]];
  if (times.ocrPages) rows.push([t('tOcr'), f(times.ocr)], [t('tPerPage'), f(times.ocr / times.ocrPages)]);
  rows.push([t('tDetect'), f(times.detect)], [t('tSave'), f(times.save)], [t('tCheck'), f(times.check)]);
  $('#times').innerHTML = rows.map(([a, b]) => `<div><span>${esc(a)}</span><b>${b}</b></div>`).join('');
}
function setTab(name) { document.body.classList.toggle('showpanel', name === 'panel'); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('act', b.dataset.tab === name)); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { setTab(b.dataset.tab); if (b.dataset.tab === 'viewer' && doc) showPage(cur); });
$('#lang').onchange = e => { lang = e.target.value; applyLang(); };
await loadRules(); applyLang(); renderTimes();
// Keep the program files on the device for offline use (not on the Mac test server, where files change often;
// add ?sw to test it there). Documents never pass through this.
if ('serviceWorker' in navigator && (location.hostname !== '127.0.0.1' || location.search.includes('sw')))
  navigator.serviceWorker.register('sw.js').catch(() => {});
