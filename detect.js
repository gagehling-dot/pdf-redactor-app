// Automatic detection for the phone/tablet app: a step-by-step copy of the rule part of the Mac
// version (names.py: find_name_spans / find_place_spans / find_town_spans; pdf_redactor.py:
// detect_patterns / detect_entities without the language model). The patterns and word lists
// come from data/rules.json, generated from the Mac code by tools/build_mobile_data.py.
// Works on plain text only; the caller turns character positions into boxes.

const W = '\\p{L}\\p{N}_';
const WORDCH = new RegExp(`^[${W}-]`, 'u');
const strip = (w, chars) => { let a = 0, b = w.length; while (a < b && chars.includes(w[a])) a++; while (b > a && chars.includes(w[b - 1])) b--; return w.slice(a, b); };
const rstrip = (w, chars) => { let b = w.length; while (b > 0 && chars.includes(w[b - 1])) b--; return w.slice(0, b); };
const cap = w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w;
const isUpper = c => !!c && c !== c.toLowerCase() && c === c.toUpperCase();

export function makeDetector(R) {
  const S = k => new Set(R[k]);
  const FIRST = S('first_names'), TITLE = S('title_words'), STOP = S('stop'), REL = S('rel_words'),
    COMMON = S('common_word_names'), NOTP = S('not_places'), REGIONS = S('regions'), STARTERS = S('place_starters'),
    INIT_BL = S('initial_blacklist'), STREET_LEAD = S('street_lead'), PARTICLES = S('particles'),
    ALL_FIRST = new Set([...R.first_names, ...R.extra_first_names]), NAME_WORDS = S('name_words');
  const UP = 'A-ZÀ-ÖØ-Þ\\u0100-\\u017F', LOW = 'a-zß-öø-ÿ\\u0100-\\u017F';
  const NAME_ANY = new RegExp(`(?<![${W}-])(?:[${UP}][${LOW}]+(?:[-'][${UP}][${LOW}]+)*|[${UP}]{2,}(?:-[${UP}]{2,})*)(?![${W}-])`, 'gu');
  const G = k => new RegExp(R.rx[k].src, R.rx[k].flags + 'gud');
  const T = k => new RegExp(R.rx[k].src, R.rx[k].flags + 'u');
  const X = Object.fromEntries(Object.keys(R.rx).map(k => [k, G(k)]));
  const MORE_PLACE = new RegExp(R.rx.MORE_PLACE.src, R.rx.MORE_PLACE.flags + 'yud');     // like Python's match(text, pos)
  const ABSTRACT_END = T('ABSTRACT_END'), NOUN_PARTS = T('NOUN_PARTS'), DRUG_END = T('DRUG_END');
  const DET = R.detectors.map(d => ({...d, rules: d.rx.map(r => new RegExp(r.src, r.flags + 'gud'))}));
  const towns = new Map();
  for (const n of R.towns) { const f = n.split(/[\s-]/)[0]; if (!towns.has(f)) towns.set(f, []); towns.get(f).push(n); }
  for (const v of towns.values()) v.sort((a, b) => b.length - a.length);
  const translit = s => [...s].map(c => R.translit[c] ?? c).join('');
  const norm = s => translit(s.normalize('NFC').toLowerCase()).replace(/[-‐‑–'\s]+/g, '');
  const isFirst = w => w.split('-').every(p => ALL_FIRST.has(cap(p)));
  // one part of a word is a known first name ("Jan", "JAN"; not "jan") (names.py _first_part)
  const firstPart = p => ALL_FIRST.has(p) || (p.length > 1 && p === p.toUpperCase() && p !== p.toLowerCase() && ALL_FIRST.has(cap(p)));
  const ROLES = S('roles'), PART_NOT = S('part_not'), PART_SOURCES = S('part_sources'), SMALL = S('small_words'), PART_LEAD = T('PART_LEAD');
  const NOT_NAMES = S('not_names'), JOBS = S('jobs'), ROLE_SURNAMES = S('role_surnames'), SURNAME_SOURCES = S('surname_sources'),
    NOT_AUTH = S('not_authority'), NOT_REGION = S('not_region'), LEFT_OUT = S('left_out');
  const SURNAME_END = T('SURNAME_END'), PLACE_END = T('PLACE_END'), TOWN_TAIL = T('TOWN_TAIL');
  // does a find begin like a name: a capital letter, or a name particle after Herr/Frau/Dr. or a role (names.py name_start_ok)
  function nameStartOk(text, src) {
    if (isUpper(text[0])) return true;
    const m = PART_SOURCES.has(src) ? PART_LEAD.exec(text) : null;
    if (!m || text.startsWith('der ')) return false;
    const w = m.groups.next;
    return !(PART_NOT.has(w) || STOP.has(w) || TITLE.has(w) || REL.has(w) || !nameWordOk(w) || (src === 'relation' && !/^(?:v[oa]n|de|di|del|della|dos|al|el|bin|ben|la|le)\s/.test(text)));
  }
  const LONE_NOT = S('lone_not'), SIGN_NOT = S('sign_not');
  const STREET_WORD_ONLY = new RegExp(X.STREET_WORD_ONLY.source, 'u');
  const STREET_TAIL = new RegExp(X.STREET_TAIL.source, 'u');
  const grp = (rx, text, cat, src, g = 'name') => [...text.matchAll(rx)].filter(m => m.indices.groups && m.indices.groups[g])
    .map(m => [m.indices.groups[g][0], m.indices.groups[g][1], cat, src]);

  function merge(spans) {          // drop spans lying completely inside a longer one (names.py merge); partly overlapping ones stay
    const kept = [];
    for (const s of [...spans].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0]))
      if (!kept.some(k => k[0] <= s[0] && s[1] <= k[1])) kept.push(s);
    return kept.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  function stripTitles(t, start, after = 'x') {
    if (ROLE_SURNAMES.has(t)) return t === 'Richter' && /^\s+(?:am|beim|des|der|auf)\s/.test(after) ? null : [start, start + t.length];
    const toks = [...t.matchAll(/\S+/g)]; let i = 0, j = toks.length;
    while (i < j && TITLE.has(rstrip(toks[i][0], '.'))) i++;
    while (j > i && (STOP.has(rstrip(toks[j - 1][0], '.,;:')) || TITLE.has(rstrip(toks[j - 1][0], '.,;:'))
                     || (j - 1 > i && NOT_NAMES.has(rstrip(toks[j - 1][0], '.,;:')))
                     || (j - 1 > i && STREET_TAIL.test(rstrip(toks[j - 1][0], '.,;:'))))) j--;   // "Herr Thanh Nguyen Kastanienweg 9 a"
    if (i >= j) return null;
    const s = toks[i].index, e = toks[j - 1].index + toks[j - 1][0].length, cut = rstrip(t.slice(s, e), '.,;:)');
    return [start + s, start + s + cut.length];
  }
  // known first name(s) + surname: "Jan Kowalski", "Anna Maria Schmidt", "Jan van der Berg" (names.py _first_last_spans)
  function firstLastSpans(text) {
    const out = [];
    for (const m of text.matchAll(X.NAME_SEQ)) {
      const s0 = m.indices.groups.seq[0], words = [...m.groups.seq.matchAll(/\S+/g)];
      let k = 0;
      while (k < words.length && words[k][0].split('-').every(firstPart)) k++;
      if (k === words.length && k >= 2) k--;                     // "Jan Simon": the last one is the surname
      if (k === 0 || k >= words.length) continue;
      let j = k;
      while (j < words.length - 1 && (PARTICLES.has(words[j][0]) || words[j][0] === 'den')) j++;
      if (STREET_TAIL.test(rstrip(words[j][0], '.,;:'))) { if (j < 2) continue; j--; }   // "Thanh Nguyen Kastanienweg 9 a"
      const last = words[j][0];
      if (PARTICLES.has(last) || STOP.has(cap(last)) || last.length < 2 || (j > k && PART_NOT.has(last))
          || (TITLE.has(cap(last)) && !ROLE_SURNAMES.has(cap(last)))) continue;
      const e = s0 + words[j].index + last.length;
      if (WORDCH.test(text.slice(e, e + 1))) continue;
      out.push([s0, e, 'Name', 'firstname']);
    }
    return out;
  }
  // phone only (the Mac has its language model instead): words the Mac model places among people's
  // names; neighbouring name words and first names on one line become one find ("Dragan Petrović")
  function nameWordSpans(text) {
    const out = [], up = p => p === p.toUpperCase() ? cap(p) : p,
      ok = w => w.split('-').every(p => NAME_WORDS.has(up(p)) || ALL_FIRST.has(up(p)));
    let run = null;
    for (const m of text.matchAll(NAME_ANY)) {
      const w = m[0], isName = w.length > 2 && ok(w), strong = isName && w.split('-').some(p => NAME_WORDS.has(up(p)));
      if (run && isName && /^[ \u00a0]$/.test(text.slice(run.e, m.index))) { run.e = m.index + w.length; run.strong ||= strong; continue; }
      if (run && run.strong) out.push([run.s, run.e, 'Name', 'namelist']);
      run = isName ? {s: m.index, e: m.index + w.length, strong} : null;
    }
    if (run && run.strong) out.push([run.s, run.e, 'Name', 'namelist']);
    return out;
  }
  // "Exmann Dieter" -> "Dieter": words around a name that are none (names.py trim_name)
  function trimName(text, sp) {
    const [s, e, c, src] = sp, toks = [...text.slice(s, e).matchAll(/[^\s,]+/g)];
    const none = w => STOP.has(w) || TITLE.has(w) || REL.has(w) || NOT_NAMES.has(w);
    let i = 0, j = toks.length;
    while (j - 1 > i) { const w = rstrip(toks[j - 1][0], '.:;'); if (none(w) && !ROLE_SURNAMES.has(w)) j--; else break; }
    while (i < j - 1 && none(rstrip(toks[i][0], '.:'))) i++;
    if (!toks.length || (i === 0 && j === toks.length)) return sp;
    return [s + toks[i].index, s + toks[j - 1].index + toks[j - 1][0].length, c, src];
  }
  // "der Vater Schlosser", "./. Land", "StA Hildesheim", "Vorsitzender Richter": not a person (names.py _word_after_ok)
  function wordAfterOk(name, why, whole) {
    if (why === 'relation') {
      const lead = /^[\p{L}\p{N}_-]+/u.exec(whole)[0];
      if (JOBS.has(name) && !ROLES.has(lead)) return false;
      if (ROLE_SURNAMES.has(name) && (lead.startsWith('Vorsitzende') || ROLE_SURNAMES.has(lead) || !/^[\p{L}\p{N}_-]+:?\s/u.test(whole))) return false;
    }
    if (why === 'rank' || why === 'party' || why === 'list') {
      if (COMMON.has(name.toLowerCase()) || (why === 'rank' && SURW.has(name) && !['Land', 'Kreis', 'Haus'].includes(name))) return true;
      if (towns.has(name) || REGIONS.has(name) || STARTERS.has(name.split(/[\s-]/)[0]) || /(?:gericht|amt|kasse|versicherung|verband|GmbH)$/i.test(name)) return false;
    }
    return true;
  }
  function listSpans(text) {
    const out = [];
    for (const m of text.matchAll(X.LIST)) for (const i of m.groups.list.matchAll(X.LIST_ITEM)) {
      const r = stripTitles(i.groups.name, m.indices.groups.list[0] + i.indices.groups.name[0]); if (!r) continue;
      const t = text.slice(r[0], r[1]);
      if (nameStartOk(t, 'list') && wordAfterOk(t, 'list', '') && !JOBS.has(t)) out.push([r[0], r[1], 'Name', 'list']);
    }
    return out;
  }
  function initialSpans(text) {
    const out = grp(X.ONE_INITIAL, text, 'Name', 'initials');
    for (const m of text.matchAll(X.INITIAL_NAME)) {
      const last = m.groups.last;
      if (INIT_BL.has(m.groups.name) || !nameWordOk(last)
          || !last.split('-').every(w => NAME_WORDS.has(w) || ALL_FIRST.has(w) || COMMON.has(w.toLowerCase()) || SURNAME_END.test(w))) continue;
      const line = text.slice(text.lastIndexOf('\n', m.index - 1) + 1, m.index);
      if ((m.index && line.trim()) || !COMMON.has(last.toLowerCase())) out.push([m.index, m.index + m[0].length, 'Name', 'initials']);
    }
    for (const m of text.matchAll(X.FIRST_INITIAL))
      if (!LONE_NOT.has(cap(m.groups.first)) && m.groups.first.split('-').every(firstPart)) out.push([m.index, m.index + m[0].length, 'Name', 'initials']);
    return out;
  }
  function nameSpans(text) {
    const spans = [];
    for (const [k, why] of [['TITLED', 'titled'], ['ACAD', 'academic'], ['REL', 'relation'], ['JUDGE_AFTER', 'signature'], ['GEZ', 'signature'],
        ['RANK', 'rank'], ['VERSUS', 'party'], ['VERSUS2', 'party'], ['CASE', 'party'], ['AGAINST', 'party']])
      for (const m of text.matchAll(X[k])) {
        if (/^(?:der|die|das|dem|den|des|einer|eines)\s/.test(m.groups.name)) continue;   // "die Ärztin der Ambulanz"
        const nameEnd = m.indices.groups.name[1], r = stripTitles(m.groups.name, m.indices.groups.name[0], text.slice(nameEnd, nameEnd + 8)); if (!r) continue;
        if (!wordAfterOk(text.slice(r[0], r[1]), why, m[0])) continue;
        if (why === 'relation' && !isUpper(text[r[0]])) {         // "Mutter von ..." says whose mother, not her name
          const role = /^[\p{L}\p{N}_]+/u.exec(m[0]);
          if (!role || !ROLES.has(role[0]) || role[0].startsWith('Mitarbeiter')) continue;
        }
        if (nameStartOk(text.slice(r[0], r[1]), why)) spans.push([r[0], r[1], 'Name', why]);
      }
    spans.push(...grp(X.BORN, text, 'Name', 'born'));
    for (const m of text.matchAll(X.JUDGE_BEFORE)) {                 // "Brenner, Richterin am Amtsgericht" (names.py)
      const w = m.groups.name, c = cap(w);
      if (STOP.has(c) || TITLE.has(c) || REL.has(c) || SIGN_NOT.has(c) || towns.has(c) || w.length < 3
          || /gerichts?$/i.test(w) || !nameWordOk(w)) continue;
      spans.push([...m.indices.groups.name, 'Name', 'signature']);
    }
    const firstlast = firstLastSpans(text);
    spans.push(...firstlast);
    for (const m of text.matchAll(X.ROLE_AFTER)) { const r = stripTitles(m.groups.name, m.indices.groups.name[0]); if (r) spans.push([r[0] + /^(?:[a-zäöü]+\s+)*/.exec(text.slice(r[0], r[1]))[0].length, r[1], 'Name', 'role']); }
    for (const m of text.matchAll(X.NICK)) {
      const g = ['a', 'b', 'c'].find(k => m.groups[k]);
      if (g && !STOP.has(m.groups[g])) spans.push([...m.indices.groups[g], 'Name', 'nickname']);
    }
    for (const m of text.matchAll(X.SURNAME_FIRST)) {
      const last = m.groups.last, c = cap(last), endFirst = m.indices.groups.first[1];
      if (isFirst(m.groups.first) && (ROLE_SURNAMES.has(c) || (!STOP.has(c) && !TITLE.has(c) && !REL.has(c) && !NOT_NAMES.has(c))) && !FIRST.has(c) && (!towns.has(c) || COMMON.has(last.toLowerCase()))
          && !/^\.\s*\d/.test(text.slice(endFirst))                                      // "Jan. 2025" = January
          && !firstlast.some(([a, b]) => m.indices.groups.name[0] < b && m.indices.groups.name[1] > a))  // "Dragan Petrović, Agnieszka Nowak"
        spans.push([...m.indices.groups.name, 'Name', 'listname']);
    }
    for (const m of text.matchAll(X.NAME_LABEL))
      if (!m.groups.name.replace(/,/g, ' ').split(/\s+/).some(w => STOP.has(w))) spans.push([...m.indices.groups.name, 'Name', 'namelabel']);
    for (const m of text.matchAll(X.INITIALS)) { const t = m[0].trim(); if (!INIT_BL.has(t)) spans.push([m.index, m.index + t.length, 'Name', 'initials']); }
    spans.push(...listSpans(text), ...initialSpans(text));
    // a known first name on its own: "Mehmet kam allein." (names.py _lone_first_spans)
    const lone = [];
    for (const m of text.matchAll(NAME_ANY)) {
      const w = m[0], c = cap(w);
      if (w.length < 3 || LONE_NOT.has(c) || !w.split('-').every(firstPart)) continue;
      if (/^\.\s*\d/.test(text.slice(m.index + w.length))) continue;          // "Jan. 2025"
      if (STOP.has(c) || TITLE.has(c) || REL.has(c)) continue;
      if (!spans.some(([a, b]) => m.index < b && m.index + w.length > a)) lone.push([m.index, m.index + w.length, 'Name', 'firstalone']);
    }
    spans.push(...lone);
    return merge(spans);
  }
  function streetSpans(text) {      // leading words like "Anschrift lautet" are not part of the street
    return grp(X.STREET, text, 'Address', 'street').map(([s, e, c, w]) => {
      for (;;) {
        const m = /^(\S+)\s+(?=\S)/.exec(text.slice(s, e));
        if (!m || !STREET_LEAD.has(m[1]) || /^(?:des|der)\s/.test(text.slice(s + m[0].length, e))) break;   // "Straße des 17. Juni"
        s += m[0].length;
      }
      const rest = text.slice(s, e), first = rest.split(/\s/)[0];
      if (/^\d/.test(first) || (STREET_WORD_ONLY.test(first) && !/^\S+\s+(?:des|der)\s/.test(rest))) return null;   // "Die Straße 3 mal"
      return [s, e, c, w];
    }).filter(Boolean);
  }
  function placePlausible(name) {   // without the language model: lists and word endings only
    const parts = name.split(/[\s-]/), first = parts[0], last = parts[parts.length - 1];
    if (towns.has(name) || towns.has(first) || STARTERS.has(first) || REGIONS.has(name)) return true;
    return !(NOTP.has(last) || ABSTRACT_END.test(last) || NOUN_PARTS.test(last) || DRUG_END.test(last));
  }
  function townSpans(text) {
    const out = [];
    for (const m of text.matchAll(X.CAP_WORD)) {
      const word = m[0], first = towns.has(word) ? word : word.replace(/(?:er|s)$/, '');
      for (const name of towns.get(first) || towns.get(word) || []) {
        if (!text.startsWith(name, m.index)) continue;
        let end = m.index + name.length; const suf = /^(?:er|s)?/.exec(text.slice(end, end + 2))[0];
        if (!name.includes(' ') && suf) end += suf.length;
        if (end - m.index > name.length && text.slice(end - 2, end) === 'er' && METHOD_AFTER.test(text.slice(end, end + 80))) break;   // "Freiburger Persönlichkeitsinventar"
        if (!WORDCH.test(text.slice(end, end + 1))) { out.push([m.index, end, 'Place', 'town']); break; }
      }
    }
    return out;
  }
  const RX_NO_NUM = /[\p{L}][\p{L}\p{N}_-]+/gu;
  function noStreet(t) {            // "Im Juni 14 Tage", "Zimmer 12" (names.py _no_street)
    const words = t.match(RX_NO_NUM) || [], w = words[words.length - 1];
    return words.length > 0 && words.length < 4 && !/(?:^|\s)(?:des|der)\s\d/.test(t) && !STREET_TAIL.test(w) && (LONE_NOT.has(w) || NOTP.has(w) || STOP.has(w) || NOT_NAMES.has(w));
  }
  const knownPlace = n => LEFT_OUT.has(n) || REGIONS.has(n) || isTown(n) || (n.includes(' ') && STARTERS.has(n.split(/[\s-]/)[0]));
  const isTown = n => towns.has(n);
  function placeSpans(text) {
    const okStreet = ([a, b]) => !noStreet(text.slice(a, b));
    const spans = [...streetSpans(text), ...grp(X.STREET_SIMPLE, text, 'Address', 'street'), ...grp(X.STREET_NONUM, text, 'Address', 'street')].filter(okStreet);
    spans.push(...grp(X.ZIPCITY, text, 'Place', 'zip').filter(([a, b]) => !NOTP.has(text.slice(a, b))), ...grp(X.STREET_MORE, text, 'Address', 'street'),
      ...grp(X.STREET_LIVES, text, 'Address', 'street').filter(okStreet));
    spans.push(...grp(X.STREET_ZIP, text, 'Address', 'street').filter(okStreet).filter(([a, b]) => !spans.some(z => z[2] === 'Address' && a < z[1] && b > z[0])));
    const bad = w => TITLE.has(w) || STOP.has(w);
    for (const m of text.matchAll(X.AUTHORITY)) {        // "Amtsgericht Essen", "JVA Celle"
      const n = m.groups.name;
      if (bad(n) || NOT_NAMES.has(n) || NOT_AUTH.has(n) || /(?:gerichts?|amt|kammer|dienst)$/.test(n)) continue;
      const known = knownPlace(n) || (PLACE_END.test(n) && !n.endsWith('sen'));
      if (known || (!m.groups.weak && n !== n.toUpperCase() && placePlausible(n))) spans.push([...m.indices.groups.name, 'Place', 'authority']);
    }
    for (const k of ['PREP_STARTER', 'PREP_AMBIG']) spans.push(...grp(X[k], text, 'Place', 'residence').filter(([a, b]) => !NOUN_PARTS.test(text.slice(a, b))));
    spans.push(...grp(X.PREP_REGION, text, 'Place', 'residence').filter(([a, b]) => { const n = text.slice(a, b); return n === 'New York' || (REGIONS.has(n) && !NOT_REGION.has(n)); }));
    for (const m of text.matchAll(X.PLACE_DATE)) {
      const n = m.groups.name;
      if (!bad(n) && !NOT_NAMES.has(n) && !NOT_AUTH.has(n) && placePlausible(n)) spans.push([...m.indices.groups.name, 'Place', 'authority']);
    }
    for (const m of text.matchAll(X.RESIDENCE)) {
      const base = m.indices.groups.rest[0];
      for (const p of m.groups.rest.matchAll(X.PREP_PLACE)) {
        if (bad(p.groups.name) || !placePlausible(p.groups.name)) continue;      // "in Teilzeit": try the next one
        let e = base + p.indices.groups.name[1];
        spans.push([base + p.indices.groups.name[0], e, 'Place', 'residence']);
        for (;;) {                                                                 // "in Bad Salzdetfurth und Bad Gandersheim"
          MORE_PLACE.lastIndex = e; const mo = MORE_PLACE.exec(text);
          if (!mo || bad(mo.groups.name) || !placePlausible(mo.groups.name)) break;
          spans.push([...mo.indices.groups.name, 'Place', 'residence']); e = mo.indices.groups.name[1];
        }
        break;                                                                     // only the first place after the verb
      }
    }
    for (const m of text.matchAll(X.RES_AFTER))
      if (!bad(m.groups.name) && placePlausible(m.groups.name)) spans.push([...m.indices.groups.name, 'Place', 'residence2']);
    return merge(merge([...spans, ...townSpans(text)]).map(([s, e, c, w]) => {        // "Frankfurt a. M.", "Halle (Saale)"
      const tail = c === 'Place' && TOWN_TAIL.exec(text.slice(e, e + 60));
      return [s, tail ? e + tail[0].length : e, c, w];
    }));
  }
  function nameWordOk(w) {
    w = strip(w, '.,;:()');
    if (STOP.has(w) || NOT_NAMES.has(w) || TITLE.has(w) || REL.has(w)) return false;
    if (FIRST.has(w)) return true;
    return !(NOUN_PARTS.test(w) || DRUG_END.test(w));
  }
  // --- ordinary words that only look like a name (names.py ordinary_word, core_name, clean_span; without word meanings) ---
  const TERMS = S('terms'), SURW = S('surname_words'), PUBLIC = S('public_people'), CUED = S('cued'), HARD = S('hard_cues'),
    TERM_START = new RegExp('^(?:' + R.term_starts.map(w => w.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')', 'u'),
    MED_END = T('MED_END'), GLUED = T('GLUED'), METHOD = T('METHOD'), NOUN_BEFORE = T('NOUN_BEFORE'), METHOD_AFTER = T('METHOD_AFTER'), PLAIN_END = T('PLAIN_END'), EVERYDAY = S('common_words'),
    FINDING_AFTER = T('FINDING_AFTER'), ITEM_BEFORE = T('ITEM_BEFORE'), ITEM_AFTER = T('ITEM_AFTER'), TAIL = T('TAIL'),
    allUp = w => w === w.toUpperCase() && w !== w.toLowerCase(), known = new Map(), MARKS = '.,;:()_„“"\'/|*[]';
  function ordinary(w, cued = false) {
    const key = w + (cued ? '1' : '0'); if (known.has(key)) return known.get(key);
    if (known.size > 50000) known.clear();
    const r = ordinaryNow(w, cued); known.set(key, r); return r;
  }
  function ordinaryNow(w, cued) {
    w = strip(w.replace(/[-‐]\s+/g, ''), MARKS + ' ');
    if (!/\p{L}/u.test(w)) return true;
    if (w.length > 1 && allUp(w)) { if (TERMS.has(w) || NOT_NAMES.has(w)) return true; w = w.split('-').map(cap).join('-'); }
    if (GLUED.test(w)) return true;                              // "Erhabe": a lost space
    if (TERMS.has(w) || TERM_START.test(w)) return !(cued && (SURW.has(w) || NAME_WORDS.has(w)));
    if (w.includes('-')) {
      const p = w.split('-').filter(Boolean); if (!p.length) return true;
      if (p.length > 1 && p.every(x => ALL_FIRST.has(x))) return false;
      const last = p[p.length - 1];
      return (last.length > 2 && ordinary(last, cued)) || (p[0].length > 3 && (TERMS.has(p[0]) || TERM_START.test(p[0])) && !cued) || p.every(x => ordinary(x, cued));
    }
    if (ALL_FIRST.has(w)) return false;
    if (STOP.has(w) || NOT_NAMES.has(w) || NOTP.has(w)) return !(cued && SURW.has(w));
    if (NAME_WORDS.has(w) || (cued && (SURW.has(w) || COMMON.has(w.toLowerCase())))) return false;
    return EVERYDAY.has(w) || NOUN_PARTS.test(w) || DRUG_END.test(w) || (w.length >= 8 && MED_END.test(w)) || (w.length >= 9 && PLAIN_END.test(w));
  }
  // the part of a find that can be a name; null: none of it (names.py core_name)
  function coreName(t, cued) {
    if (PUBLIC.has(t.trim().replace(/\s+/g, ' '))) return null;
    if (/\p{L}[-‐]\s+[a-zäöüß]/u.test(t) && t.trim().split(/\s+/).length === 2) return ordinary(t, cued) ? null : [0, t.length];
    if (METHOD.test(t)) return null;
    const toks = [...t.matchAll(/\S+/g)].map(m => [m.index, m.index + m[0].length, strip(m[0], MARKS)]);
    const good = toks.map(([, , w], k) => w.length > 2 && isUpper(w[0]) && !/[\d.]/.test(w) && !ordinary(w, cued)
      && !(allUp(w) && w.length <= 4 && !ALL_FIRST.has(cap(w)) && !NAME_WORDS.has(cap(w)) && !cued) ? k : -1).filter(k => k >= 0);
    if (!good.length) return cued && toks.some(([, , w]) => w.length === 2 && w === cap(w)) ? [0, t.length] : null;
    let i = good[0];
    while (i > 0 && (/^\p{Lu}\.?(?:-?\p{Lu}\.?)?$/u.test(toks[i - 1][2]) || PARTICLES.has(toks[i - 1][2].toLowerCase()))) i--;
    return [toks[i][0], toks[good[good.length - 1]][1]];
  }
  // "Murphy negativ", "Spiriva 18 µg", one item in a row of medical words (names.py not_by_context)
  const isTerm = w => TERMS.has(w) || TERM_START.test(w) || DRUG_END.test(w);
  function notByContext(text, s, e) {
    const after = text.slice(e, e + 80); if (FINDING_AFTER.test(after)) return true;
    const a = ITEM_BEFORE.exec(text.slice(Math.max(0, s - 60), s)), b = ITEM_AFTER.exec(after);
    return !!(a && b && isTerm(a[1]) && isTerm(b[1]));
  }
  function cleanSpan(text, sp) {
    let [s, e, cat, src] = sp, t = text.slice(s, e);
    if (cat === 'Name') {
      const tail = TAIL.exec(t);                                 // "Frau Wehrmann zu Kontakten": the name ends before "zu"
      if (tail && ordinary(tail[1], true)) { e = s + tail.index; t = t.slice(0, tail.index); sp = [s, e, cat, src]; }
      if (PUBLIC.has(t.replace(/\s+/g, ' '))) return null;
      if (HARD.has(src)) return sp;
      if ((src === 'namelist' || src === 'firstalone') && notByContext(text, s, e)) return null;
      if (src === 'firstalone') {                                // "LAVI", "PIA": an abbreviation, unless its neighbours are capitals too
        const near = /[\p{L}\p{N}_-]*[^\p{L}\p{N}_]{0,3}$/u.exec(text.slice(Math.max(0, s - 25), s))[0] + ' ' + /^[^\p{L}\p{N}_]{0,3}[\p{L}\p{N}_-]*/u.exec(text.slice(e, e + 25))[0];
        return TERMS.has(t) || (allUp(t) && t.length <= 4 && !/(?<![\p{L}\p{N}_])\p{Lu}{3,}(?![\p{L}\p{N}_])/u.test(near)) ? null : sp;
      }
      const c = coreName(t, CUED.has(src));
      return c ? [s + c[0], s + c[1], cat, src] : null;
    }
    if (cat === 'Place') {
      if (t.startsWith('London') && text.slice(0, s).endsWith('Turm von ')) return null;
      if (src === 'town' && TERMS.has(t)) return null;
      if (['residence', 'residence2', 'authority', 'zip'].includes(src)) {
        if (REGIONS.has(t) || towns.has(t.split(/[\s-]/)[0]) || knownPlace(t)) return sp;
        const w = (t.match(/\p{L}[\p{L}\p{N}_-]+/gu) || []).filter(x => isUpper(x[0]));
        return w.every(x => ordinary(x)) ? null : sp;
      }
    }
    return sp;
  }
  const spreadOk = (w, src) => CUED.has(src) || HARD.has(src) || !ordinary(w);
  const nounUse = (text, start, term) => !COMMON.has(term.toLowerCase()) && ordinary(term) && NOUN_BEFORE.test(text.slice(Math.max(0, start - 30), start));
  function namePlausible(t, surname = false) {
    const words = t.split(/[\s,]+/).map(w => strip(w, '.,;:()')).filter(Boolean);
    while (words.length && (STOP.has(words[0]) || TITLE.has(words[0])) && !(surname && ROLE_SURNAMES.has(words[0]))) words.shift();
    return words.length > 0 && words.every(w => nameWordOk(w) || w.length <= 2 || (surname && ROLE_SURNAMES.has(w)));
  }
  // a word the user searches for: German spellings (ü = ue, ß = ss), any case, genitive -s, line wraps
  function termRegex(term, variants = true) {
    let s = term.trim().normalize('NFC').replace(/\u00ad/g, '-'); if (variants) s = translit(s.toLowerCase());
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const pair = s.slice(i, i + 2), c = s[i];
      if (i && /\p{L}/u.test(c) && /\p{L}/u.test(s[i - 1])) out += '[-‐]?';        // a word division left in the text: "KOWAL-SKI"
      if (variants && R.back[pair]) { out += `(?:${pair}|${R.back[pair]})`; i++; continue; }
      if (/\s/.test(c)) { out += '\\s+'; while (i + 1 < s.length && /\s/.test(s[i + 1])) i++; }
      else if ('-‐‑–'.includes(c)) out += '[-‐‑–]\\s?';
      else out += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    }
    return new RegExp(`(?<![${W}])${out}${variants ? R.suffix : ''}(?![${W}])`, 'giud');
  }

  // texts: one string per page. kinds: detector keys + 'names' / 'places'.
  // -> per page a list of {s, e, kind, cat, src, why, common}
  function detect(texts, kinds) {
    const res = texts.map(() => []);
    for (const d of DET) if (kinds.includes(d.key)) texts.forEach((text, p) => {
      const spans = [];
      for (const rx of d.rules) for (const m of text.matchAll(rx)) {
        const v = m.indices.groups && 'v' in m.indices.groups ? m.indices.groups.v : [m.index, m.index + m[0].length];
        if (v && v[1] > v[0] && !spans.some(([a, b]) => v[0] >= a && v[1] <= b)) spans.push(v);
      }
      // a shorter find inside a longer one (any order the rules found them) is dropped, as on the Mac
      const keep = spans.filter(([a, b]) => !spans.some(([c, e]) => c <= a && b <= e && (c !== a || e !== b)));
      for (const [s, e] of keep.sort((a, b) => a[0] - b[0])) res[p].push({s, e, kind: d.key, src: 'pattern', why: 'pattern'});
    });
    const wantN = kinds.includes('names'), wantP = kinds.includes('places');
    if (!wantN && !wantP) return res;
    const seen = new Map(), withPart = new Map(), partName = new RegExp(X.PART_NAME.source, 'u'), clean = texts.map(text => {
      const out = [];
      for (let [s0, e0, cat, src] of merge([...(wantN ? [...nameSpans(text), ...nameWordSpans(text)] : []), ...(wantP ? placeSpans(text) : [])].map(x => x[2] === 'Name' ? trimName(text, x) : x).filter(x => x[2] === 'Address' || nameStartOk(text.slice(x[0], x[1]), x[3])).map(x => cleanSpan(text, x)).filter(Boolean))) {
        while (e0 > s0 && '.,;:)('.includes(text[e0 - 1])) e0--;
        const t = text.slice(s0, e0).trim();
        if ((t.length < 2 && src !== 'initials') || /^\d+$/.test(t)) continue;
        if (!t.includes(' ') && (STOP.has(rstrip(t, '.')) || TITLE.has(rstrip(t, '.'))) && !(ROLE_SURNAMES.has(t) && SURNAME_SOURCES.has(src))) continue;
        if (cat === 'Name' && !namePlausible(t, SURNAME_SOURCES.has(src))) continue;      // "Ans Telefon", "Lorazepam"
        out.push([s0, e0, cat, src]);
        const terms = cat === 'Name' ? t.split(/\s+/).map(w => strip(w, '.,;:()')).filter(w => w.length >= 3 && isUpper(w[0]) && !w.includes('.') && nameWordOk(w) && spreadOk(w, src))
          : cat === 'Place' ? (t.length >= 4 ? [t] : []) : [];
        const whole = cat === 'Name' && partName.exec(t);        // "van den Berg" as a whole (names.py particle_name)
        if (whole) withPart.set(norm(whole[0]), [whole[0].replace(/\s+/g, ' '), cat]);
        for (const w of terms) if (!seen.has(norm(w))) seen.set(norm(w), [w, cat]);
      }
      return out;
    });
    const rxs = [...withPart.values(), ...seen.values()].map(([w, cat]) => [termRegex(w), cat, !isUpper(w[0]), w]);
    texts.forEach((text, p) => {          // other mentions of a found name or place, on every page
      const taken = [...clean[p]];
      for (const [rx, cat, part, term] of rxs) for (const m of text.matchAll(rx)) {
        const a = m.index, b = m.index + m[0].length;
        if (b > a && (isUpper(text[a]) || part) && !(cat === 'Name' && nounUse(text, a, term)) && !taken.some(([x, y]) => a < y && b > x)) taken.push([a, b, cat, 'mention']);
      }
      for (const [s, e, cat, src] of taken.sort((a, b) => a[0] - b[0])) {
        const t = text.slice(s, e);
        res[p].push({s, e, kind: cat === 'Name' ? 'names' : 'places', cat, src, why: R.why[src] || src,
          common: src === 'mention' && COMMON.has(t.toLowerCase())});
      }
    });
    return res;
  }
  // places where a marked word can still be read in the finished file: "essen" is not the town of Essen
  function leftIn(term, text) {
    const small = isUpper(term[0]) && SMALL.has(term.toLowerCase());
    return [...text.matchAll(termRegex(term))].map(m => [m.index, m.index + m[0].length]).filter(([a, b]) => !(small && text.slice(a, b) === text.slice(a, b).toLowerCase()));
  }
  return {detect, termRegex, leftIn, norm, detectors: DET.map(({key, label, on}) => ({key, label, on}))};
}
