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
    preview: 'preview', empty: 'Open a PDF to start. Use invented test files only.', find: 'Find a word', termph: 'Name, place …',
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
    ids: 'ID / pension insurance numbers', plates: 'Number plates', ages: 'Ages', years: 'Years on their own',
    draw: '✎ Draw', drawing: '✓ Done drawing', undo: '↶ Undo', drawn: 'Drawn areas', drawnone: 'drawn area', del: 'Remove',
    drawhint: 'Drag a box over the area to cover (signature, stamp, photo). Tap "Drawing" again to stop.',
    tags: 'write labels into the boxes, e.g. [Person A], [Ort 1]', tagedit: 'Label for this group (empty = plain box):',
    settings: '⚙ Settings', stitle: 'Settings', sdefaults: 'Ticked when the app opens', slabel: 'Label style', lwords: '[Person A], [Ort 1]',
    lshort: '[P1], [O1]', lxx: 'XX for everything', sbox: 'Boxes', bblack: 'black', bwhite: 'white with a black frame',
    sbw: 'Black-and-white saving: grey values above this become white', snever: 'Never propose these words',
    sneverhint: 'Only everyday words that are wrongly proposed (e.g. a common noun). Never add names: a name on this list would no longer be found.',
    sneverempty: 'No words yet. Use ⊘ next to a found name or place.', ssave: 'Save settings', sreset: 'Reset', cancel: 'Cancel',
    sstored: 'Settings are kept on this device only (no document content).',
    never: '⊘', nevertip: 'Never propose this word', neverq: 'Never propose this word again (on this device)? Only for everyday words, never for names:',
    neverleft: 'left out by "never propose"', savetitle: 'Save redacted PDF', look: 'Look of the pages',
    lgray: 'grey (recommended)', lbw: 'black and white: smallest file, good for e-mail', lbwhint: 'Light pencil notes, stamps and photos may fade or disappear: check the result.',
    lcolor: 'keep colour (larger file)', willsave: 'mark(s) will be blacked out', withtags: 'with labels such as [Person A] (a label too long for its box is left out)',
    go2: 'Save', drawnnot: 'Drawn areas are covered but cannot be checked automatically: look at them yourself.',
    tagkey: 'The key (who is who) exists only in this app while it is open. It is not in the PDF.',
    settingsw: 'Settings', undow: ' Undo', save2: 'Save', starttitle: 'Black out personal data in a PDF',
    st1: 'Open', st1d: 'a PDF from your files. It stays on this device.',
    st2: 'Check', st2d: 'the proposals. Add missing words with "Find a word" or draw a box.',
    st3: 'Save', st3d: 'the result and look through every page yourself.',
    autodone: 'proposal(s) found automatically. Please check them.', pmoff: 'Do not black out', pmon: 'Black out again',
    pmnever: '⊘ Never propose this word', pmdel: '✕ Delete this box', pmlist: 'Show in the list',
    share: 'Share / save to Files', sharehint: 'Opens your device\'s own menu. You choose where the file goes.',
    tickall: 'tick all', newver: 'New version ready: tap to restart', version: 'Version', kmanual: 'Drawn areas', ksearch: 'Your search words'},
  de: {test: 'Testversion', open: 'PDF öffnen', save: 'Geschwärzte PDF speichern', lock: 'Alles bleibt auf diesem Gerät. Nichts wird gesendet.',
    preview: 'Vorschau', empty: 'Öffnen Sie eine PDF. Nur erfundene Testdateien verwenden.', find: 'Wort suchen', termph: 'Name, Ort …',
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
    ids: 'Ausweis- / Rentenversicherungsnummern', plates: 'Kfz-Kennzeichen', ages: 'Altersangaben', years: 'Jahreszahlen allein',
    draw: '✎ Zeichnen', drawing: '✓ Fertig', undo: '↶ Rückgängig', drawn: 'Gezeichnete Bereiche', drawnone: 'gezeichneter Bereich', del: 'Entfernen',
    drawhint: 'Ziehen Sie einen Kasten über den Bereich, der verdeckt werden soll (Unterschrift, Stempel, Foto). Zum Beenden „Zeichnen“ erneut antippen.',
    tags: 'Platzhalter in die Kästen schreiben, z. B. [Person A], [Ort 1]', tagedit: 'Platzhalter für diese Gruppe (leer = einfacher Kasten):',
    settings: '⚙ Einstellungen', stitle: 'Einstellungen', sdefaults: 'Beim Öffnen angehakt', slabel: 'Art der Platzhalter', lwords: '[Person A], [Ort 1]',
    lshort: '[P1], [O1]', lxx: 'XX für alles', sbox: 'Kästen', bblack: 'schwarz', bwhite: 'weiß mit schwarzem Rahmen',
    sbw: 'Speichern in Schwarzweiß: Grauwerte darüber werden weiß', snever: 'Diese Wörter nie vorschlagen',
    sneverhint: 'Nur Alltagswörter, die fälschlich vorgeschlagen werden (z. B. ein gewöhnliches Hauptwort). Nie Namen eintragen: ein Name auf dieser Liste würde nicht mehr gefunden.',
    sneverempty: 'Noch keine Wörter. Benutzen Sie ⊘ neben einem gefundenen Namen oder Ort.', ssave: 'Einstellungen speichern', sreset: 'Zurücksetzen', cancel: 'Abbrechen',
    sstored: 'Einstellungen bleiben nur auf diesem Gerät (kein Dokumentinhalt).',
    never: '⊘', nevertip: 'Dieses Wort nie vorschlagen', neverq: 'Dieses Wort nie mehr vorschlagen (auf diesem Gerät)? Nur für Alltagswörter, nie für Namen:',
    neverleft: 'durch „nie vorschlagen“ ausgelassen', savetitle: 'Geschwärzte PDF speichern', look: 'Aussehen der Seiten',
    lgray: 'grau (empfohlen)', lbw: 'schwarzweiß: kleinste Datei, gut für E-Mail', lbwhint: 'Helle Bleistiftnotizen, Stempel und Fotos können verblassen oder verschwinden: Ergebnis prüfen.',
    lcolor: 'Farbe behalten (größere Datei)', willsave: 'Markierung(en) werden geschwärzt', withtags: 'mit Platzhaltern wie [Person A] (ein Platzhalter, der nicht in seinen Kasten passt, wird weggelassen)',
    go2: 'Speichern', drawnnot: 'Gezeichnete Bereiche werden verdeckt, können aber nicht automatisch geprüft werden: bitte selbst ansehen.',
    tagkey: 'Die Zuordnung (wer wer ist) gibt es nur in dieser App, solange sie offen ist. Sie steht nicht in der PDF.',
    settingsw: 'Einstellungen', undow: ' Rückgängig', save2: 'Speichern', starttitle: 'Persönliche Daten in einer PDF schwärzen',
    st1: 'Öffnen', st1d: 'Sie eine PDF aus Ihren Dateien. Sie bleibt auf diesem Gerät.',
    st2: 'Prüfen', st2d: 'Sie die Vorschläge. Fehlendes mit „Wort suchen“ ergänzen oder einen Kasten zeichnen.',
    st3: 'Speichern', st3d: 'Sie das Ergebnis und sehen Sie jede Seite selbst durch.',
    autodone: 'Vorschläge automatisch gefunden. Bitte prüfen.', pmoff: 'Nicht schwärzen', pmon: 'Wieder schwärzen',
    pmnever: '⊘ Dieses Wort nie vorschlagen', pmdel: '✕ Diesen Kasten löschen', pmlist: 'In der Liste zeigen',
    share: 'Teilen / In Dateien sichern', sharehint: 'Öffnet das Menü Ihres Geräts. Sie wählen, wohin die Datei geht.',
    tickall: 'alle anhaken', newver: 'Neue Version bereit: tippen zum Neustarten', version: 'Version', kmanual: 'Gezeichnete Bereiche', ksearch: 'Ihre Suchwörter'},
};
// reasons shown next to each proposal (English text comes from the Mac rules, see rules.json "why")
const WHY_DE = {'after Herr/Frau': 'nach Herr/Frau', 'after Dr./Prof.': 'nach Dr./Prof.', 'after a family word or role': 'nach Verwandtschaftswort oder Rolle',
  'after geb./geborene': 'nach geb./geborene', 'known first name': 'bekannter Vorname', 'name at a court signature (Richter/in, gez. ...)': 'Name bei einer Gerichtsunterschrift (Richter/in, gez. ...)', 'known first name + surname': 'bekannter Vorname + Nachname', 'name before (Tante) etc.': 'Name vor (Tante) o. ä.',
  'nickname (genannt ...)': 'Spitzname (genannt …)', 'initials': 'Initialen', 'surname, first name': 'Nachname, Vorname', 'after Name:/Vorname:': 'nach Name:/Vorname:',
  'street + house number': 'Straße + Hausnummer', 'after a postal code': 'nach einer Postleitzahl', 'after wohnt in / geboren in ...': 'nach wohnt in / geboren in …',
  'before angestellt / wohnhaft ...': 'vor angestellt / wohnhaft …', 'official list of German towns': 'amtliche Liste deutscher Gemeinden',
  'same word found elsewhere in the file': 'dasselbe Wort an anderer Stelle der Datei gefunden', 'name list (from the language model)': 'Namensliste (aus dem Sprachmodell)', 'pattern': 'Muster', 'your search word': 'Ihr Suchwort', 'drawn by hand': 'von Hand gezeichnet'};
let lang = (() => { try { return localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en'); } catch { return 'de'; } })();
// Settings live on this device (localStorage), every value checked. Never document content: only the
// tick defaults, label/box style, black-and-white threshold and the "never propose" everyday words.
const SET_DEFAULT = {ticks: null, label_style: 'words', box_style: 'black', bw_threshold: 150, never: []};
function cleanSettings(raw) {
  const o = {...SET_DEFAULT, never: []};
  if (!raw || typeof raw !== 'object') return o;
  if (raw.ticks && typeof raw.ticks === 'object') o.ticks = Object.fromEntries(Object.entries(raw.ticks).filter(([k, v]) => /^[a-z]{2,12}$/.test(k) && typeof v === 'boolean'));
  if (['words', 'short', 'xx'].includes(raw.label_style)) o.label_style = raw.label_style;
  if (['black', 'white'].includes(raw.box_style)) o.box_style = raw.box_style;
  if (Number.isInteger(raw.bw_threshold) && raw.bw_threshold >= 80 && raw.bw_threshold <= 230) o.bw_threshold = raw.bw_threshold;
  if (Array.isArray(raw.never)) o.never = [...new Set(raw.never.filter(w => typeof w === 'string').map(w => w.trim().slice(0, 60)).filter(Boolean))].slice(0, 500);
  return o;
}
let SET = (() => { try { return cleanSettings(JSON.parse(localStorage.getItem('settings') || 'null')); } catch { return cleanSettings(null); } })();
function storeSettings() { try { localStorage.setItem('settings', JSON.stringify(SET)); } catch {} }
const t = k => (T[lang] && T[lang][k]) || T.en[k] || k;
const why = w => lang === 'de' ? (WHY_DE[w] || w) : w;
function applyLang() {
  document.documentElement.lang = lang; $('#lang').value = lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(e => { e.placeholder = t(e.dataset.tp); });
  $('#bDraw').textContent = t(drawMode ? 'drawing' : 'draw');
  renderKinds(); renderList(); renderTimes(); if (doc) updInfo();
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
let undoStack = [], drawMode = false;
const tags = new Map(), tagEdited = new Set();     // label per value ("kowalski" -> "[Person A]"); exists only in this page
// undo: remember the marks before every change (up to 60 steps)
function remember() { undoStack.push({hits: hits.map(h => ({...h})), tags: new Map(tags), edited: new Set(tagEdited)}); if (undoStack.length > 60) undoStack.shift(); updUndo(); }
function undo() {
  const st = undoStack.pop(); if (!st) return;
  hits = st.hits; tags.clear(); st.tags.forEach((v, k) => tags.set(k, v)); tagEdited.clear(); st.edited.forEach(k => tagEdited.add(k));
  renderList(); renderOv(); updUndo();
}
function updUndo() { $('#bUndo').disabled = !undoStack.length; }
const times = {};

// ---------------------------------------------------------------- open a PDF
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('#err').hidden = true; status(t('loading')); hits = []; undoStack = []; tags.clear(); tagEdited.clear(); updUndo(); renderList(); for (const k in times) delete times[k];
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
  $('#empty').hidden = true; $('#pages').hidden = false; $('#vbar').hidden = false;
  for (const id of ['bSave', 'bSave2', 'bFind', 'bDetect', 'bDraw']) $('#' + id).disabled = false;
  cur = 0; zoom = 1; buildPages(); $('#stage').scrollTop = 0; renderTimes();
  runDetect(true);                                    // proposals right away (pages made on a computer)
  if (pages.some(p => p.kind === 'scan')) runOcr();
};
function setWords(i, words) { Object.assign(pages[i], {words}, buildText(words)); }

// ---------------------------------------------------------------- OCR for scanned pages
async function runOcr() {
  if (ocrBusy) return; ocrBusy = true;
  const todo = pages.map((p, i) => i).filter(i => pages[i].ocr === 'pending');
  $('#prog').hidden = false; $('#prog').max = todo.length; $('#prog').value = 0; idleBar();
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
    if (i === cur) updInfo();
  }
  $('#prog').hidden = true; ocrBusy = false;
  runDetect(true);                                    // now the scanned pages too
}

// ---------------------------------------------------------------- page view: all pages in one scrolling column
// Only pages near the screen are drawn (phones have little memory); the others are empty frames.
let zoom = 1, views = [], obs = null, drawQueue = Promise.resolve();
const near = new Set();
function fitScale() {
  const avail = Math.max(200, $('#stage').clientWidth - 24), maxW = Math.max(...pages.map(p => p.w));
  return Math.min(2.5, Math.max(0.3, avail / maxW));
}
function buildPages() {
  const box = $('#pages'); box.innerHTML = ''; near.clear();
  if (obs) obs.disconnect();
  obs = new IntersectionObserver(es => {
    for (const e of es) { const i = +e.target.dataset.i; if (e.isIntersecting) near.add(i); else near.delete(i); }
    drawNear();
  }, {root: $('#stage'), rootMargin: '800px 0px'});
  views = pages.map((p, i) => {
    const el = document.createElement('div'); el.className = 'pg'; el.dataset.i = i;
    el.innerHTML = `<canvas></canvas><div class="ov" data-i="${i}"></div><span class="pno">${i + 1}</span>`;
    box.appendChild(el); obs.observe(el);
    return {el, c: el.querySelector('canvas'), ov: el.querySelector('.ov'), k: 0};
  });
  layout();
}
function layout() {
  scale = fitScale() * zoom;
  pages.forEach((p, i) => { const v = views[i]; v.el.style.width = p.w * scale + 'px'; v.el.style.height = p.h * scale + 'px'; });
  $('#zl').textContent = Math.round(zoom * 100) + ' %';
  renderOv(); drawNear(); updInfo();
}
function wantK(p) { return Math.min(scale * Math.min(window.devicePixelRatio || 1, 3), Math.sqrt(8e6 / (p.w * p.h))); }
function drawNear() {
  // free pages far away (keep memory low), then draw the near ones one after another
  views.forEach((v, i) => { if (!near.has(i) && v.k) { freeCanvas(v.c); v.k = 0; } });
  for (const i of [...near].sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur))) {
    drawQueue = drawQueue.then(() => drawOne(i)).catch(() => {});
  }
}
async function drawOne(i) {
  const v = views[i], p = pages[i]; if (!v || !near.has(i)) return;
  const k = wantK(p); if (v.k && Math.abs(v.k - k) / k < 0.15) return;      // already sharp enough
  const page = await doc.getPage(i + 1), vp = page.getViewport({scale: k});
  const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  try { await page.render({canvas: c, canvasContext: c.getContext('2d'), viewport: vp}).promise; }
  catch (err) { if (err && err.name !== 'RenderingCancelledException') showError(err.message || err); return; }
  if (!near.has(i)) { freeCanvas(c); return; }
  v.c.replaceWith(c); freeCanvas(v.c); v.c = c; v.k = k;
}
// which page is in the middle of the screen
$('#stage').addEventListener('scroll', () => {
  if (!views.length) return;
  const st = $('#stage'), mid = st.scrollTop + st.clientHeight / 3;
  let i = views.findIndex(v => v.el.offsetTop + v.el.offsetHeight > mid); if (i < 0) i = views.length - 1;
  if (i !== cur) { cur = i; updInfo(); }
  hidePop();
}, {passive: true});
function updInfo() {
  if (!pages.length) return; const p = pages[cur];
  let info = `${t('page')} ${cur + 1}/${pages.length}`;
  if (p.kind === 'scan') info += p.ocr === 'done' ? ` · ${t('scan')}` : p.ocr === 'failed' ? ` · ${t('scan')}: ${t('failed')}` : ` · ${t('scan')} …`;
  $('#plabel').textContent = info;
  const warn = $('#pagewarn');
  warn.hidden = !(p.kind === 'scan' && (p.blank || (p.ocr === 'done' && !p.words.length) || p.ocr === 'failed'));
  warn.textContent = `${t('page')} ${cur + 1}: ` + (p.blank ? t('blankscan') : t('noread'));
}
async function showPage(i) {          // scroll to a page
  if (!doc) return;
  cur = Math.max(0, Math.min(pages.length - 1, i)); updInfo();
  $('#stage').scrollTop = views[cur].el.offsetTop - 8;
}
function renderOv(flash) {
  const pv = $('#preview').checked, z = scale;
  views.forEach(v => { v.ov.innerHTML = ''; v.ov.classList.toggle('drawing', drawMode); });
  for (const h of hits) {
    const v = views[h.page]; if (!v || (pv && !h.on)) continue;
    const tag = pv ? boxTag(h) : '';
    for (const r of h.rects) {
      const d = document.createElement('div');
      d.className = 'box' + (h.kind === 'manual' ? ' man' : '') + (pv ? ' pv' + (SET.box_style === 'white' ? ' white' : '') : (h.on ? '' : ' off')) + (flash === h.id ? ' flash' : '');
      d.style.cssText = `left:${r[0] * z}px;top:${r[1] * z}px;width:${(r[2] - r[0]) * z}px;height:${(r[3] - r[1]) * z}px`;
      const pt = tag ? fitPt(tag, r[2] - r[0], r[3] - r[1]) : 0;
      if (pt) { d.textContent = tag; d.style.fontSize = (pt * z) + 'px'; d.style.lineHeight = ((r[3] - r[1]) * z) + 'px'; }
      if (!pv && !drawMode) d.onclick = e => { e.stopPropagation(); showPop(h, e.clientX, e.clientY); };
      v.ov.appendChild(d);
    }
  }
}
// small menu when a box on the page is tapped (instead of switching it off straight away)
function showPop(h, x, y) {
  const auto = h.kind === 'names' || h.kind === 'places', P = $('#pop');
  P.innerHTML = `<div class="pt">${esc(h.kind === 'manual' ? t('drawnone') : h.text.replace(/\s+/g, ' '))}</div>`
    + (h.kind === 'manual' ? `<button data-a="del">${esc(t('pmdel'))}</button>` : `<button data-a="tog">${esc(t(h.on ? 'pmoff' : 'pmon'))}</button>`)
    + (auto ? `<button data-a="never">${esc(t('pmnever'))}</button>` : '')
    + `<button data-a="list">${esc(t('pmlist'))}</button>`;
  P.hidden = false;
  const w = P.offsetWidth, hh = P.offsetHeight;
  P.style.left = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + 'px';
  P.style.top = (y + hh + 16 < innerHeight ? y + 14 : Math.max(6, y - hh - 14)) + 'px';
  P.onclick = e => {
    const a = e.target.dataset.a; if (!a) return; hidePop();
    if (a === 'tog') { remember(); hits.filter(x => x.kind === h.kind && D.norm(x.text) === D.norm(h.text) && x.page === h.page && x.key === h.key).forEach(x => x.on = !x.on); renderList(); renderOv(); }
    if (a === 'del') { remember(); hits = hits.filter(x => x !== h); renderList(); renderOv(); }
    if (a === 'never') neverPropose(h.text, hits.filter(x => x.kind === h.kind && D.norm(x.text) === D.norm(h.text)));
    if (a === 'list') { setTab('panel'); const it = document.querySelector(`.it[data-id="${h.id}"]`); if (it) { openKind(h.kind); it.scrollIntoView({block: 'center'}); it.classList.add('flash'); setTimeout(() => it.classList.remove('flash'), 1500); } }
  };
}
function hidePop() { $('#pop').hidden = true; }
document.addEventListener('pointerdown', e => { if (!$('#pop').hidden && !$('#pop').contains(e.target) && !e.target.classList.contains('box')) hidePop(); });
function neverPropose(text, arr) {
  const word = text.replace(/\s+/g, ' ').trim();
  if (!confirm(`${t('neverq')} „${word}“`)) return;
  remember(); SET.never = [...new Set([...SET.never, word])].slice(0, 500); storeSettings();
  hits = hits.filter(h => !arr.includes(h)); renderList(); renderOv();
}
// drawing a box by hand (signatures, stamps, photos): drag on a page while "Draw" is on
{
  const box = $('#pages'); let start = null, tmp = null, ov = null, pg = 0;
  const pos = e => { const b = ov.getBoundingClientRect(); return [(e.clientX - b.left) / scale, (e.clientY - b.top) / scale]; };
  box.addEventListener('pointerdown', e => {
    if (!drawMode || !doc) return; ov = e.target.closest('.ov'); if (!ov) return;
    e.preventDefault(); ov.setPointerCapture(e.pointerId); pg = +ov.dataset.i;
    start = pos(e); tmp = document.createElement('div'); tmp.className = 'box man tmp'; ov.appendChild(tmp);
  });
  box.addEventListener('pointermove', e => {
    if (!start) return; const [x, y] = pos(e), z = scale;
    tmp.style.cssText = `left:${Math.min(x, start[0]) * z}px;top:${Math.min(y, start[1]) * z}px;width:${Math.abs(x - start[0]) * z}px;height:${Math.abs(y - start[1]) * z}px`;
  });
  const end = e => {
    if (!start) return; const [x, y] = pos(e), p = pages[pg];
    const r = [Math.max(0, Math.min(x, start[0])), Math.max(0, Math.min(y, start[1])), Math.min(p.w, Math.max(x, start[0])), Math.min(p.h, Math.max(y, start[1]))];
    start = null; tmp = null;
    if (r[2] - r[0] >= 3 && r[3] - r[1] >= 3) {          // ignore taps
      remember();
      hits.push({id: nid++, key: 'm' + nid, page: pg, rects: [r], text: '', kind: 'manual', why: 'drawn by hand', on: true, ctx: ''});
      renderList();
    }
    renderOv();
  };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', () => { start = null; renderOv(); });
}
function setDraw(on) {
  drawMode = on; $('#bDraw').classList.toggle('primary', on); $('#bDraw').textContent = t(on ? 'drawing' : 'draw');
  if (on) { $('#preview').checked = false; status(t('drawhint')); } else status('');
  renderOv();
}
$('#bDraw').onclick = () => setDraw(!drawMode);
$('#bUndo').onclick = undo;
window.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } });
$('#prev').onclick = () => showPage(cur - 1); $('#next').onclick = () => showPage(cur + 1);
$('#preview').onchange = () => renderOv();
let rz = null; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (doc) setZoom(zoom); }, 150); });

// ---------------------------------------------------------------- zoom: buttons, pinch with two fingers, ctrl + mouse wheel
function setZoom(z, fx, fy) {             // fx/fy: point on the screen that should stay in place
  const st = $('#stage'), old = scale, r = st.getBoundingClientRect();
  fx = fx == null ? st.clientWidth / 2 : fx - r.left; fy = fy == null ? st.clientHeight / 2 : fy - r.top;
  const cx = st.scrollLeft + fx, cy = st.scrollTop + fy;
  zoom = Math.max(0.5, Math.min(5, z)); layout();
  const f = scale / old; st.scrollLeft = cx * f - fx; st.scrollTop = cy * f - fy;
}
$('#zin').onclick = () => setZoom(zoom * 1.25); $('#zout').onclick = () => setZoom(zoom / 1.25); $('#zfit').onclick = () => setZoom(1);
{
  const st = $('#stage'); let d0 = 0, z0 = 1, mid = null;
  const dist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  st.addEventListener('touchstart', e => {
    if (e.touches.length === 2 && doc) { d0 = dist(e.touches); z0 = zoom; mid = [(e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2]; }
  }, {passive: true});
  st.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !d0) return; e.preventDefault();
    const s = Math.max(0.5, Math.min(5, z0 * dist(e.touches) / d0)) / z0, P = $('#pages'), b = P.getBoundingClientRect();
    P.style.transformOrigin = `${mid[0] - b.left}px ${mid[1] - b.top}px`; P.style.transform = `scale(${s})`;   // smooth while the fingers move
    st.dataset.s = s;
  }, {passive: false});
  const done = e => {
    if (!d0 || (e.touches && e.touches.length >= 2)) return;
    const s = +(st.dataset.s || 1); $('#pages').style.transform = ''; delete st.dataset.s; d0 = 0;
    if (Math.abs(s - 1) > 0.02) setZoom(z0 * s, mid[0], mid[1]);
  };
  st.addEventListener('touchend', done); st.addEventListener('touchcancel', done);
  st.addEventListener('wheel', e => { if (!e.ctrlKey || !doc) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 200), e.clientX, e.clientY); }, {passive: false});
  // Safari on Mac/iPad with a trackpad sends gesture events instead
  st.addEventListener('gesturestart', e => e.preventDefault());
}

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
  if (list.length) remember();
  hits.push(...list); renderList(); renderOv();
  status(list.length ? `„${term}“: ${list.length} ${t('hits')}` : t('none'));
  if (list.length) showPage(list[0].page);
}

// ---------------------------------------------------------------- automatic detection (same rules as the Mac, without the language model)
$('#bDetect').onclick = () => runDetect(false);
function runDetect(auto) {
  if (!D || !doc) return;
  if (!auto && pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const kinds = [...document.querySelectorAll('#kinds input:checked')].map(i => i.dataset.k), t0 = performance.now(), list = [];
  const never = new Set(SET.never.map(w => D.norm(w))); let left = 0;
  D.detect(pages.map(p => p.text), kinds).forEach((found, i) => found.forEach(f => {
    if ((f.kind === 'names' || f.kind === 'places') && never.has(D.norm(pages[i].text.slice(f.s, f.e)))) { left++; return; }   // only automatic finds
    addHit(list, i, f.s, f.e, f.kind, f.why, f.common);
  }));
  if (list.length) remember();
  hits.push(...list); times.detect = performance.now() - t0;
  renderList(); renderOv(); renderTimes();
  const msg = auto ? `${hits.filter(h => h.kind !== 'manual' && h.kind !== 'search').length} ${t('autodone')}` : `${list.length} ${t('hits')}`;
  status(ocrBusy ? '' : msg + (left ? ` (${left} ${t('neverleft')})` : ''));
}
function kindList() { return [{key: 'names', on: true}, {key: 'places', on: true}, ...D.detectors]; }
function renderKinds() {
  if (!D) return;
  if (ticks) for (const i of document.querySelectorAll('#kinds input')) ticks[i.dataset.k] = i.checked;
  else ticks = Object.fromEntries(kindList().map(k => [k.key, SET.ticks && k.key in SET.ticks ? SET.ticks[k.key] : k.on]));
  $('#kinds').innerHTML = kindList().map(k => `<label class="chk"><input type="checkbox" data-k="${k.key}" ${ticks[k.key] ? 'checked' : ''}> ${esc(t(k.key))}</label>`).join('');
}

const TAGS_FIXED = {dates: '[Datum]', phones: '[Telefon]', emails: '[E-Mail]', iban: '[IBAN]', plz: '[PLZ]', cases: '[Az.]', insurance: '[Vers.-Nr.]',
  refs: '[Nr.]', ids: '[Ausweis-Nr.]', plates: '[Kennzeichen]', ages: '[Alter]', years: '[Jahr]'};
const TAGS_SHORT = {dates: '[D]', phones: '[Tel]', emails: '[Mail]', iban: '[IBAN]', plz: '[PLZ]', cases: '[Az]', insurance: '[VNr]', refs: '[Nr]',
  ids: '[ID]', plates: '[Kfz]', ages: '[Alter]', years: '[J]'};
const tagsOn = () => $('#tags').checked;
const tagKey = h => (h.kind === 'names' || h.kind === 'places' || h.kind === 'search') ? 'v|' + D.norm(h.text) : h.kind + '|' + D.norm(h.text);
function nextTag(prefix, letters) {
  if (SET.label_style === 'xx') return 'XX';
  const used = new Set(tags.values()), short = SET.label_style === 'short';
  for (let i = 0; ; i++) {
    const x = short ? `[${prefix[0]}${i + 1}]` : `[${prefix} ${letters ? (i >= 26 ? String.fromCharCode(65 + Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26) : i + 1}]`;
    if (!used.has(x)) return x;
  }
}
function tagFor(h) {
  if (h.kind === 'manual') return '';
  const key = tagKey(h);
  if (!tags.has(key)) {
    const st = SET.label_style, fixed = TAGS_FIXED[h.kind] ? (st === 'xx' ? 'XX' : (st === 'short' ? TAGS_SHORT : TAGS_FIXED)[h.kind]) : null;
    tags.set(key, fixed || (h.kind === 'places' ? nextTag('Ort', false) : nextTag('Person', true)));
  }
  return tags.get(key);
}
const boxTag = h => tagsOn() && h.on ? tagFor(h) : '';
const measure = document.createElement('canvas').getContext('2d');
function fitPt(tag, w, h) {           // label font size (pt) that fits a box of w x h pt, 0 if smaller than 4.5 pt (as on the Mac)
  measure.font = '100px Helvetica, Arial, sans-serif';
  const size = Math.min(h * 0.8, (w - 2) / (measure.measureText(tag).width / 100));
  return size >= 4.5 ? size : 0;
}
function relabel() {                   // label style changed: give new labels, keep the ones typed by the user
  for (const k of [...tags.keys()]) if (!tagEdited.has(k)) tags.delete(k);
}
$('#tags').onchange = () => { renderList(); renderOv(); };

const folded = new Set();             // kinds folded away in the list (this session only)
function openKind(k) { if (folded.delete(k)) renderList(); }
function kindOrder() { return ['names', 'places', 'search', 'manual', ...(D ? D.detectors.map(d => d.key) : [])]; }
function kindName(k) { return k === 'manual' ? t('kmanual') : k === 'search' ? t('ksearch') : t(k); }
function renderList() {
  const L = $('#list'); if (!hits.length) { L.className = 'hint'; L.textContent = t('nomarks'); return; }
  L.innerHTML = ''; L.className = '';
  const byKind = new Map();
  for (const h of hits) { if (!byKind.has(h.kind)) byKind.set(h.kind, []); byKind.get(h.kind).push(h); }
  const order = kindOrder(); [...byKind.keys()].forEach(k => { if (!order.includes(k)) order.push(k); });
  for (const kind of order) {
    const all = byKind.get(kind); if (!all) continue;
    const on = all.filter(h => h.on).length, sec = document.createElement('div'); sec.className = 'sec';
    sec.innerHTML = `<div class="sh2"><button class="fold">${folded.has(kind) ? '▸' : '▾'}</button><b></b><span class="hint">${on}/${all.length}</span>`
      + `<label class="chk small"><input type="checkbox" ${on === all.length ? 'checked' : ''}> ${esc(t('tickall'))}</label></div>`;
    sec.querySelector('b').textContent = kindName(kind);
    sec.querySelector('.fold').onclick = () => { folded.has(kind) ? folded.delete(kind) : folded.add(kind); renderList(); };
    sec.querySelector('b').onclick = sec.querySelector('.fold').onclick;
    sec.querySelector('.sh2 input').onchange = e => { remember(); all.forEach(h => h.on = e.target.checked); renderList(); renderOv(); };
    L.appendChild(sec);
    if (folded.has(kind)) continue;
    const groups = new Map();
    for (const h of all) { const k = kind === 'manual' ? 'manual' : D.norm(h.text); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(h); }
    for (const [gk, arr] of groups) sec.appendChild(groupEl(gk, arr));
  }
}
function groupEl(gk, arr) {
  const on = arr.filter(h => h.on).length, g = document.createElement('div'), man = gk === 'manual'; g.className = 'grp';
  const auto = arr[0].kind === 'names' || arr[0].kind === 'places', tg = tagsOn() && !man ? tagFor(arr[0]) : '';
  g.innerHTML = `<div class="gh"><input type="checkbox" ${on === arr.length ? 'checked' : ''}><span class="t"></span>`
    + (tg ? `<button class="tag" title="${esc(t('tagedit'))}">${esc(tg)}</button>` : '')
    + `<span class="hint">${on}/${arr.length}</span>`
    + (auto ? `<button class="nev" title="${esc(t('nevertip'))}">${t('never')}</button>` : '') + `</div>`;
  g.querySelector('.t').textContent = man ? t('drawn') : arr[0].text.replace(/\s+/g, ' ');
  g.querySelector('input').onchange = e => { remember(); arr.forEach(h => h.on = e.target.checked); renderList(); renderOv(); };
  if (tg) g.querySelector('.tag').onclick = () => {
    const v = prompt(t('tagedit'), tg); if (v == null) return;
    remember(); const k = tagKey(arr[0]); tags.set(k, v.replace(/\s+/g, ' ').trim().slice(0, 40)); tagEdited.add(k); renderList(); renderOv();
  };
  if (auto) g.querySelector('.nev').onclick = () => neverPropose(arr[0].text, arr);
  for (const h of arr) {
    const it = document.createElement('div'); it.className = 'it' + (h.on ? '' : ' off'); it.dataset.id = h.id;
    it.innerHTML = `<input type="checkbox" ${h.on ? 'checked' : ''}><span class="p">${lang === 'de' ? 'S.' : 'p.'}${h.page + 1}</span><span class="c">`
      + (man ? esc(t('drawnone')) : esc(h.ctx).replace('[[', '<b>').replace(']]', '</b>'))
      + `<i class="why">${esc(why(h.why))}</i>${h.common ? `<i class="bad"> (${esc(t('common'))})</i>` : ''}</span>`
      + (man ? `<button class="del" title="${esc(t('del'))}">✕</button>` : '');
    it.querySelector('input').onclick = e => e.stopPropagation();
    it.querySelector('input').onchange = e => { remember(); h.on = e.target.checked; renderList(); renderOv(); };
    if (man) it.querySelector('.del').onclick = e => { e.stopPropagation(); remember(); hits = hits.filter(x => x !== h); renderList(); renderOv(); };
    it.onclick = async () => {
      setTab('viewer'); await showPage(h.page); renderOv(h.id);
      const b = views[h.page].ov.querySelector('.box.flash'); if (b) b.scrollIntoView({block: 'center', inline: 'center', behavior: 'smooth'});
    };
    g.appendChild(it);
  }
  return g;
}

// ---------------------------------------------------------------- saving: pages become pictures
$('#bSave2').onclick = () => $('#bSave').click();
$('#bSave').onclick = () => {
  if (pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const marked = hits.filter(h => h.on); if (!marked.length) { status(t('nothing')); return; }
  $('#card').innerHTML = `<h2>${esc(t('savetitle'))}</h2>
    <p><b>${marked.length}</b> ${esc(t('willsave'))}${tagsOn() ? ', ' + esc(t('withtags')) : ''}.</p>
    <h3 class="sh">${esc(t('look'))}</h3>
    <label class="chk"><input type="radio" name="look" value="gray" checked> ${esc(t('lgray'))}</label>
    <label class="chk"><input type="radio" name="look" value="bw"> <span>${esc(t('lbw'))}<br><span class="hint">${esc(t('lbwhint'))}</span></span></label>
    <label class="chk"><input type="radio" name="look" value="color"> ${esc(t('lcolor'))}</label>
    <div class="btns"><button class="btn" id="mx">${esc(t('cancel'))}</button><button class="btn primary" id="mgo">${esc(t('go2'))}</button></div>`;
  $('#modal').hidden = false;
  $('#mx').onclick = () => { $('#modal').hidden = true; };
  $('#mgo').onclick = () => { const look = document.querySelector('input[name=look]:checked').value; $('#modal').hidden = true; saveAs(marked, look); };
};
// 1 bit per pixel, lossless (like a fax), as on the Mac: grey values above the threshold become white
function embedBw(out, c, th) {
  const {width: w, height: h} = c, px = c.getContext('2d').getImageData(0, 0, w, h).data, row = Math.ceil(w / 8), bits = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114 > th) bits[y * row + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return out.context.register(out.context.flateStream(bits, {Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceGray', BitsPerComponent: 1}));
}
function toGrey(c) {
  const ctx = c.getContext('2d'), im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const v = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; d[i] = d[i + 1] = d[i + 2] = v; }
  ctx.putImageData(im, 0, 0);
}
async function saveAs(marked, look) {
  try {
    const {PDFDocument} = PDFLib, out = await PDFDocument.create({updateMetadata: false}), t0 = performance.now();
    $('#prog').hidden = false; $('#prog').max = pages.length;
    for (let i = 0; i < pages.length; i++) {
      status(`${t('saving')} ${i + 1} ${t('of')} ${pages.length}`); $('#prog').value = i;
      const {canvas: c, k} = await renderPage(doc, i, (look === 'bw' ? 300 : 200) / 72), ctx = c.getContext('2d');
      if (look === 'gray') toGrey(c);
      const white = SET.box_style === 'white';
      for (const h of marked) if (h.page === i) {
        const tag = boxTag(h);
        for (const r of h.rects) {
          const b = [r[0] * k - 3, r[1] * k - 3, (r[2] - r[0]) * k + 6, (r[3] - r[1]) * k + 6];
          ctx.fillStyle = white ? '#fff' : '#000'; ctx.fillRect(...b);
          if (white) { ctx.lineWidth = Math.max(2, Math.round(k * 0.8)); ctx.strokeStyle = '#000'; ctx.strokeRect(...b); }
          const pt = tag ? fitPt(tag, r[2] - r[0], r[3] - r[1]) : 0;
          if (pt) {
            ctx.fillStyle = white ? '#000' : '#fff'; ctx.font = `${pt * k}px Helvetica, Arial, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tag, b[0] + b[2] / 2, b[1] + b[3] / 2);
          }
        }
      }
      const pg = out.addPage([pages[i].w, pages[i].h]);
      if (look === 'bw') {
        const ref = embedBw(out, c, SET.bw_threshold), name = pg.node.newXObject('Im', ref);
        freeCanvas(c);
        pg.pushOperators(PDFLib.pushGraphicsState(), PDFLib.concatTransformationMatrix(pages[i].w, 0, 0, pages[i].h, 0, 0), PDFLib.drawObject(name), PDFLib.popGraphicsState());
      } else {
        const jpg = new Uint8Array(await (await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8))).arrayBuffer());
        freeCanvas(c);                            // free the memory of the picture
        const img = await out.embedJpg(jpg);
        pg.drawImage(img, {x: 0, y: 0, width: pages[i].w, height: pages[i].h});
      }
    }
    const result = await out.save({useObjectStreams: true});
    times.save = performance.now() - t0;
    // check after saving: read the SAVED file again with OCR (marked pages) and look for the marked words
    const t1 = performance.now(), check = await openPdf(result.slice());
    const words = [...new Set(marked.filter(h => h.kind !== 'manual').map(h => h.text.trim()).filter(x => x.length >= 3))], mpages = [...new Set(marked.filter(h => h.kind !== 'manual').map(h => h.page))];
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
    showResult(result, leftover, unread, marked.some(h => h.kind === 'manual'), tagsOn() && marked.some(h => boxTag(h)));
  } catch (err) { $('#prog').hidden = true; status(''); showError(err.message || err); }
}
function showResult(result, leftover, unread, drawn, tagged) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `redacted_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.pdf`;
  const url = URL.createObjectURL(new Blob([result], {type: 'application/pdf'}));
  // the device's own share menu (Files, AirDrop, Mail ...): the user chooses; nothing is sent by the app itself
  const file = new File([result], name, {type: 'application/pdf'});
  const canShare = !!(navigator.canShare && navigator.canShare({files: [file]}));
  $('#card').innerHTML = `<h2>${esc(t('created'))}</h2>
    <p class="${leftover ? 'bad' : 'ok'}">${leftover ? '⚠ ' + esc(t('problems')) : '✓ ' + esc(t('passed'))}</p>
    ${leftover ? `<p class="bad">${leftover} ${esc(t('leftover'))}</p>` : ''}
    ${unread.length ? `<p class="bad">⚠ ${esc(t('unread'))}: ${unread.join(', ')}</p>` : ''}
    ${drawn ? `<p class="hint">${esc(t('drawnnot'))}</p>` : ''}
    ${tagged ? `<p class="hint">${esc(t('tagkey'))}</p>` : ''}
    <div class="warn"><b>${esc(t('review'))}</b></div>
    <p class="hint">${esc(t('size'))}: ${(result.length / 1e6).toFixed(2)} MB</p>
    <div class="btns"><button class="btn" id="mx">${esc(t('close'))}</button><a class="btn${canShare ? '' : ' primary'}" id="dl" href="${url}" download="${name}">${esc(t('download'))}</a>${canShare ? `<button class="btn primary" id="sh">${esc(t('share'))}</button>` : ''}</div>
    ${canShare ? `<p class="hint">${esc(t('sharehint'))}</p>` : ''}`;
  $('#modal').hidden = false;
  if (canShare) $('#sh').onclick = () => navigator.share({files: [file]}).catch(() => {});
  $('#mx').onclick = () => { $('#modal').hidden = true; URL.revokeObjectURL(url); };
}

// ---------------------------------------------------------------- settings window
$('#bSet').onclick = openSettings;
function openSettings() {
  const cur0 = ticks || {}, kl = D ? kindList() : [];
  const def = Object.fromEntries(kl.map(k => [k.key, SET.ticks && k.key in SET.ticks ? SET.ticks[k.key] : k.on]));
  let never = [...SET.never];
  const radio = (name, val, label) => `<label class="chk"><input type="radio" name="${name}" value="${val}" ${SET[name] === val ? 'checked' : ''}> ${esc(label)}</label>`;
  $('#card').innerHTML = `<h2>${esc(t('stitle'))}</h2>
    <h3 class="sh">${esc(t('sdefaults'))}</h3><div class="cols">${kl.map(k => `<label class="chk"><input type="checkbox" data-d="${k.key}" ${def[k.key] ? 'checked' : ''}> ${esc(t(k.key))}</label>`).join('')}</div>
    <h3 class="sh">${esc(t('slabel'))}</h3>${radio('label_style', 'words', t('lwords'))}${radio('label_style', 'short', t('lshort'))}${radio('label_style', 'xx', t('lxx'))}
    <h3 class="sh">${esc(t('sbox'))}</h3>${radio('box_style', 'black', t('bblack'))}${radio('box_style', 'white', t('bwhite'))}
    <h3 class="sh">${esc(t('sbw'))}: <b id="thv">${SET.bw_threshold}</b></h3>
    <input type="range" id="th" min="80" max="230" step="5" value="${SET.bw_threshold}"><canvas id="thp" hidden></canvas>
    <h3 class="sh">${esc(t('snever'))}</h3><p class="hint">${esc(t('sneverhint'))}</p><div id="nev"></div>
    <p class="hint">${esc(t('sstored'))}</p>
    <div class="btns"><button class="btn" id="sreset">${esc(t('sreset'))}</button><button class="btn" id="mx">${esc(t('cancel'))}</button><button class="btn primary" id="sok">${esc(t('ssave'))}</button></div>`;
  const drawNever = () => {
    $('#nev').innerHTML = never.length ? never.map((w, i) => `<span class="chip">${esc(w)} <button data-i="${i}" title="${esc(t('del'))}">✕</button></span>`).join('') : `<span class="hint">${esc(t('sneverempty'))}</span>`;
    $('#nev').querySelectorAll('button').forEach(b => b.onclick = () => { never.splice(+b.dataset.i, 1); drawNever(); });
  };
  drawNever();
  // preview of the page on screen in black and white
  const thPreview = () => {
    $('#thv').textContent = $('#th').value; const src = views[cur] && views[cur].c; if (!doc || !src || !src.width) return;
    const c = $('#thp'), w = Math.min(src.width, 480), h = Math.round(src.height * w / src.width); c.hidden = false; c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.drawImage(src, 0, 0, w, h); const im = ctx.getImageData(0, 0, w, h), d = im.data, th = +$('#th').value;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114 > th ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }
    ctx.putImageData(im, 0, 0);
  };
  $('#th').oninput = thPreview; thPreview();
  $('#modal').hidden = false;
  $('#mx').onclick = () => { $('#modal').hidden = true; };
  $('#sreset').onclick = () => { SET = cleanSettings(null); storeSettings(); relabel(); $('#modal').hidden = true; renderList(); renderOv(); };
  $('#sok').onclick = () => {
    const oldStyle = SET.label_style;
    SET = cleanSettings({
      ticks: Object.fromEntries([...document.querySelectorAll('[data-d]')].map(i => [i.dataset.d, i.checked])),
      label_style: document.querySelector('input[name=label_style]:checked').value,
      box_style: document.querySelector('input[name=box_style]:checked').value,
      bw_threshold: +$('#th').value, never});
    storeSettings(); if (oldStyle !== SET.label_style) relabel();
    $('#modal').hidden = true; renderList(); renderOv();
  };
}

// ---------------------------------------------------------------- small helpers
function status(s) { $('#status').textContent = s; idleBar(); }
function idleBar() { $('#topbar').classList.toggle('idle', !$('#status').textContent && $('#prog').hidden); }
function renderTimes() {
  const f = ms => ms == null ? '–' : (ms / 1000).toFixed(1) + ' s', rows = [[t('tOpen'), f(times.open)], [t('tText'), f(times.text)]];
  if (times.ocrPages) rows.push([t('tOcr'), f(times.ocr)], [t('tPerPage'), f(times.ocr / times.ocrPages)]);
  rows.push([t('tDetect'), f(times.detect)], [t('tSave'), f(times.save)], [t('tCheck'), f(times.check)]);
  $('#times').innerHTML = rows.map(([a, b]) => `<div><span>${esc(a)}</span><b>${b}</b></div>`).join('');
}
function setTab(name) { hidePop(); document.body.classList.toggle('showpanel', name === 'panel'); document.querySelectorAll('#tabs button[data-tab]').forEach(b => b.classList.toggle('act', b.dataset.tab === name)); }
document.querySelectorAll('#tabs button[data-tab]').forEach(b => b.onclick = () => { setTab(b.dataset.tab); if (b.dataset.tab === 'viewer' && doc) layout(); });
$('#lang').onchange = e => { lang = e.target.value; try { localStorage.setItem('lang', lang); } catch {} applyLang(); };

try { D = makeDetector(await (await fetch('data/rules.json')).json()); } catch (err) { showError(err.message || err); }
applyLang(); renderTimes(); updUndo(); idleBar();
// Keep the program files on the device for offline use (not on the Mac test server, where files change often;
// add ?sw to test it there). Documents never pass through this.
if ('serviceWorker' in navigator && (location.hostname !== '127.0.0.1' || location.search.includes('sw'))) {
  // Look for a newer version every time the app is opened or comes back to the screen. When it has
  // been downloaded, restart straight away if no file is open, otherwise offer it in the status bar.
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) { had = true; showVersion(); return; }
    if (!doc) { location.reload(); return; }
    $('#status').innerHTML = `<button class="btn" id="bNew">${esc(t('newver'))}</button>`; idleBar();
    $('#bNew').onclick = () => location.reload();
  });
}
// version number on the start screen, so the user can see which version the phone is running
function showVersion() {
  if (!window.caches) return;
  caches.keys().then(k => { const v = k.find(x => x.startsWith('redactor-')); if (v) $('#ver').textContent = `${t('version')} ${v.slice(9, 17)}`; }).catch(() => {});
}
showVersion();
