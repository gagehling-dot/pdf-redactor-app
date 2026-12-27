// PDF Redactor, phone/tablet test version. Everything runs in this browser tab:
// pdf.js reads and draws pages, Tesseract reads scans, pdf-lib builds the result.
// The document stays in memory; nothing is stored or sent (see the CSP in index.html).
import {openPdf, closePdf, pageSizes, readTyped, tighten, mergeTyped, readCanvas, buildText, renderPage, freeCanvas, blankShare, ocrWorker} from './core.js';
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
    tSave: 'save', tCheck: 'check after saving', saving: 'Saving page', checking: 'Checking the result: reading all pages again', stopcheck: 'Stop checking', incomplete: 'Automatic check NOT COMPLETE', unchecked: 'Pages of the result that were not checked',
    created: 'Redacted PDF created', passed: 'Automatic check passed', problems: 'Automatic check FOUND PROBLEMS',
    same: 'Same person as', sameone: 'Same person as one of these?', sameyes: 'Same person', sameno: 'Someone else', samesplit: 'separate again',
    showw: 'Show which words', hidew: 'Hide the words', show: 'Show', black: 'Black out', blackall: 'Black out all', marked: 'marked', again: 'Save again', backres: 'Back to the result',
    leftover: 'marked word(s) are still readable in the result. Do NOT use this file.',
    review: 'Please look through every page of the result yourself. The program can only check words it was able to read.',
    download: 'Download', close: 'Close', size: 'File size', nothing: 'Nothing is marked yet.', hits: 'proposal(s)', none: 'Nothing found.', already: 'already marked', nonew: 'No new proposals,', more: 'More', tdet: 'Detection', tlook: 'Appearance', tnever: 'Never propose',
    wait: 'Text recognition is still running. Wait until all pages are read.',
    words: 'words read', noread: 'no text could be read on this page',
    blankscan: 'This scanned page drew as an empty white page on this device, so nothing on it can be found. Check it in another program.',
    failed: 'could not be read', unread: 'Pages where no text could be read (nothing on them can be found automatically or checked)',
    error: 'Error', common: 'also a common word: check', names: 'Names', places: 'Places & addresses',
    dates: 'Dates', phones: 'Phone numbers', emails: 'E-mail addresses', iban: 'IBAN / bank account', plz: 'Postal codes (5 digits)',
    cases: 'Case numbers (Az., Geschäftszeichen, Ihr Zeichen)', insurance: 'Insurance numbers', refs: 'Numbers after a label (Referenz:, Kunden-Nr. …)',
    ids: 'ID / pension insurance numbers', plates: 'Number plates', ages: 'Ages', years: 'Years on their own',
    tapw: '👆 Word', tapping: '✓ Done', taphint: 'Tap a word to black it out. Tap its box again to switch it off.',
    tapdone: 'blacked out. "Finds" offers to black it out everywhere in this file.', evw: 'black out everywhere in this file',
    estsize: 'Expected file size', estwork: 'working it out …', about: 'about', orig: 'original file', esterr: 'cannot be worked out',
    totop: '↑ Back to top',
    draw: '✎ Box', drawing: '✓ Done', undo: '↶ Undo', drawn: 'Drawn areas', drawnone: 'drawn area', del: 'Remove',
    drawhint: 'Drag a box over the area to cover (signature, stamp, photo). Tap "Done" to stop.',
    tags: 'write labels into the boxes, e.g. [Person A], [Ort 1]', tagedit: 'Label for this group (empty = plain box):',
    settings: '⚙ Settings', stitle: 'Settings', sdefaults: 'Ticked when the app opens', slabel: 'Label style', lwords: '[Person A], [Ort 1]',
    lshort: '[P1], [O1]', lxx: 'XX for everything', sbox: 'Boxes', bblack: 'black', bwhite: 'white with a black frame',
    sbw: 'Black-and-white saving: grey values above this become white', snever: 'Never propose these words',
    sneverhint: 'Only everyday words that are wrongly proposed (e.g. a common noun). Never add names: a name on this list would no longer be found.',
    nshow: 'Show list', nhide: 'Hide list', slook: 'Look of the pages (standard when saving)',
    sneverempty: 'No words yet. Use ⊘ next to a found name or place.', ssave: 'Save settings', sreset: 'Reset', cancel: 'Cancel',
    sstored: 'Settings are kept on this device only (no document content).',
    never: '⊘', nevertip: 'Never propose this word', neverq: 'Never propose this word again (on this device)? Only for everyday words, never for names:',
    neverleft: 'left out by "never propose"', savetitle: 'Save redacted PDF', look: 'Look of the pages',
    lgray: 'grey (recommended)', lbw: 'black and white: smallest file, good for e-mail', lbwhint: 'Light pencil notes, stamps and photos may fade or disappear: check the result.',
    lcolor: 'keep colour (larger file)', willsave: 'mark(s) will be blacked out', withtags: 'with labels such as [Person A] (a label too long for its box is left out)',
    go2: 'Save', drawnnot: 'Drawn areas are covered but cannot be checked automatically: look at them yourself.',
    tagkey: 'The key (who is who) exists only in this app while it is open. It is not in the PDF.',
    epass: 'This PDF is protected with a password. Save a copy without a password first, then open the copy.', ebad: 'This file is damaged or is not a PDF.', eempty: 'This file is empty.',
    ekept: 'The file from before is still open.', redow: 'Redo',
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
    tSave: 'Speichern', tCheck: 'Prüfung nach dem Speichern', saving: 'Seite wird gespeichert', checking: 'Ergebnis wird geprüft: alle Seiten werden erneut gelesen', stopcheck: 'Prüfung abbrechen', incomplete: 'Automatische Prüfung NICHT VOLLSTÄNDIG', unchecked: 'Ungeprüfte Seiten des Ergebnisses',
    created: 'Geschwärzte PDF erstellt', passed: 'Automatische Prüfung bestanden', problems: 'Automatische Prüfung hat PROBLEME GEFUNDEN',
    same: 'Dieselbe Person wie', sameone: 'Dieselbe Person wie eine von diesen?', sameyes: 'Dieselbe Person', sameno: 'Jemand anderes', samesplit: 'wieder trennen',
    showw: 'Zeigen, welche Wörter', hidew: 'Wörter ausblenden', show: 'Zeigen', black: 'Schwärzen', blackall: 'Alle schwärzen', marked: 'markiert', again: 'Erneut speichern', backres: 'Zurück zum Ergebnis',
    leftover: 'markierte Wörter sind im Ergebnis noch lesbar. Diese Datei NICHT verwenden.',
    review: 'Bitte sehen Sie jede Seite des Ergebnisses selbst durch. Das Programm kann nur Wörter prüfen, die es lesen konnte.',
    download: 'Herunterladen', close: 'Schließen', size: 'Dateigröße', nothing: 'Noch nichts markiert.', hits: 'Vorschläge', none: 'Nichts gefunden.', already: 'bereits markiert', nonew: 'Keine neuen Vorschläge,', more: 'Mehr', tdet: 'Erkennung', tlook: 'Aussehen', tnever: 'Nie vorschlagen',
    wait: 'Die Texterkennung läuft noch. Warten Sie, bis alle Seiten gelesen sind.',
    words: 'Wörter gelesen', noread: 'auf dieser Seite konnte kein Text gelesen werden',
    blankscan: 'Diese gescannte Seite erscheint auf diesem Gerät als leere weiße Seite, daher kann darauf nichts gefunden werden. Bitte in einem anderen Programm prüfen.',
    failed: 'konnte nicht gelesen werden', unread: 'Seiten ohne lesbaren Text (darauf kann nichts automatisch gefunden oder geprüft werden)',
    error: 'Fehler', common: 'auch ein gewöhnliches Wort: prüfen', names: 'Namen', places: 'Orte & Adressen',
    dates: 'Datumsangaben', phones: 'Telefonnummern', emails: 'E-Mail-Adressen', iban: 'IBAN / Bankverbindung', plz: 'Postleitzahlen (5 Ziffern)',
    cases: 'Aktenzeichen, Geschäftszeichen, Ihr Zeichen', insurance: 'Versichertennummern', refs: 'Nummern nach einer Bezeichnung (Referenz:, Kunden-Nr. …)',
    ids: 'Ausweis- / Rentenversicherungsnummern', plates: 'Kfz-Kennzeichen', ages: 'Altersangaben', years: 'Jahreszahlen allein',
    tapw: '👆 Wort', tapping: '✓ Fertig', taphint: 'Ein Wort antippen, um es zu schwärzen. Das Kästchen erneut antippen schaltet es aus.',
    tapdone: 'geschwärzt. Unter „Funde“ lässt es sich überall in dieser Datei schwärzen.', evw: 'überall in dieser Datei schwärzen',
    estsize: 'Voraussichtliche Dateigröße', estwork: 'wird ermittelt …', about: 'etwa', orig: 'Originaldatei', esterr: 'lässt sich nicht ermitteln',
    totop: '↑ Nach oben',
    draw: '✎ Kasten', drawing: '✓ Fertig', undo: '↶ Rückgängig', drawn: 'Gezeichnete Bereiche', drawnone: 'gezeichneter Bereich', del: 'Entfernen',
    drawhint: 'Ziehen Sie einen Kasten über den Bereich, der verdeckt werden soll (Unterschrift, Stempel, Foto). Zum Beenden „Fertig“ antippen.',
    tags: 'Platzhalter in die Kästen schreiben, z. B. [Person A], [Ort 1]', tagedit: 'Platzhalter für diese Gruppe (leer = einfacher Kasten):',
    settings: '⚙ Einstellungen', stitle: 'Einstellungen', sdefaults: 'Beim Öffnen angehakt', slabel: 'Art der Platzhalter', lwords: '[Person A], [Ort 1]',
    lshort: '[P1], [O1]', lxx: 'XX für alles', sbox: 'Kästen', bblack: 'schwarz', bwhite: 'weiß mit schwarzem Rahmen',
    sbw: 'Speichern in Schwarzweiß: Grauwerte darüber werden weiß', snever: 'Diese Wörter nie vorschlagen',
    sneverhint: 'Nur Alltagswörter, die fälschlich vorgeschlagen werden (z. B. ein gewöhnliches Hauptwort). Nie Namen eintragen: ein Name auf dieser Liste würde nicht mehr gefunden.',
    nshow: 'Liste anzeigen', nhide: 'Liste ausblenden', slook: 'Aussehen der Seiten (Standard beim Speichern)',
    sneverempty: 'Noch keine Wörter. Benutzen Sie ⊘ neben einem gefundenen Namen oder Ort.', ssave: 'Einstellungen speichern', sreset: 'Zurücksetzen', cancel: 'Abbrechen',
    sstored: 'Einstellungen bleiben nur auf diesem Gerät (kein Dokumentinhalt).',
    never: '⊘', nevertip: 'Dieses Wort nie vorschlagen', neverq: 'Dieses Wort nie mehr vorschlagen (auf diesem Gerät)? Nur für Alltagswörter, nie für Namen:',
    neverleft: 'durch „nie vorschlagen“ ausgelassen', savetitle: 'Geschwärzte PDF speichern', look: 'Aussehen der Seiten',
    lgray: 'grau (empfohlen)', lbw: 'schwarzweiß: kleinste Datei, gut für E-Mail', lbwhint: 'Helle Bleistiftnotizen, Stempel und Fotos können verblassen oder verschwinden: Ergebnis prüfen.',
    lcolor: 'Farbe behalten (größere Datei)', willsave: 'Markierung(en) werden geschwärzt', withtags: 'mit Platzhaltern wie [Person A] (ein Platzhalter, der nicht in seinen Kasten passt, wird weggelassen)',
    go2: 'Speichern', drawnnot: 'Gezeichnete Bereiche werden verdeckt, können aber nicht automatisch geprüft werden: bitte selbst ansehen.',
    tagkey: 'Die Zuordnung (wer wer ist) gibt es nur in dieser App, solange sie offen ist. Sie steht nicht in der PDF.',
    epass: 'Diese PDF ist mit einem Passwort geschützt. Speichern Sie zuerst eine Kopie ohne Passwort und öffnen Sie dann die Kopie.', ebad: 'Diese Datei ist beschädigt oder keine PDF.', eempty: 'Diese Datei ist leer.',
    ekept: 'Die Datei von vorher ist noch geöffnet.', redow: 'Wiederholen',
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
const WHY_DE = {'after Herr/Frau': 'nach Herr/Frau', 'after Dr./Prof.': 'nach Dr./Prof.', 'after a rank or office (RA, KHK, i. A. ...)': 'nach Amt oder Dienstgrad (RA, KHK, i. A. …)',
  'party of a case (X ./. Y)': 'Partei im Verfahren (X ./. Y)', 'in a list of names': 'in einer Namensliste', 'after a court or authority': 'nach Gericht oder Behörde', 'after a family word or role': 'nach Verwandtschaftswort oder Rolle',
  'after geb./geborene': 'nach geb./geborene', 'known first name': 'bekannter Vorname', 'name at a court signature (Richter/in, gez. ...)': 'Name bei einer Gerichtsunterschrift (Richter/in, gez. ...)', 'known first name + surname': 'bekannter Vorname + Nachname', 'name before (Tante) etc.': 'Name vor (Tante) o. ä.',
  'nickname (genannt ...)': 'Spitzname (genannt …)', 'initials': 'Initialen', 'surname, first name': 'Nachname, Vorname', 'after Name:/Vorname:': 'nach Name:/Vorname:',
  'street + house number': 'Straße + Hausnummer', 'after a postal code': 'nach einer Postleitzahl', 'after wohnt in / geboren in ...': 'nach wohnt in / geboren in …',
  'before angestellt / wohnhaft ...': 'vor angestellt / wohnhaft …', 'official list of German towns': 'amtliche Liste deutscher Gemeinden',
  'same word found elsewhere in the file': 'dasselbe Wort an anderer Stelle der Datei gefunden', 'name list (from the language model)': 'Namensliste (aus dem Sprachmodell)', 'pattern': 'Muster', 'your search word': 'Ihr Suchwort', 'drawn by hand': 'von Hand gezeichnet', 'you tapped this word': 'von Ihnen angetippt', 'still readable after saving': 'nach dem Speichern noch lesbar'};
let lang = (() => { try { return localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en'); } catch { return 'de'; } })();
// Settings live on this device (localStorage), every value checked. Never document content: only the
// tick defaults, label/box style, look of the pages, black-and-white threshold and the "never propose" everyday words.
const SET_DEFAULT = {ticks: null, label_style: 'words', box_style: 'black', look: 'gray', bw_threshold: 150, never: []};
function cleanSettings(raw) {
  const o = {...SET_DEFAULT, never: []};
  if (!raw || typeof raw !== 'object') return o;
  if (raw.ticks && typeof raw.ticks === 'object') o.ticks = Object.fromEntries(Object.entries(raw.ticks).filter(([k, v]) => /^[a-z]{2,12}$/.test(k) && typeof v === 'boolean'));
  if (['words', 'short', 'xx'].includes(raw.label_style)) o.label_style = raw.label_style;
  if (['black', 'white'].includes(raw.box_style)) o.box_style = raw.box_style;
  if (['gray', 'bw', 'color'].includes(raw.look)) o.look = raw.look;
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
  document.querySelectorAll('[data-ta]').forEach(e => e.setAttribute('aria-label', t(e.dataset.ta)));
  document.querySelectorAll('[data-tp]').forEach(e => { e.placeholder = t(e.dataset.tp); });
  $('#bDraw').textContent = t(drawMode ? 'drawing' : 'draw'); $('#bTap').textContent = t(tapMode ? 'tapping' : 'tapw');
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
let origBytes = 0;                // size of the opened file (for the size line in the save dialog)
let doc = null, pages = [], cur = 0, scale = 1, hits = [], nid = 1, ocrBusy = false, ticks = null;
let undoStack = [], redoStack = [], drawMode = false, tapMode = false;
const tags = new Map(), tagEdited = new Set();     // label per value ("kowalski" -> "[Person A]"); exists only in this page
// Same person, same label: "Yilmaz" and "Murat Yilmaz" may be one person, but relatives share surnames, so the
// program only asks. Links live in the page's memory, like the labels.
const sameAs = new Map(),notSame = new Set();       // key -> key of the fuller name; "key|key" pairs answered with "someone else"
const NAME_EXTRA = new Set(['herr','herrn','herrns','frau','dr','prof','med','phil','jur','dipl','psych','von','van','de','der','den','zu','und']);
// words in small letters (a verb caught by mistake) do not count as part of the name
function nameParts(s){const up=s.split(/\s+/).filter(w=>/^\p{Lu}/u.test(w)).join(' ');return (up||s).toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').replace(/(?<!\p{L})(\p{L})\.\s?-\s?(\p{L})\./gu,'$1-$2 ').split(/[^\p{L}-]+/u).filter(w=>w&&!NAME_EXTRA.has(w))}
function namePartFits(a,b){return a===b||a+'s'===b||b+'s'===a||(a.length===1&&b.startsWith(a))||(/^.-.$/u.test(a)&&b.startsWith(a[0])&&b.includes(a.slice(1)))}
// every part of a occurs in b, at least one of them written out
function nameWithin(a,b){return a.length>0&&a.length<=b.length&&a.every(w=>b.some(x=>namePartFits(w,x)))&&a.some(w=>w.length>2&&b.some(x=>x.length>2&&namePartFits(w,x)))}
function rootKey(k){const seen = new Set();while(sameAs.has(k)&&!seen.has(k)){seen.add(k);k=sameAs.get(k)}return k}
// undo: remember the marks before every change (up to 60 steps); redo: the steps taken back
const snapshot = () => ({hits: hits.map(h => ({...h})), tags: new Map(tags), edited: new Set(tagEdited), same: [...sameAs], other: [...notSame]});
function remember() { undoStack.push(snapshot()); if (undoStack.length > 60) undoStack.shift(); redoStack = []; updUndo(); }
function step(from, to) {
  const st = from.pop(); if (!st) return;
  to.push(snapshot());
  hits = st.hits; tags.clear(); st.tags.forEach((v, k) => tags.set(k, v)); tagEdited.clear(); st.edited.forEach(k => tagEdited.add(k));
  sameAs.clear(); st.same.forEach(([k, v]) => sameAs.set(k, v)); notSame.clear(); st.other.forEach(k => notSame.add(k));
  renderList(); renderOv(); updUndo();
}
const undo = () => step(undoStack, redoStack), redo = () => step(redoStack, undoStack);
function updUndo() { $('#bUndo').disabled = !undoStack.length; $('#bRedo').disabled = !redoStack.length; }
const times = {};

// ---------------------------------------------------------------- open a PDF
// The new file is read completely before it takes the place of the old one, in one go. Two counters keep files
// apart: `asked` = files chosen (only the last one counts), `fileN` = the file on screen. Work that waits (reading
// of scans) compares fileN after every wait and stops when another file has taken over: finds of one file must never
// land on the pages of another.
let asked = 0, fileN = 0, opening = false, saving = false;
function updButtons() {
  for (const id of ['bFind', 'bDetect', 'bDraw', 'bTap']) $('#' + id).disabled = !doc;
  for (const id of ['bSave', 'bSave2']) $('#' + id).disabled = !doc || opening || saving;
  $('#file').disabled = saving; document.querySelectorAll('label[for=file]').forEach(l => l.classList.toggle('off', saving));
}
function openError(err) {
  const m = String((err && err.message) || err), n = err && err.name;
  return n === 'PasswordException' ? t('epass') : n === 'InvalidPDFException' ? t(/empty/i.test(m) ? 'eempty' : 'ebad') : m;
}
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || saving) return;
  const me = ++asked, gone = () => me !== asked; let nd = null;
  $('#err').hidden = true; status(t('loading')); if ($('#bBackRes')) $('#bBackRes').remove();
  opening = true; updButtons();
  try {
    const t0 = performance.now();
    const raw = new Uint8Array(await f.arrayBuffer()), size = raw.length;
    if (gone()) return;
    if (!size) throw new Error(t('eempty'));
    nd = await openPdf(raw);
    const np = (await pageSizes(nd)).map(s => ({...s, words: [], text: '', map: [], kind: 'text', ocr: 'no'}));
    const t1 = performance.now();
    for (let i = 0; i < np.length; i++) {
      if (gone()) return;
      const {words, scan} = await readTyped(nd, i);
      if (!scan) {
        setWords(np[i], words); if (np.length > 5 && !gone()) status(`${t('loading')} ${i + 1} ${t('of')} ${np.length}`);
        try { await tighten(nd, i, words); } catch { console.warn('box edges: page could not be drawn, wide boxes stay'); }
      } else Object.assign(np[i], {kind: 'scan', ocr: 'pending', typed: words});
    }
    if (gone()) return;
    // from here to runDetect without any wait: the old file goes, the new one comes
    const old = doc; fileN++; doc = nd; nd = null; pages = np; origBytes = size; if (old) closePdf(old);
    hits = []; undoStack = []; redoStack = []; tags.clear(); tagEdited.clear(); sameAs.clear(); notSame.clear();
    for (const k in times) delete times[k];
    times.open = t1 - t0; times.text = performance.now() - t1;
    dropDraw(); ocrBusy = false; opening = false; $('#prog').hidden = true; status('');
  } catch (err) {
    if (gone()) return;
    status(''); showError(openError(err) + (doc ? ' ' + t('ekept') : '')); return;
  } finally {
    if (nd) closePdf(nd);
    if (!gone()) { opening = false; updButtons(); }
  }
  $('#empty').hidden = true; $('#pages').hidden = false; $('#vbar').hidden = false;
  cur = 0; zoom = 1; updUndo(); buildPages(); $('#stage').scrollTop = 0; renderTimes();
  const scans = pages.some(p => p.kind === 'scan');
  runDetect(true);                                    // proposals right away (pages made on a computer)
  if (scans) runOcr();
};
function setWords(p, words) { Object.assign(p, {words}, buildText(words)); }

// ---------------------------------------------------------------- OCR for scanned pages
async function runOcr() {
  if (ocrBusy) return; ocrBusy = true;
  const me = fileN, d = doc, P = pages, gone = () => me !== fileN;      // this file; another one may be opened meanwhile
  const todo = P.map((p, i) => i).filter(i => P[i].ocr === 'pending');
  $('#prog').hidden = false; $('#prog').max = todo.length; $('#prog').value = 0; idleBar();
  const t0 = performance.now(); let n = 0;
  status(t('ocrstart'));
  try { await ocrWorker(); } catch (err) { if (!gone()) showError(err.message || err); }
  for (const i of todo) {
    if (gone()) return;
    status(`${t('ocr')}: ${n + 1} ${t('of')} ${todo.length}`);
    let canvas = null;
    try {
      const r = await renderPage(d, i, 300 / 72); canvas = r.canvas;
      if (gone()) return;
      P[i].blank = blankShare(canvas) > 0.995;
      const read = await readCanvas(canvas, r.k);
      if (gone()) return;
      setWords(P[i], mergeTyped(read, P[i].typed || [])); P[i].ocr = 'done';
    } catch (err) { if (gone()) return; P[i].ocr = 'failed'; showError(`${t('page')} ${i + 1}: ${err.message || err}`); }
    finally { if (canvas) freeCanvas(canvas); }
    n++; $('#prog').value = n; times.ocr = performance.now() - t0; times.ocrPages = n; renderTimes();
    if (i === cur) updInfo();
  }
  if (gone()) return;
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
    drawNear(); if (tapMode) renderOv();          // tappable words only on pages near the screen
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
  let info = `${cur + 1}/${pages.length}`;
  if (p.kind === 'scan') info += p.ocr === 'done' ? ` · ${t('scan')}` : p.ocr === 'failed' ? ` · ${t('scan')}: ${t('failed')}` : ` · ${t('scan')} …`;
  $('#plabel').textContent = info; $('#plabel').title = `${t('page')} ${info}`;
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
  if (tapMode && !pv) for (const i of near) for (const w of pages[i].words) {     // words that can be tapped (under the boxes)
    const d = document.createElement('div'); d.className = 'w';
    d.style.cssText = `left:${w.b[0] * z}px;top:${w.b[1] * z}px;width:${(w.b[2] - w.b[0]) * z}px;height:${(w.b[3] - w.b[1]) * z}px`;
    d.onclick = e => { e.stopPropagation(); tapWord(i, w, e.shiftKey); };
    views[i].ov.appendChild(d);
  }
  for (const h of hits) {
    const v = views[h.page]; if (!v || (pv && !h.on)) continue;
    const tag = pv ? boxTag(h) : '';
    for (const r of h.rects) {
      const d = document.createElement('div');
      d.className = 'box' + (h.kind === 'manual' ? ' man' : '') + (pv ? ' pv' + (SET.box_style === 'white' ? ' white' : '') : (h.on ? '' : ' off')) + (flash === h.id ? ' flash' : '');
      d.style.cssText = `left:${r[0] * z}px;top:${r[1] * z}px;width:${(r[2] - r[0]) * z}px;height:${(r[3] - r[1]) * z}px`;
      const pt = tag ? fitPt(tag, r[2] - r[0], r[3] - r[1]) : 0;
      if (pt) { d.textContent = tag; d.style.fontSize = (pt * z) + 'px'; d.style.lineHeight = ((r[3] - r[1]) * z) + 'px'; }
      if (!pv && !drawMode) d.onclick = e => { e.stopPropagation(); remember(); h.on = !h.on; renderList(); renderOv(); };
      v.ov.appendChild(d);
    }
  }
}
function hidePop() { $('#pop').hidden = true; }
function neverPropose(text, arr) {
  const word = text.replace(/\s+/g, ' ').trim();
  if (!confirm(`${t('neverq')} „${word}“`)) return;
  remember(); SET.never = [...new Set([...SET.never, word])].slice(0, 500); storeSettings();
  hits = hits.filter(h => !arr.includes(h)); renderList(); renderOv();
}
let dropDraw = () => {};                  // forget a box that is being drawn
// drawing a box by hand (signatures, stamps, photos): drag on a page while "Draw" is on
{
  // one finger or the pencil draws, everything else that touches meanwhile (a palm) is ignored; the pencil wins over a finger
  const box = $('#pages'); let start = null, tmp = null, ov = null, pg = 0, pid = null, kind = '';
  const pos = e => { const b = ov.getBoundingClientRect(); return [(e.clientX - b.left) / scale, (e.clientY - b.top) / scale]; };
  dropDraw = () => { if (tmp) tmp.remove(); start = tmp = pid = null; };
  box.addEventListener('pointerdown', e => {
    if (!drawMode || !doc) return; const on = e.target.closest('.ov'); if (!on) return;
    e.preventDefault();
    if (start && !(e.pointerType === 'pen' && kind !== 'pen')) return;
    dropDraw(); ov = on; ov.setPointerCapture(e.pointerId); pg = +ov.dataset.i; pid = e.pointerId; kind = e.pointerType;
    start = pos(e); tmp = document.createElement('div'); tmp.className = 'box man tmp'; ov.appendChild(tmp);
  });
  box.addEventListener('pointermove', e => {
    if (!start || e.pointerId !== pid) return; const [x, y] = pos(e), z = scale;
    tmp.style.cssText = `left:${Math.min(x, start[0]) * z}px;top:${Math.min(y, start[1]) * z}px;width:${Math.abs(x - start[0]) * z}px;height:${Math.abs(y - start[1]) * z}px`;
  });
  const end = e => {
    if (!start || e.pointerId !== pid) return; const [x, y] = pos(e), p = pages[pg];
    const r = [Math.max(0, Math.min(x, start[0])), Math.max(0, Math.min(y, start[1])), Math.min(p.w, Math.max(x, start[0])), Math.min(p.h, Math.max(y, start[1]))];
    dropDraw();
    if (r[2] - r[0] >= 3 && r[3] - r[1] >= 3) {          // ignore taps
      remember();
      hits.push({id: nid++, key: 'm' + nid, page: pg, rects: [r], text: '', kind: 'manual', why: 'drawn by hand', on: true, ctx: ''});
      renderList();
    }
    renderOv();
  };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', e => { if (e.pointerId === pid) { dropDraw(); renderOv(); } });
}
function setDraw(on) {
  if (on && tapMode) setTap(false);
  drawMode = on; $('#bDraw').classList.toggle('primary', on); $('#bDraw').textContent = t(on ? 'drawing' : 'draw');
  if (on) { $('#preview').checked = false; status(t('drawhint')); } else status('');
  renderOv();
}
$('#bDraw').onclick = () => setDraw(!drawMode);
// tapping words (text pages and scanned pages once read): one tap = a box a little larger than the word
function setTap(on) {
  if (on && drawMode) setDraw(false);
  tapMode = on; $('#bTap').classList.toggle('primary', on); $('#bTap').textContent = t(on ? 'tapping' : 'tapw');
  if (on) { $('#preview').checked = false; status(t('taphint')); } else status('');
  renderOv();
}
$('#bTap').onclick = () => setTap(!tapMode);
// small words: a tap up to 12 px beside a word counts for the nearest one
$('#pages').addEventListener('click', e => {
  if (!tapMode || $('#preview').checked || !e.target.classList.contains('ov')) return;
  const i = +e.target.dataset.i, b = e.target.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d = 12;
  for (const w of pages[i].words) {
    const [l, o, r, u] = w.b.map(v => v * scale), far = Math.hypot(Math.max(l - x, 0, x - r), Math.max(o - y, 0, y - u));
    if (far < d) { d = far; best = w; }
  }
  if (best) tapWord(i, best, e.shiftKey);
});
const bareWord = s => String(s || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
function tapWord(i, w, all) {
  const word = bareWord(w.t);
  if (all && word) { everywhere(word); return; }                       // Shift+tap (tablet keyboard)
  const p = pages[i], pad = Math.max(1, 0.15 * (w.b[3] - w.b[1]));
  const r = [Math.max(0, w.b[0] - pad), Math.max(0, w.b[1] - pad), Math.min(p.w, w.b[2] + pad), Math.min(p.h, w.b[3] + pad)];
  const key = i + ':' + r.map(v => v.toFixed(1)).join(',');
  if (hits.some(h => h.key === key)) return;
  remember();
  hits.push({id: nid++, key, page: i, rects: [r], text: word, kind: 'search', src: 'tap', why: 'you tapped this word', on: true, ctx: word ? '[[' + word + ']]' : ''});
  renderList(); renderOv();
  if (word) status(`„${word}“ ${t('tapdone')}`);
}
// the same word on every page (spellings like Müller / Mueller), like "Find a word"; the tapped box then goes
function everywhere(word, tapped) {
  const n = find(word, true);
  if (n && tapped && hits.includes(tapped)) { hits = hits.filter(h => h !== tapped); renderList(); renderOv(); }
}
$('#bUndo').onclick = undo; $('#bRedo').onclick = redo;
$('#bTop').onclick = () => $('#panel').scrollTo({top: 0});
window.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); e.shiftKey ? redo() : undo(); } });
$('#prev').onclick = () => showPage(cur - 1); $('#next').onclick = () => showPage(cur + 1);
$('#preview').onchange = () => renderOv();
let rz = null; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (doc) setZoom(zoom); }, 150); });

// ---------------------------------------------------------------- zoom: buttons, pinch with two fingers, ctrl + mouse wheel / trackpad
// While the fingers move, the pages are only stretched (cheap, smooth); the real re-layout and sharper
// drawing happen once, when the gesture ends. The point under the fingers stays under the fingers.
const clampZ = z => Math.max(0.5, Math.min(5, z));
function pointAt(x, y) { const b = $('#pages').getBoundingClientRect(); return [(x - b.left) / scale, (y - b.top) / scale]; }
function setZoom(z, x, y, pt) {           // x/y: screen point that should stay in place; pt: page point that belongs there
  const st = $('#stage'), r = st.getBoundingClientRect();
  if (x == null) { x = r.left + st.clientWidth / 2; y = r.top + st.clientHeight / 2; }
  pt = pt || pointAt(x, y);
  zoom = clampZ(z); layout();
  const b = $('#pages').getBoundingClientRect();
  st.scrollLeft += b.left + pt[0] * scale - x; st.scrollTop += b.top + pt[1] * scale - y;
}
$('#zin').onclick = () => setZoom(zoom * 1.25); $('#zout').onclick = () => setZoom(zoom / 1.25); $('#zfit').onclick = () => setZoom(1);
let g = null;                             // gesture in progress
function gStart(x, y) { const b = $('#pages').getBoundingClientRect(); g = {b, pt: [(x - b.left) / scale, (y - b.top) / scale], z0: zoom, s: 1, x, y}; $('#pages').style.willChange = 'transform'; }
function gMove(s, x, y) {
  if (!g) return; g.s = clampZ(g.z0 * s) / g.z0; g.x = x; g.y = y;
  const tx = x - g.b.left - g.pt[0] * scale * g.s, ty = y - g.b.top - g.pt[1] * scale * g.s;
  $('#pages').style.transform = `translate(${tx}px,${ty}px) scale(${g.s})`;
}
function gEnd() {
  if (!g) return; const G = g; g = null; const P = $('#pages'); P.style.transform = ''; P.style.willChange = '';
  if (Math.abs(G.s - 1) > 0.01) setZoom(G.z0 * G.s, G.x, G.y, G.pt);
  else { const st = $('#stage'), b = P.getBoundingClientRect(); st.scrollLeft += b.left + G.pt[0] * scale - G.x; st.scrollTop += b.top + G.pt[1] * scale - G.y; }
}
{
  const st = $('#stage'); let d0 = 0, raf = 0, last = null;
  const dist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  const mid = ts => [(ts[0].clientX + ts[1].clientX) / 2, (ts[0].clientY + ts[1].clientY) / 2];
  st.addEventListener('touchstart', e => {
    if (e.touches.length === 2 && doc && !drawMode) { d0 = dist(e.touches); last = null; const m = mid(e.touches); gStart(m[0], m[1]); }
  }, {passive: true});
  st.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !d0) return; e.preventDefault();
    last = [dist(e.touches) / d0, ...mid(e.touches)];
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; gMove(...last); });   // at most once per screen refresh
  }, {passive: false});
  const done = e => {
    if (!d0 || e.touches.length >= 2) return; d0 = 0; cancelAnimationFrame(raf); raf = 0;
    if (last) gMove(...last); last = null; gEnd();                              // never lose the last finger position
  };
  st.addEventListener('touchend', done); st.addEventListener('touchcancel', done);
  // ctrl + wheel, and two-finger pinch on a Mac trackpad (arrives as ctrl + wheel): finish 150 ms after the last step
  let wt = 0, acc = 1;
  st.addEventListener('wheel', e => {
    if (!e.ctrlKey || !doc) return; e.preventDefault();
    if (!g) { gStart(e.clientX, e.clientY); acc = 1; }
    acc *= Math.exp(-e.deltaY / 150); gMove(acc, g.x, g.y);
    clearTimeout(wt); wt = setTimeout(gEnd, 150);
  }, {passive: false});
  // Safari on iPhone/iPad: stop the browser from zooming the whole screen (buttons included)
  st.addEventListener('gesturestart', e => e.preventDefault());
  st.addEventListener('gesturechange', e => e.preventDefault());
}

// ---------------------------------------------------------------- marks
function spanRects(i, s, e) {      // character span -> boxes (one per line), from the words it touches
  const p = pages[i], seen = new Set(), byLine = new Map();
  for (let k = s; k < e; k++) { const w = p.map[k]; if (w >= 0) seen.add(w); }
  for (const w of seen) { const x = p.words[w], r = byLine.get(x.line); byLine.set(x.line, r ? [Math.min(r[0], x.b[0]), Math.min(r[1], x.b[1]), Math.max(r[2], x.b[2]), Math.max(r[3], x.b[3])] : [...x.b]); }
  return [...byLine.values()];
}
function context(text, s, e) { return (s > 30 ? '…' : '') + text.slice(Math.max(0, s - 30), s) + '[[' + text.slice(s, e) + ']]' + text.slice(e, e + 30) + (e + 30 < text.length ? '…' : ''); }
function addHit(list, i, s, e, kind, w, common, have = hits) {
  const rects = spanRects(i, s, e); if (!rects.length) return;
  const key = i + ':' + rects.map(r => r.map(v => v.toFixed(1)).join(',')).join(';');
  if (have.some(h => h.key === key) || list.some(h => h.key === key)) return;
  list.push({id: nid++, key, page: i, rects, text: pages[i].text.slice(s, e), kind, why: w, common, on: true, ctx: context(pages[i].text, s, e)});
}

$('#bFind').onclick = find; $('#term').onkeydown = e => { if (e.key === 'Enter') find(); };
function find(word, stay) {
  const term = (typeof word === 'string' ? word : $('#term').value).trim(); if (!term || !doc) return 0;
  const rx = D.termRegex(term), list = []; let seen = 0;
  pages.forEach((p, i) => { for (const m of p.text.matchAll(rx)) { seen++; addHit(list, i, m.index, m.index + m[0].length, 'search', 'your search word'); } });
  if (list.length) remember();
  hits.push(...list); renderList(); renderOv();
  status(list.length ? `„${term}“: ${list.length} ${t('hits')}` : seen ? `„${term}“: ${t('already')}` : t('none'));
  if (list.length && !stay) showPage(list[0].page);
  return list.length;
}

// ---------------------------------------------------------------- automatic detection (same rules as the Mac, without the language model)
$('#bDetect').onclick = () => runDetect(false);
function runDetect(auto) {
  if (!D || !doc) return;
  if (!auto && pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const kinds = [...document.querySelectorAll('#kinds input:checked')].map(i => i.dataset.k), t0 = performance.now(), list = [], all = [];
  const never = new Set(SET.never.map(w => D.norm(w))); let left = 0;
  D.detect(pages.map(p => p.text), kinds).forEach((found, i) => found.forEach(f => {
    if ((f.kind === 'names' || f.kind === 'places') && never.has(D.norm(pages[i].text.slice(f.s, f.e)))) { left++; return; }   // only automatic finds
    addHit(auto ? all : list, i, f.s, f.e, f.kind, f.why, f.common, auto ? [] : hits);
  }));
  if (auto) {          // the start, not a step of the user: "Undo" must not take these finds away, so older steps get them too
    const missing = have => { const k = new Set(have.map(h => h.key)); return all.filter(h => !k.has(h.key)); };
    list.push(...missing(hits));
    for (const st of [...undoStack, ...redoStack]) st.hits.push(...missing(st.hits).map(h => ({...h})));
  } else if (list.length) remember();
  hits.push(...list); times.detect = performance.now() - t0;
  renderList(); renderOv(); renderTimes();
  const msg = auto ? `${hits.filter(h => h.kind !== 'manual' && h.kind !== 'search').length} ${t('autodone')}` : list.length ? `${list.length} ${t('hits')}` : hits.length ? `${t('nonew')} ${hits.length} ${t('already')}.` : t('none');
  if (!ocrBusy) $('#dkinds').open = false;               // the pattern list folds away, the finds move up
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
  const key = labelKey(tagKey(h));
  if (!tags.has(key)) {
    const st = SET.label_style, fixed = TAGS_FIXED[h.kind] ? (st === 'xx' ? 'XX' : (st === 'short' ? TAGS_SHORT : TAGS_FIXED)[h.kind]) : null;
    tags.set(key, fixed || (h.kind === 'places' ? nextTag('Ort', false) : nextTag('Person', true)));
  }
  return tags.get(key);
}
// linked names use the label of the fuller name, or the one the user typed for any of them
function labelKey(k) { k = rootKey(k); if (!tagEdited.has(k)) for (const m of sameAs.keys()) if (tagEdited.has(m) && tags.has(m) && rootKey(m) === k) return m; return k; }
const isPerson = h => (h.kind === 'names' || h.kind === 'search') && !!h.text;
function personNames() {
  const m = new Map();
  for (const h of hits) if (isPerson(h)) { const k = tagKey(h); if (!m.has(k)) m.set(k, {label: h.text.replace(/\s+/g, ' '), parts: nameParts(h.text), n: m.size, h}); }
  return m;
}
function samePersonAs(k, all) {
  const me = all.get(k), out = new Map(); if (!me || SET.label_style === 'xx') return [];
  for (const [k2, o] of all) {
    const r = rootKey(k2); if (r === rootKey(k) || out.has(r) || notSame.has(k + '|' + r) || !nameWithin(me.parts, o.parts)) continue;
    if (nameWithin(o.parts, me.parts) && o.n > me.n) continue;             // same words, e.g. "Yilmaz, Murat": ask only once
    const root = all.get(r) || o; if (tagFor(root.h) !== tagFor(me.h)) out.set(r, {key: r, label: root.label, tag: tagFor(root.h), parts: root.parts});
  }
  const c = [...out.values()];                       // "M. Yilmaz" is left out beside "Murat Yilmaz"
  return c.filter(x => !c.some(y => y !== x && nameWithin(x.parts, y.parts) && !nameWithin(y.parts, x.parts)));
}
function samePersonRow(k, all) {
  const d = document.createElement('div'); d.className = 'same';
  const btn = (text, fn) => { const b = document.createElement('button'); b.className = 'btn small'; b.textContent = text; b.onclick = () => { remember(); fn(); renderList(); renderOv(); }; d.appendChild(b); };
  const say = (text, bold) => { const x = document.createElement(bold ? 'b' : 'span'); x.textContent = text; d.appendChild(x); };
  if (sameAs.has(k)) { const r = all.get(rootKey(k)); say(t('same')); say(r ? r.label : rootKey(k).replace('v|', ''), true); btn(t('samesplit'), () => sameAs.delete(k)); return d; }
  const c = samePersonAs(k, all); if (!c.length) return null;
  if (c.length === 1) { say(t('same')); say(`${c[0].label} ${c[0].tag}?`, true); btn(t('sameyes'), () => sameAs.set(k, c[0].key)); }
  else { say(t('sameone')); c.forEach(x => btn(`${x.label} ${x.tag}`, () => sameAs.set(k, x.key))); }
  btn(t('sameno'), () => c.forEach(x => notSame.add(k + '|' + x.key)));
  return d;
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
  const people = tagsOn() ? personNames() : null;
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
    for (const [gk, arr] of groups) sec.appendChild(groupEl(gk, arr, people));
  }
}
function groupEl(gk, arr, people) {
  const on = arr.filter(h => h.on).length, g = document.createElement('div'), man = gk === 'manual'; g.className = 'grp';
  const auto = arr[0].kind === 'names' || arr[0].kind === 'places', tg = tagsOn() && !man ? tagFor(arr[0]) : '';
  g.innerHTML = `<div class="gh"><label class="hit"><input type="checkbox" ${on === arr.length ? 'checked' : ''}></label><span class="t"></span>`
    + (tg ? `<button class="tag" title="${esc(t('tagedit'))}">${esc(tg)}</button>` : '')
    + `<span class="hint">${on}/${arr.length}</span>`
    + (auto ? `<button class="nev" title="${esc(t('nevertip'))}">${t('never')}</button>` : '') + `</div>`;
  g.querySelector('.t').textContent = man ? t('drawn') : arr[0].text.replace(/\s+/g, ' ');
  g.querySelector('input').onchange = e => { remember(); arr.forEach(h => h.on = e.target.checked); renderList(); renderOv(); };
  if (tg) g.querySelector('.tag').onclick = () => {
    const v = prompt(t('tagedit'), tg); if (v == null) return;
    remember(); const k = labelKey(tagKey(arr[0])); tags.set(k, v.replace(/\s+/g, ' ').trim().slice(0, 40)); tagEdited.add(k); renderList(); renderOv();
  };
  if (people && isPerson(arr[0])) { const row = samePersonRow(tagKey(arr[0]), people); if (row) g.appendChild(row); }
  if (auto) g.querySelector('.nev').onclick = () => neverPropose(arr[0].text, arr);
  for (const h of arr) {
    const it = document.createElement('div'); it.className = 'it' + (h.on ? '' : ' off'); it.dataset.id = h.id;
    it.innerHTML = `<label class="hit"><input type="checkbox" ${h.on ? 'checked' : ''}></label><span class="p">${lang === 'de' ? 'S.' : 'p.'}${h.page + 1}</span><span class="c">`
      + (man ? esc(t('drawnone')) : esc(h.ctx).replace('[[', '<b>').replace(']]', '</b>'))
      + `<i class="why">${esc(why(h.why))}</i>${h.common ? `<i class="bad"> (${esc(t('common'))})</i>` : ''}</span>`
      + (man ? `<button class="del" title="${esc(t('del'))}">✕</button>` : '')
      + (h.src === 'tap' && h.text ? `<button class="evw btn small">${esc(t('evw'))}</button>` : '');
    it.querySelector('.hit').onclick = e => e.stopPropagation();      // a tick is not a jump to the page
    it.querySelector('input').onchange = e => { remember(); h.on = e.target.checked; renderList(); renderOv(); };
    if (h.src === 'tap' && h.text) it.querySelector('.evw').onclick = e => { e.stopPropagation(); everywhere(h.text, h); };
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
  if ($('#bBackRes')) $('#bBackRes').remove();
  if (pages.some(p => p.ocr === 'pending')) { status(t('wait')); return; }
  const marked = hits.filter(h => h.on); if (!marked.length) { status(t('nothing')); return; }
  $('#card').innerHTML = `<h2>${esc(t('savetitle'))}</h2>
    <p><b>${marked.length}</b> ${esc(t('willsave'))}${tagsOn() ? ', ' + esc(t('withtags')) : ''}.</p>
    <h3 class="sh">${esc(t('look'))}</h3>
    <label class="chk"><input type="radio" name="look" value="gray"> ${esc(t('lgray'))}</label>
    <label class="chk"><input type="radio" name="look" value="bw"> <span>${esc(t('lbw'))}<br><span class="hint">${esc(t('lbwhint'))}</span></span></label>
    <label class="chk"><input type="radio" name="look" value="color"> ${esc(t('lcolor'))}</label>
    <p class="hint">${esc(t('estsize'))}: <b id="est">${esc(t('estwork'))}</b></p>
    <div class="btns"><button class="btn" id="mx">${esc(t('cancel'))}</button><button class="btn primary" id="mgo">${esc(t('go2'))}</button></div>`;
  document.querySelector(`#card input[name=look][value=${SET.look}]`).checked = true;      // the standard from Settings
  $('#modal').hidden = false;
  $('#mx').onclick = () => { estN++; $('#modal').hidden = true; };
  document.querySelectorAll('#card input[name=look]').forEach(r => r.onchange = () => estimate(marked)); estimate(marked);
  $('#mgo').onclick = () => { estN++; const look = document.querySelector('input[name=look]:checked').value; $('#modal').hidden = true; saveAs(marked, look); };
};
// expected size: up to 3 pages spread over the file are made exactly as when saving, the rest is extrapolated
const fmtSize = b => b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : (b / 1e6).toLocaleString(lang, {maximumFractionDigits: b < 1e7 ? 1 : 0}) + ' MB';
let estN = 0;
async function estimate(marked) {
  const n = ++estN, el = () => n === estN && $('#est'), look = document.querySelector('#card input[name=look]:checked').value;
  if (el()) el().textContent = t('estwork');
  try {
    let bytes = 0;
    for (const kind of ['text', 'scan']) {     // a scan can be many times larger than a typed page: sample both
      const all = pages.map((p, i) => i).filter(i => pages[i].kind === kind); if (!all.length) continue;
      const picks = all.length <= 3 ? all : [1, 3, 5].map(q => all[Math.floor(all.length * q / 6)]);
      const out = await PDFLib.PDFDocument.create({updateMetadata: false});
      for (const i of picks) { if (n !== estN) return; await resultPage(out, i, marked, look); }
      bytes += (await out.save({useObjectStreams: true})).length * all.length / picks.length;
    }
    if (el()) el().textContent = `${t('about')} ${fmtSize(bytes)} (${t('orig')}: ${fmtSize(origBytes)})`;
  } catch (err) { if (el()) el().textContent = t('esterr'); }
}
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
async function resultPage(out, i, marked, look) {      // one page of the result: a picture with the boxes painted in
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
async function saveAs(marked, look) {
  if (saving || opening) return;
  saving = true; updButtons();                        // no other file and no second saving until this one is done
  try {
    const {PDFDocument} = PDFLib, out = await PDFDocument.create({updateMetadata: false}), t0 = performance.now();
    $('#prog').hidden = false; $('#prog').max = pages.length;
    for (let i = 0; i < pages.length; i++) {
      status(`${t('saving')} ${i + 1} ${t('of')} ${pages.length}`); $('#prog').value = i;
      await resultPage(out, i, marked, look);
    }
    const result = await out.save({useObjectStreams: true});
    times.save = performance.now() - t0;
    // check after saving: read the SAVED file again with OCR (ALL pages: a marked word may have been missed on a page without marks) and look for the marked words
    const t1 = performance.now(), check = await openPdf(result.slice());
    const words = [...new Set(marked.filter(h => h.kind !== 'manual').map(h => h.text.trim()).filter(x => x.length >= 3))];
    let leftover = 0, stop = false; const still = [], unchecked = [], order = pages.map((p, i) => i), has = new Set(marked.map(h => h.page));
    order.sort((a, b) => has.has(b) - has.has(a) || a - b);          // pages with marks first, in case the user stops
    const sb = document.createElement('button'); sb.id = 'bStopCheck'; sb.className = 'btn small'; sb.textContent = t('stopcheck');
    sb.onclick = () => { stop = true; sb.disabled = true; }; $('#topbar').appendChild(sb);
    try {
      for (const [n, i] of order.entries()) {
        if (stop) { unchecked.push(i + 1); continue; }
        status(`${t('checking')} (${n + 1} ${t('of')} ${order.length})`); $('#prog').value = n; $('#prog').max = order.length;
        try {
          const {canvas: c, k} = await renderPage(check, i, 300 / 72), read = await readCanvas(c, k), {text, map} = buildText(read), spans = []; freeCanvas(c);
          for (const w of words) for (const s of D.leftIn(w, text)) { leftover++; spans.push(s); }
          still.push(...stillReadable(i, read, text, map, spans));
        } catch (err) { console.warn('check: a page could not be read'); unchecked.push(i + 1); }     // never "passed" for a page nobody read
      }
    } finally { sb.remove(); }
    closePdf(check);
    times.check = performance.now() - t1; $('#prog').hidden = true; renderTimes(); status(t('ready'));
    const unread = pages.map((p, i) => (p.kind === 'scan' && (p.ocr === 'failed' || p.blank || !p.words.length)) ? i + 1 : 0).filter(Boolean);
    showResult(result, leftover, still, unread, unchecked.sort((a, b) => a - b), marked.some(h => h.kind === 'manual'), tagsOn() && marked.some(h => boxTag(h)));
  } catch (err) { $('#prog').hidden = true; status(''); showError(err.message || err); }
  finally { saving = false; updButtons(); }
}
// where marked words can still be read, for the list the user can open (on screen only)
function stillReadable(page, read, text, map, spans) {
  const out = []; let end = -1;
  for (const [s, e] of spans.sort((a, b) => a[0] - b[0] || b[1] - a[1])) {
    if (e <= end) continue; end = e;                          // "Yilmaz" inside "Murat Yilmaz": listed once
    const lines = new Map();
    new Set(map.slice(s, e).filter(j => j >= 0)).forEach(j => { const w = read[j]; { const r = lines.get(w.line); lines.set(w.line, r ? [Math.min(r[0], w.b[0]), Math.min(r[1], w.b[1]), Math.max(r[2], w.b[2]), Math.max(r[3], w.b[3])] : [...w.b]); } });
    const p = pages[page];
    out.push({page, text: text.slice(s, e), rects: [...lines.values()].map(r => { const pad = Math.max(1, 0.15 * Math.min(r[3] - r[1], r[2] - r[0])); return [Math.max(0, r[0] - pad), Math.max(0, r[1] - pad), Math.min(p.w, r[2] + pad), Math.min(p.h, r[3] + pad)]; })});
  }
  return out;
}
function stillUI(list) {                 // listed only when the user asks
  const box = $('#stillbox'), btn = $('#mstill'), done = new Set();
  const button = (text, fn, cls = '') => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.textContent = text; b.onclick = fn; return b; };
  const mark = items => {
    const l = items.filter(x => !done.has(x)); if (!l.length) return; remember();
    for (const x of l) { done.add(x); const key = x.page + ':' + x.rects.map(r => r.map(v => v.toFixed(1)).join(',')).join(';');
      if (!hits.some(h => h.key === key)) hits.push({id: nid++, key, page: x.page, rects: x.rects, text: x.text, kind: 'search', src: 'check', why: 'still readable after saving', on: true, ctx: '[[' + x.text + ']]'}); }
    renderList(); renderOv(); draw();
  };
  const draw = () => {
    box.innerHTML = '<div class="still"></div><div class="btns"></div>';
    for (const x of list.slice(0, 200)) {
      const r = document.createElement('div'); r.className = 'r'; r.innerHTML = `<span class="p">${lang === 'de' ? 'S.' : 'p.'}${x.page + 1}</span><b></b>`; r.querySelector('b').textContent = x.text;
      r.appendChild(button(t('show'), () => showStill(x)));
      if (done.has(x)) { const o = document.createElement('span'); o.className = 'ok'; o.textContent = t('marked'); r.appendChild(o); } else r.appendChild(button(t('black'), () => mark([x])));
      box.firstChild.appendChild(r);
    }
    if (list.some(x => !done.has(x))) box.lastChild.appendChild(button(t('blackall'), () => mark(list)));
    if (done.size) box.lastChild.appendChild(button(t('again'), () => { $('#mx').click(); $('#bSave').click(); }, 'primary'));
  };
  btn.onclick = () => { if (box.firstChild) { box.innerHTML = ''; btn.textContent = t('showw'); } else { draw(); btn.textContent = t('hidew'); } };
}
async function showStill(x) {
  $('#modal').hidden = true; if ($('#bBackRes')) $('#bBackRes').remove();
  const b = document.createElement('button'); b.id = 'bBackRes'; b.className = 'btn primary'; b.textContent = t('backres'); document.body.appendChild(b);
  b.onclick = () => { b.remove(); renderOv(); $('#modal').hidden = false; };
  setTab('viewer'); await showPage(x.page); renderOv();
  const r = x.rects[0], ov = views[x.page].ov, d = document.createElement('div'), p = pages[x.page]; if (!r) return;
  d.className = 'box flash'; d.style.cssText = `left:${100 * r[0] / p.w}%;top:${100 * r[1] / p.h}%;width:${100 * (r[2] - r[0]) / p.w}%;height:${100 * (r[3] - r[1]) / p.h}%;pointer-events:none`;
  ov.appendChild(d); d.scrollIntoView({block: 'center', inline: 'center'});
}
function showResult(result, leftover, still, unread, unchecked, drawn, tagged) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `redacted_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.pdf`;
  const url = URL.createObjectURL(new Blob([result], {type: 'application/pdf'}));
  // the device's own share menu (Files, AirDrop, Mail ...): the user chooses; nothing is sent by the app itself
  const file = new File([result], name, {type: 'application/pdf'});
  const canShare = !!(navigator.canShare && navigator.canShare({files: [file]}));
  $('#card').innerHTML = `<h2>${esc(t('created'))}</h2>
    <p class="${leftover || unchecked.length ? 'bad' : 'ok'}">${leftover ? '⚠ ' + esc(t('problems')) : unchecked.length ? '⚠ ' + esc(t('incomplete')) : '✓ ' + esc(t('passed'))}</p>
    ${unchecked.length ? `<p class="bad">${esc(t('unchecked'))}: ${unchecked.join(', ')}</p>` : ''}
    ${leftover ? `<p class="bad">${leftover} ${esc(t('leftover'))}</p>` : ''}
    ${still.length ? `<button class="btn small" id="mstill">${esc(t('showw'))}</button><div id="stillbox"></div>` : ''}
    ${unread.length ? `<p class="bad">⚠ ${esc(t('unread'))}: ${unread.join(', ')}</p>` : ''}
    ${drawn ? `<p class="hint">${esc(t('drawnnot'))}</p>` : ''}
    ${tagged ? `<p class="hint">${esc(t('tagkey'))}</p>` : ''}
    <div class="warn"><b>${esc(t('review'))}</b></div>
    <p class="hint">${esc(t('size'))}: <b>${fmtSize(result.length)}</b> (${esc(t('orig'))}: ${fmtSize(origBytes)})</p>
    <div class="btns"><button class="btn" id="mx">${esc(t('close'))}</button><a class="btn${canShare ? '' : ' primary'}" id="dl" href="${url}" download="${name}">${esc(t('download'))}</a>${canShare ? `<button class="btn primary" id="sh">${esc(t('share'))}</button>` : ''}</div>
    ${canShare ? `<p class="hint">${esc(t('sharehint'))}</p>` : ''}`;
  $('#modal').hidden = false; if (still.length) stillUI(still);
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
    <div class="stabs">${['tdet', 'tlook', 'tnever'].map((k, i) => `<button data-s="${k}" class="${i ? '' : 'act'}">${esc(t(k))}</button>`).join('')}</div>
    <div class="spart"><div class="stab act" data-s="tdet">
    <h3 class="sh">${esc(t('sdefaults'))}</h3><div class="cols">${kl.map(k => `<label class="chk"><input type="checkbox" data-d="${k.key}" ${def[k.key] ? 'checked' : ''}> ${esc(t(k.key))}</label>`).join('')}</div>
    </div><div class="stab" data-s="tlook">
    <h3 class="sh">${esc(t('slabel'))}</h3>${radio('label_style', 'words', t('lwords'))}${radio('label_style', 'short', t('lshort'))}${radio('label_style', 'xx', t('lxx'))}
    <h3 class="sh">${esc(t('slook'))}</h3>${radio('look', 'gray', t('lgray'))}${radio('look', 'bw', t('lbw'))}${radio('look', 'color', t('lcolor'))}
    <p class="hint">${esc(t('lbw').split(':')[0])}: ${esc(t('lbwhint'))}</p>
    <h3 class="sh">${esc(t('sbox'))}</h3>${radio('box_style', 'black', t('bblack'))}${radio('box_style', 'white', t('bwhite'))}
    <h3 class="sh">${esc(t('sbw'))}: <b id="thv">${SET.bw_threshold}</b></h3>
    <input type="range" id="th" min="80" max="230" step="5" value="${SET.bw_threshold}"><canvas id="thp" hidden></canvas>
    </div><div class="stab" data-s="tnever">
    <h3 class="sh">${esc(t('snever'))}</h3><p class="hint">${esc(t('sneverhint'))}</p><button class="btn small" id="nevtog"></button><div id="nev"></div>
    </div></div>
    <p class="hint">${esc(t('sstored'))}</p>
    <div class="btns"><button class="btn" id="sreset">${esc(t('sreset'))}</button><button class="btn" id="mx">${esc(t('cancel'))}</button><button class="btn primary" id="sok">${esc(t('ssave'))}</button></div>`;
  document.querySelectorAll('.stabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.stabs button,.stab').forEach(x => x.classList.toggle('act', x.dataset.s === b.dataset.s)); $('.spart').scrollTop = 0; });
  let open = false;                           // the word list stays folded until asked for
  const drawNever = () => {
    $('#nevtog').hidden = !never.length; $('#nevtog').textContent = open ? t('nhide') : `${t('nshow')} (${never.length})`;
    $('#nev').innerHTML = never.length ? !open ? '' : never.map((w, i) => `<span class="chip">${esc(w)} <button data-i="${i}" title="${esc(t('del'))}">✕</button></span>`).join('') : `<span class="hint">${esc(t('sneverempty'))}</span>`;
    $('#nev').querySelectorAll('button').forEach(b => b.onclick = () => { never.splice(+b.dataset.i, 1); drawNever(); });
  };
  $('#nevtog').onclick = () => { open = !open; drawNever(); };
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
      look: document.querySelector('#card input[name=look]:checked').value,
      bw_threshold: +$('#th').value, never});
    storeSettings(); if (oldStyle !== SET.label_style) relabel();
    $('#modal').hidden = true; renderList(); renderOv();
  };
}

// phone: zoom and preview sit in a small menu; a tap elsewhere closes it
$('#bMore').onclick = e => { e.stopPropagation(); $('#vmenu').classList.toggle('open'); };
document.addEventListener('click', e => { if (!e.target.closest('#vmenu')) $('#vmenu').classList.remove('open'); });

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
