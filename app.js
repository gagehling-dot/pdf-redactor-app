// PDF Redactor, phone/tablet test version. Everything runs in this browser tab:
// pdf.js reads and draws pages, Tesseract reads scans, pdf-lib builds the result.
// The document stays in memory; nothing is stored or sent (see the CSP in index.html).
import {openPdf, closePdf, pageSizes, readTextLayer, buildText, renderPage, freeCanvas, blankShare, ocrWorker, ocrCanvas} from './core.js';
import {makeDetector} from './detect.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// ---------------------------------------------------------------- language
const T = {
  en: {test: 'test version', open: 'Open PDF', save: 'Save redacted PDF', lock: 'Everything stays on this device. Nothing is sent anywhere.',
    preview: 'preview as redacted', empty: 'Open a PDF to start. Use invented test files only.', find: 'Find a word', termph: 'Name, place …',
    go: 'Find', auto: 'Automatic detection', detect: 'Detect', marks: 'Marks', nomarks: 'No marks yet.', times: 'Timings (this device)',
    tabpage: 'Page', tabfinds: 'Finds', search: 'Your search words', page: 'Page', of: 'of', scan: 'scan', loading: 'Opening …',
    ocr: 'Reading scanned pages', ocrstart: 'Loading text recognition (first time takes longer) …', ready: 'Ready.',
    tOpen: 'open file', tText: 'read text', tOcr: 'text recognition', tPerPage: 'per scanned page', tDetect: 'detection',
    tSave: 'save', tCheck: 'check after saving', saving: 'Saving page', checking: 'Checking the result: reading marked pages again',
    created: 'Redacted PDF created', passed: 'Automatic check passed', problems: 'Automatic check FOUND PROBLEMS',
    leftover: 'marked word(s) are still readable in the result. Do NOT use this file.',
    review: 'Please look through every page of the result yourself. The program can only check words it was able to read.',
    download: 'Download', close: 'Close', size: 'File size', nothing: 'Nothing is marked yet.', hits: 'proposal(s)', none: 'Nothing found.',
    wait: 'Text recognition is still running. Wait until all pages are read.',
    words: 'words read', noread: 'no text could be read on this page',
    blankscan: 'This scanned page drew as an empty white page on this device, so nothing on it can be found. Check it in another program.',
    failed: 'could not be read', unread: 'Pages where no text could be read (nothing on them can be found automatically or checked)',
    error: 'Error', common: 'also a common word: check', names: 'Names', places: 'Places & addresses',
    dates: 'Dates', phones: 'Phone numbers', emails: 'E-mail addresses', iban: 'IBAN / bank account', plz: 'Postal codes (5 digits)',
    cases: 'Case numbers', insurance: 'Insurance numbers', refs: 'Numbers after a label (Az., Kunden-Nr. …)',
    ids: 'ID / pension insurance numbers', plates: 'Number plates', ages: 'Ages', years: 'Years on their own'},
  de: {test: 'Testversion', open: 'PDF öffnen', save: 'Geschwärzte PDF speichern', lock: 'Alles bleibt auf diesem Gerät. Nichts wird gesendet.',
    preview: 'Vorschau wie geschwärzt', empty: 'Öffnen Sie eine PDF. Nur erfundene Testdateien verwenden.', find: 'Wort suchen', termph: 'Name, Ort …',
    go: 'Suchen', auto: 'Automatische Erkennung', detect: 'Erkennen', marks: 'Markierungen', nomarks: 'Noch keine Markierungen.', times: 'Zeiten (dieses Gerät)',
    tabpage: 'Seite', tabfinds: 'Treffer', search: 'Ihre Suchwörter', page: 'Seite', of: 'von', scan: 'Scan', loading: 'Wird geöffnet …',
    ocr: 'Gescannte Seiten werden gelesen', ocrstart: 'Texterkennung wird geladen (beim ersten Mal dauert es länger) …', ready: 'Bereit.',
    tOpen: 'Datei öffnen', tText: 'Text lesen', tOcr: 'Texterkennung', tPerPage: 'pro gescannter Seite', tDetect: 'Erkennung',
    tSave: 'Speichern', tCheck: 'Prüfung nach dem Speichern', saving: 'Seite wird gespeichert', checking: 'Ergebnis wird geprüft: markierte Seiten werden erneut gelesen',
    created: 'Geschwärzte PDF erstellt', passed: 'Automatische Prüfung bestanden', problems: 'Automatische Prüfung hat PROBLEME GEFUNDEN',
    leftover: 'markierte Wörter sind im Ergebnis noch lesbar. Diese Datei NICHT verwenden.',
    review: 'Bitte sehen Sie jede Seite des Ergebnisses selbst durch. Das Programm kann nur Wörter prüfen, die es lesen konnte.',
    download: 'Herunterladen', close: 'Schließen', size: 'Dateigröße', nothing: 'Noch nichts markiert.', hits: 'Vorschläge', none: 'Nichts gefunden.',
    wait: 'Die Texterkennung läuft noch. Warten Sie, bis alle Seiten gelesen sind.',
    words: 'Wörter gelesen', noread: 'auf dieser Seite konnte kein Text gelesen werden',
    blankscan: 'Diese gescannte Seite erscheint auf diesem Gerät als leere weiße Seite, daher kann darauf nichts gefunden werden. Bitte in einem anderen Programm prüfen.',
    failed: 'konnte nicht gelesen werden', unread: 'Seiten ohne lesbaren Text (darauf kann nichts automatisch gefunden oder geprüft werden)',
    error: 'Fehler', common: 'auch ein gewöhnliches Wort: prüfen', names: 'Namen', places: 'Orte & Adressen',
    dates: 'Datumsangaben', phones: 'Telefonnummern', emails: 'E-Mail-Adressen', iban: 'IBAN / Bankverbindung', plz: 'Postleitzahlen (5 Ziffern)',
    cases: 'Aktenzeichen', insurance: 'Versichertennummern', refs: 'Nummern nach einer Bezeichnung (Az., Kunden-Nr. …)',
    ids: 'Ausweis- / Rentenversicherungsnummern', plates: 'Kfz-Kennzeichen', ages: 'Altersangaben', years: 'Jahreszahlen allein'},
};
// reasons shown next to each proposal (English text comes from the Mac rules, see rules.json "why")
const WHY_DE = {'after Herr/Frau': 'nach Herr/Frau', 'after Dr./Prof.': 'nach Dr./Prof.', 'after a family word or role': 'nach Verwandtschaftswort oder Rolle',
  'after geb./geborene': 'nach geb./geborene', 'known first name': 'bekannter Vorname', 'name at a court signature (Richter/in, gez. ...)': 'Name bei einer Gerichtsunterschrift (Richter/in, gez. ...)', 'known first name + surname': 'bekannter Vorname + Nachname', 'name before (Tante) etc.': 'Name vor (Tante) o. ä.',
  'nickname (genannt ...)': 'Spitzname (genannt …)', 'initials': 'Initialen', 'surname, first name': 'Nachname, Vorname', 'after Name:/Vorname:': 'nach Name:/Vorname:',
  'street + house number': 'Straße + Hausnummer', 'after a postal code': 'nach einer Postleitzahl', 'after wohnt in / geboren in ...': 'nach wohnt in / geboren in …',
  'before angestellt / wohnhaft ...': 'vor angestellt / wohnhaft …', 'official list of German towns': 'amtliche Liste deutscher Gemeinden',
  'same word found elsewhere in the file': 'dasselbe Wort an anderer Stelle der Datei gefunden', 'name list (from the language model)': 'Namensliste (aus dem Sprachmodell)', 'pattern': 'Muster', 'your search word': 'Ihr Suchwort'};
let lang = (() => { try { return localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en'); } catch { return 'de'; } })();
const t = k => (T[lang] && T[lang][k]) || T.en[k] || k;
const why = w => lang === 'de' ? (WHY_DE[w] || w) : w;
function applyLang() {
  document.documentElement.lang = lang; $('#lang').value = lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(e => { e.placeholder = t(e.dataset.tp); });
  renderKinds(); renderList(); renderTimes(); if (doc) showPage(cur);
}

// ---------------------------------------------------------------- errors are shown on screen (there is no console on a phone)
function showError(msg) {
  const e = $('#err'); e.hidden = false;
  e.textContent = `${t('error')}: ${String(msg).slice(0, 300)}`;
}
window.addEventListener('error', e => showError(e.message || e.error));
window.addEventListener('unhandledrejection', e => showError((e.reason && (e.reason.message || e.reason)) || 'unknown'));

// ---------------------------------------------------------------- state (memory only)
let D = null;                     // detector made from data/rules.json
let doc = null, pages = [], cur = 0, scale = 1, hits = [], nid = 1, ocrBusy = false, ticks = null;
const times = {};

// ---------------------------------------------------------------- open a PDF
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('#err').hidden = true; status(t('loading')); hits = []; renderList(); for (const k in times) delete times[k];
  if (doc) { closePdf(doc); doc = null; }
  try {
    const t0 = performance.now();
    doc = await openPdf(new Uint8Array(await f.arrayBuffer()));
    pages = (await pageSizes(doc)).map(s => ({...s, words: [], text: '', map: [], kind: 'text', ocr: 'no'}));
    times.open = performance.now() - t0;
    const t1 = performance.now();
    for (let i = 0; i < pages.length; i++) {
      const words = await readTextLayer(doc, i);
      if (words) setWords(i, words); else Object.assign(pages[i], {kind: 'scan', ocr: 'pending'});
    }
    times.text = performance.now() - t1;
  } catch (err) { status(''); showError(err.message || err); return; }
  $('#empty').hidden = true; $('#pagewrap').hidden = false;
  for (const id of ['bSave', 'bFind', 'bDetect']) $('#' + id).disabled = false;
  cur = 0; await showPage(0); renderTimes();
  if (pages.some(p => p.kind === 'scan')) runOcr(); else status(t('ready'));
};
function setWords(i, words) { Object.assign(pages[i], {words}, buildText(words)); }

// ---------------------------------------------------------------- OCR for scanned pages
async function runOcr() {
  if (ocrBusy) return; ocrBusy = true;
  const todo = pages.map((p, i) => i).filter(i => pages[i].ocr === 'pending');
  $('#prog').hidden = false; $('#prog').max = todo.length; $('#prog').value = 0;
  const t0 = performance.now(); let n = 0;
  status(t('ocrstart'));
  try { await ocrWorker(); } catch (err) { showError(err.message || err); }
  for (const i of todo) {
    status(`${t('ocr')}: ${n + 1} ${t('of')} ${todo.length}`);
    let canvas = null;
    try {
      const r = await renderPage(doc, i, 300 / 72); canvas = r.canvas;
      pages[i].blank = blankShare(canvas) > 0.995;
      setWords(i, await ocrCanvas(canvas, r.k)); pages[i].ocr = 'done';
    } catch (err) { pages[i].ocr = 'failed'; showError(`${t('page')} ${i + 1}: ${err.message || err}`); }
    freeCanvas(canvas);
    n++; $('#prog').value = n; times.ocr = performance.now() - t0; times.ocrPages = n; renderTimes();
    if (i === cur) showPage(cur);
  }
  $('#prog').hidden = true; ocrBusy = false; status(t('ready'));
}

// ---------------------------------------------------------------- drawing pages
let renderSeq = 0, task = null;
async function showPage(i) {
  if (!doc) return;
  cur = Math.max(0, Math.min(pages.length - 1, i)); const p = pages[cur], seq = ++renderSeq;
  const avail = $('#stage').clientWidth - 24; scale = Math.min(2.5, Math.max(0.3, avail / p.w));
  const dpr = Math.min(window.devicePixelRatio || 1, 3), page = await doc.getPage(cur + 1);
  const k = Math.min(scale * dpr, Math.sqrt(8e6 / (p.w * p.h)));        // keep the screen picture small enough for phones
  if (seq !== renderSeq) return;
  if (task) { try { task.cancel(); } catch {} }
  const vp = page.getViewport({scale: k}), c = $('#pc');
  c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  c.style.width = (p.w * scale) + 'px'; c.style.height = (p.h * scale) + 'px';
  task = page.render({canvas: c, canvasContext: c.getContext('2d'), viewport: vp});
  try { await task.promise; } catch (err) { if (err && err.name !== 'RenderingCancelledException') showError(err.message || err); }
  let info = `${t('page')} ${cur + 1} ${t('of')} ${pages.length}`;
  if (p.kind === 'scan') info += p.ocr === 'done' ? ` (${t('scan')}, ${p.words.length} ${t('words')})` : p.ocr === 'failed' ? ` (${t('scan')}: ${t('failed')})` : ` (${t('scan')} …)`;
  $('#plabel').textContent = info;
  const warn = $('#pagewarn');
  warn.hidden = !(p.kind === 'scan' && (p.blank || (p.ocr === 'done' && !p.words.length) || p.ocr === 'failed'));
  warn.textContent = p.blank ? t('blankscan') : t('noread');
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
let rz = null; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (doc) showPage(cur); }, 150); });

// ---------------------------------------------------------------- marks
function spanRects(i, s, e) {      // character span -> boxes (one per line), from the words it touches
  const p = pages[i], seen = new Set(), byLine = new Map();
  for (let k = s; k < e; k++) { const w = p.map[k]; if (w >= 0) seen.add(w); }
  for (const w of seen) { const x = p.words[w], r = byLine.get(x.line); byLine.set(x.line, r ? [Math.min(r[0], x.b[0]), Math.min(r[1], x.b[1]), Math.max(r[2], x.b[2]), Math.max(r[3], x.b[3])] : [...x.b]); }
  return [...byLine.values()];
}
function context(text, s, e) { return (s > 30 ? '…' : '') + text.slice(Math.max(0, s - 30), s) + '[[' + text.slice(s, e) + ']]' + text.slice(e, e + 30) + (e + 30 < text.length ? '…' : ''); }
function addHit(list, i, s, e, kind, w, common) {
  const rects = spanRects(i, s, e); if (!rects.length) return;
  const key = i + ':' + rects.map(r => r.map(v => v.toFixed(1)).join(',')).join(';');
  if (hits.some(h => h.key === key) || list.some(h => h.key === key)) return;
  list.push({id: nid++, key, page: i, rects, text: pages[i].text.slice(s, e), kind, why: w, common, on: true, ctx: context(pages[i].text, s, e)});
}

$('#bFind').onclick = find; $('#term').onkeydown = e => { if (e.key === 'Enter') find(); };
function find() {
  const term = $('#term').value.trim(); if (!term || !doc) return;
  const rx = D.termRegex(term), list = [];
  pages.forEach((p, i) => { for (const m of p.text.matchAll(rx)) addHit(list, i, m.index, m.index + m[0].length, 'search', 'your search word'); });
  hits.push(...list); renderList(); renderOv();
  status(list.length ? `„${term}“: ${list.length} ${t('hits')}` : t('none'));
  if (list.length) showPage(list[0].page);
}

// ---------------------------------------------------------------- automatic detection (same rules as the Mac, without the language model)
$('#bDetect').onclick = () => {
  if (pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const kinds = [...document.querySelectorAll('#kinds input:checked')].map(i => i.dataset.k), t0 = performance.now(), list = [];
  D.detect(pages.map(p => p.text), kinds).forEach((found, i) => found.forEach(f => addHit(list, i, f.s, f.e, f.kind, f.why, f.common)));
  hits.push(...list); times.detect = performance.now() - t0;
  renderList(); renderOv(); renderTimes(); status(`${list.length} ${t('hits')}`);
};
function kindList() { return [{key: 'names', on: true}, {key: 'places', on: true}, ...D.detectors]; }
function renderKinds() {
  if (!D) return;
  if (ticks) for (const i of document.querySelectorAll('#kinds input')) ticks[i.dataset.k] = i.checked;
  else ticks = Object.fromEntries(kindList().map(k => [k.key, k.on]));
  $('#kinds').innerHTML = kindList().map(k => `<label class="chk"><input type="checkbox" data-k="${k.key}" ${ticks[k.key] ? 'checked' : ''}> ${esc(t(k.key))}</label>`).join('');
}

function renderList() {
  const L = $('#list'); if (!hits.length) { L.className = 'hint'; L.textContent = t('nomarks'); return; }
  L.innerHTML = ''; L.className = '';
  const groups = new Map();
  for (const h of hits) { const k = h.kind + '|' + (D ? D.norm(h.text) : h.text); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(h); }
  for (const [, arr] of groups) {
    const on = arr.filter(h => h.on).length, g = document.createElement('div'); g.className = 'grp';
    g.innerHTML = `<div class="gh"><input type="checkbox" ${on === arr.length ? 'checked' : ''}><span class="t"></span><span class="hint">${esc(t(arr[0].kind === 'search' ? 'search' : arr[0].kind))} · ${on}/${arr.length}</span></div>`;
    g.querySelector('.t').textContent = arr[0].text.replace(/\s+/g, ' ');
    g.querySelector('input').onchange = e => { arr.forEach(h => h.on = e.target.checked); renderList(); renderOv(); };
    for (const h of arr) {
      const it = document.createElement('div'); it.className = 'it' + (h.on ? '' : ' off');
      it.innerHTML = `<input type="checkbox" ${h.on ? 'checked' : ''}><span class="p">${lang === 'de' ? 'S.' : 'p.'}${h.page + 1}</span><span class="c">${esc(h.ctx).replace('[[', '<b>').replace(']]', '</b>')}`
        + `<i class="why">${esc(why(h.why))}</i>${h.common ? `<i class="bad"> (${esc(t('common'))})</i>` : ''}</span>`;
      it.querySelector('input').onclick = e => e.stopPropagation();
      it.querySelector('input').onchange = e => { h.on = e.target.checked; renderList(); renderOv(); };
      it.onclick = async () => { setTab('viewer'); await showPage(h.page); renderOv(h.id);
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
  try {
    const {PDFDocument} = PDFLib, out = await PDFDocument.create({updateMetadata: false}), t0 = performance.now();
    $('#prog').hidden = false; $('#prog').max = pages.length;
    for (let i = 0; i < pages.length; i++) {
      status(`${t('saving')} ${i + 1} ${t('of')} ${pages.length}`); $('#prog').value = i;
      const {canvas: c, k} = await renderPage(doc, i, 200 / 72), ctx = c.getContext('2d');
      ctx.fillStyle = '#000';
      for (const h of marked) if (h.page === i) for (const r of h.rects) ctx.fillRect(r[0] * k - 3, r[1] * k - 3, (r[2] - r[0]) * k + 6, (r[3] - r[1]) * k + 6);
      const jpg = new Uint8Array(await (await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8))).arrayBuffer());
      freeCanvas(c);                            // free the memory of the picture
      const img = await out.embedJpg(jpg), pg = out.addPage([pages[i].w, pages[i].h]);
      pg.drawImage(img, {x: 0, y: 0, width: pages[i].w, height: pages[i].h});
    }
    const result = await out.save({useObjectStreams: true});
    times.save = performance.now() - t0;
    // check after saving: read the SAVED file again with OCR (marked pages) and look for the marked words
    const t1 = performance.now(), check = await openPdf(result.slice());
    const words = [...new Set(marked.map(h => h.text.trim()).filter(x => x.length >= 3))], mpages = [...new Set(marked.map(h => h.page))];
    let leftover = 0, n = 0;
    for (const i of mpages) {
      status(`${t('checking')} (${++n} ${t('of')} ${mpages.length})`); $('#prog').value = n; $('#prog').max = mpages.length;
      const {canvas: c, k} = await renderPage(check, i, 300 / 72);
      const text = (await ocrCanvas(c, k)).map(w => w.t).join(' '); freeCanvas(c);
      for (const w of words) leftover += (text.match(D.termRegex(w)) || []).length;
    }
    closePdf(check);
    times.check = performance.now() - t1; $('#prog').hidden = true; renderTimes(); status(t('ready'));
    const unread = pages.map((p, i) => (p.kind === 'scan' && (p.ocr === 'failed' || p.blank || !p.words.length)) ? i + 1 : 0).filter(Boolean);
    showResult(result, leftover, unread);
  } catch (err) { $('#prog').hidden = true; status(''); showError(err.message || err); }
};
function showResult(result, leftover, unread) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `redacted_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.pdf`;
  const url = URL.createObjectURL(new Blob([result], {type: 'application/pdf'}));
  $('#card').innerHTML = `<h2>${esc(t('created'))}</h2>
    <p class="${leftover ? 'bad' : 'ok'}">${leftover ? '⚠ ' + esc(t('problems')) : '✓ ' + esc(t('passed'))}</p>
    ${leftover ? `<p class="bad">${leftover} ${esc(t('leftover'))}</p>` : ''}
    ${unread.length ? `<p class="bad">⚠ ${esc(t('unread'))}: ${unread.join(', ')}</p>` : ''}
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
$('#lang').onchange = e => { lang = e.target.value; try { localStorage.setItem('lang', lang); } catch {} applyLang(); };

try { D = makeDetector(await (await fetch('data/rules.json')).json()); } catch (err) { showError(err.message || err); }
applyLang(); renderTimes();
// Keep the program files on the device for offline use (not on the Mac test server, where files change often;
// add ?sw to test it there). Documents never pass through this.
if ('serviceWorker' in navigator && (location.hostname !== '127.0.0.1' || location.search.includes('sw')))
  navigator.serviceWorker.register('sw.js').catch(() => {});
