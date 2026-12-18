/* Pustakālaya: web edition. Finding a book in a large library (tools/catalog.py).

   Every book is in assets/catalog.json, the headings of their chapters in assets/chapters.json. From these are drawn:
     - the search: the box on the front page, and a panel over any page of the library (the header's search, or "/");
     - the front page's timeline, languages and shelves;
     - All books and the pages of the categories (.pk-finder): filters with counts, and four ways to look at the books
       (covers, list, bookshelf, timeline);
     - the quick look at a book: what it is, its chapters, books like it.
   The search forgives spelling and script: "krishna", "Kṛṣṇa" and "कृष्ण" find the same books. */
(function () {
  "use strict";
  var me = document.currentScript, ROOT = new URL("../", me ? me.src : location.href).href;
  var STEP = 60, SHEET_HEADS = 400;

  /* ---------------------------------------------------------------- small things */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Number(n).toLocaleString("en-IN"); }
  function books(n) { return num(n) + (n === 1 ? " book" : " books"); }
  function $(sel, box) { return (box || document).querySelector(sel); }
  function $$(sel, box) { return Array.prototype.slice.call((box || document).querySelectorAll(sel)); }
  function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function app() { return window.bjpApp || {}; }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }
  var IC = {
    find: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    book: svg('<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.6c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5zM12 6.5v13.6"/>'),
    info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>'),
    sliders: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
    dice: svg('<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5v.1M15.5 15.5v.1M15.5 8.5v.1M8.5 15.5v.1M12 12v.1"/>'),
    grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>'),
    list: svg('<path d="M4 6.5h16M4 12h16M4 17.5h16"/>'),
    spines: svg('<path d="M4 20V6h4v14M8 20V9h4v11M14 20L12.6 6.4l3.8-.6 2.4 14.2M3 20h18"/>'),
    time: svg('<path d="M3 19h18M5.5 19v-5M9.5 19V9M13.5 19V5M17.5 19v-8"/>'),
    arrow: svg('<path d="M9 6l6 6-6 6"/>'),
    person: svg('<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.6-4 3.4-6 7-6s6.4 2 7 6"/>'),
    tag: svg('<path d="M4 12.5V5.5A1.5 1.5 0 0 1 5.5 4h7L20 11.5 12.5 19z"/><path d="M8.3 8.3v.1"/>'),
    head: svg('<path d="M5 6h14M5 11h9M5 16h14"/>')
  };
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------------------------------------------------------------- words: one spelling for many */
  /* the scripts of India share one arrangement of letters (Unicode blocks of 128, from Devanagari on), so one table
     reads them all: वेद, বেদ and ವೇದ become "ved" */
  var IND = {
    5: "a", 6: "a", 7: "i", 8: "i", 9: "u", 10: "u", 11: "ri", 12: "li", 13: "e", 14: "e", 15: "e", 16: "ai", 17: "o", 18: "o", 19: "o", 20: "au",
    21: "k", 22: "kh", 23: "g", 24: "gh", 25: "n", 26: "c", 27: "ch", 28: "j", 29: "jh", 30: "n", 31: "t", 32: "th", 33: "d", 34: "dh", 35: "n",
    36: "t", 37: "th", 38: "d", 39: "dh", 40: "n", 41: "n", 42: "p", 43: "ph", 44: "b", 45: "bh", 46: "m", 47: "y", 48: "r", 49: "r", 50: "l",
    51: "l", 52: "l", 53: "v", 54: "sh", 55: "sh", 56: "s", 57: "h",
    62: "a", 63: "i", 64: "i", 65: "u", 66: "u", 67: "ri", 69: "e", 70: "e", 71: "e", 72: "ai", 73: "o", 74: "o", 75: "o", 76: "au"
  };
  function roman(s) {
    if (!/[ऀ-ൿ]/.test(s)) return s;
    var out = "", open = false;                        // open: a consonant waiting for its vowel
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x900 || c > 0xd7f) { out += (open && /[a-z]/i.test(s[i]) ? "a" : "") + s[i]; open = false; continue; }
      var o = (c - 0x900) % 128;
      if (o >= 102 && o <= 111) { out += String(o - 102); open = false; }
      else if (o === 1 || o === 2) { out += (open ? "a" : "") + "n"; open = false; }
      else if (o === 77) open = false;                 // virama: no vowel
      else if (o === 60 || o === 3 || o === 61) continue;
      else if (o >= 62 && o <= 76) { out += IND[o] || ""; open = false; }
      else if (IND[o]) { out += (open ? "a" : "") + IND[o]; open = o >= 21 && o <= 57; }
      else { out += " "; open = false; }
    }
    return out;
  }
  function fold(s) {
    return roman(String(s || "").toLowerCase().replace(/[ṛṝ]|r̥/g, "ri")).normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/['‘’ʼʻ]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  }
  /* how a word sounds: aspirates, long vowels and doubled letters aside (Shiva, Siva; Vedanta, Vedaant; Upanishads, Upaniṣad) */
  function sound(w) {
    if (!/^[a-z]+$/.test(w) || w.length < 3) return w;
    return w.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/ck/g, "k").replace(/ph/g, "f").replace(/([kgcjtdbs])h/g, "$1")
      .replace(/w/g, "v").replace(/v/g, "b").replace(/z/g, "j").replace(/x/g, "ks").replace(/q/g, "k").replace(/m(?=[kgcjtdsb])/g, "n")
      .replace(/y(?![aeiou])/g, "i").replace(/(.)\1+/g, "$1").replace(/(.{3,})s$/, "$1").replace(/(.{2,})a$/, "$1");
  }
  function soundAll(s) { return s.split(" ").map(sound).join(" "); }
  function distance(a, b, max) {                       // edits between two words (two letters swapped count as one)
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var p2 = [], p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var c = [i], low = i;
      for (j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        if (c[j] < low) low = c[j];
      }
      if (low > max) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  }

  /* ---------------------------------------------------------------- the catalogue */
  var CAT = null, catP = null, CH = null, chP = null;
  function get(path) { return fetch(ROOT + path).then(function (r) { if (!r.ok) throw new Error(path + ": " + r.status); return r.json(); }); }
  function load() {
    if (!catP) catP = get("assets/catalog.json").then(read).catch(function (e) { catP = null; throw e; });
    return catP;
  }
  function read(d) {
    var by = {}, subj = d.subj.map(function (s, i) { return { i: i, id: s[0], t: s[1], up: s[2], h: s[3], ic: s[4], kids: [], n: 0 }; }), sid = {};
    subj.forEach(function (s) { sid[s.id] = s; });
    subj.forEach(function (s) { if (s.up && sid[s.up]) sid[s.up].kids.push(s); });
    var who = d.own || null;                           // [name, page]: the library's own author, whose books stand apart
    var bs = d.b.map(function (r, i) {
      var base = d.base[r[1]], path = (base ? base + "/" : "") + (r[2] || r[0]);
      var own = {}, main = r[8].length ? subj[r[8][0]] : null, top = main && sid[main.up] || main;
      r[8].forEach(function (x) { own[subj[x].id] = 1; if (subj[x].up) own[subj[x].up] = 1; });
      var house = !!who && d.author[r[5]] === who[0];
      if (!house) for (var k in own) if (sid[k]) sid[k].n++;
      var b = { i: i, id: r[0], url: (/:\/\//.test(path) ? path : ROOT + path) + "/", t: r[3], s: r[4], a: d.author[r[5]], l: r[6], y: r[7],
        subj: own, main: main, top: top, lv: r[9] >= 0 ? d.level[r[9]] : null, kd: r[10] >= 0 ? d.kind[r[10]] : null, ch: r[11],
        look: r[12] >= 0 ? d.look[r[12]] : null, img: !!r[13], ocr: !!r[14], coll: d.coll[r[15]], d: r[16] || "", house: house };
      by[b.id] = b;
      return b;
    });
    CAT = { all: bs, b: bs.filter(function (b) { return !b.house; }), own: bs.filter(function (b) { return b.house; }), who: who, by: by, subj: subj, sid: sid, lang: d.lang, level: d.level, kind: d.kind, n: d.n };
    return CAT;
  }
  function index() {                                   // the words of each book, made ready once, when a search begins
    if (CAT.ready) return;
    CAT.all.forEach(function (b) {
      var sj = Object.keys(b.subj).map(function (k) { return CAT.sid[k] ? CAT.sid[k].t : ""; }).join(" ");
      var f = [b.t, b.a, b.s, sj, [CAT.lang[b.l], b.kd && b.kd[1], b.lv && b.lv[1], b.coll, b.y || ""].join(" ")].map(fold);
      b.f = f.map(function (x) { return " " + x + " "; });
      b.g = f.map(function (x) { return " " + soundAll(x) + " "; });
    });
    CAT.ready = true;
  }
  function vocabulary() {
    if (CAT.words) return CAT.words;
    var m = new Map();
    CAT.all.forEach(function (b) {
      for (var k = 0; k < 4; k++) b.f[k].trim().split(" ").forEach(function (w) { if (w.length > 3 && !/\d/.test(w)) m.set(w, (m.get(w) || 0) + 1); });
    });
    return (CAT.words = m);
  }

  /* ---------------------------------------------------------------- the search */
  var SMALL = { the: 1, a: 1, an: 1, of: 1, on: 1, "in": 1, and: 1, by: 1, "for": 1, to: 1, book: 1, books: 1, about: 1, from: 1, with: 1 };
  var WEIGHT = [5, 4, 3, 2.5, 1];
  /* the same thing under its English and its Indian name: a word also finds the books of its partner, after its own */
  var SAME = {};
  ["mathematics maths math ganita arithmetic", "astronomy astrology jyotisa jyotish", "medicine ayurveda", "grammar vyakarana", "philosophy darsana", "logic nyaya",
    "poetry kavya poems", "music sangita", "drama natya theatre dance", "architecture vastu silpa", "law dharmasastra", "politics polity niti arthasastra", "history itihasa",
    "chemistry alchemy rasa rasayana", "buddhism buddhist bauddha", "jainism jain jaina", "islam muslim mahomedan muhammadan", "painting paintings citra", "agriculture krsi farming",
    "dictionary lexicon kosa", "travel travels voyage", "ship ships shipping maritime", "epic epics mahabharata ramayana", "coins coinage numismatics", "temple temples",
    "caste castes tribes", "story stories tales folklore", "hymns hymn stotra", "gita bhagavadgita", "bhagavad bhagavat bhagwat bhagvat bhagvad bhagawat"].forEach(function (l) {
    var ws = l.split(" ");
    ws.forEach(function (w) { SAME[sound(w)] = ws.filter(function (x) { return x !== w; }).map(function (x) { return [x, sound(x)]; }); });
  });
  function parse(q) {
    var out = { from: 0, to: 0, words: [] }, m;
    var rest = String(q || "").replace(/\b(1[4-9]\d\d|20[0-4]\d)\s*(?:-|–|to)\s*(1[4-9]\d\d|20[0-4]\d)\b/, function (_, a, b) { out.from = Math.min(a, b); out.to = Math.max(a, b); return " "; });
    if (!out.from && (m = /\b(1[4-9]\d|20[0-4])0\s?'?s\b/.exec(rest))) { out.from = +m[1] * 10; out.to = out.from + 9; rest = rest.replace(m[0], " "); }
    if (!out.from && (m = /\b(1[5-9]|20)(?:th|st)\s+century\b/i.exec(rest))) { out.to = +m[1] * 100; out.from = out.to - 99; rest = rest.replace(m[0], " "); }
    var ws = fold(rest).split(" ").filter(Boolean), big = ws.filter(function (w) { return !SMALL[w]; });
    out.words = big.length ? big : ws;
    out.phrase = fold(rest);
    return out;
  }
  function wordScore(b, w, g) {
    var best = 0;
    for (var k = 0; k < 5; k++) {
      var f = b.f[k], s = 0;
      if (f.length < 3) continue;
      if (f.indexOf(" " + w + " ") >= 0) s = 10;
      else if (f.indexOf(" " + w) >= 0) s = 7;
      else if (g.length > 1 && b.g[k].indexOf(" " + g + " ") >= 0) s = 8.5;
      else if (g.length > 2 && b.g[k].indexOf(" " + g) >= 0) s = 4;
      else if (w.length > 3 && f.indexOf(w) >= 0) s = 3;
      if (s * WEIGHT[k] > best) best = s * WEIGHT[k];
    }
    return best;
  }
  function score(b, w, g) {
    var s = wordScore(b, w, g), m = SAME[g];
    if (m && s < 15) for (var i = 0; i < m.length; i++) {
      var k = b.f[0].indexOf(" " + m[i][0] + " ") >= 0 || b.g[0].indexOf(" " + m[i][1] + " ") >= 0 ? 14 : b.g[3].indexOf(" " + m[i][1] + " ") >= 0 ? 9 : 0;
      if (k > s) s = k;
    }
    return s;
  }
  function run(p, pool, some) {
    var gs = p.words.map(sound), hits = [];
    pool.forEach(function (b) {
      if (p.from && !(b.y >= p.from && b.y <= p.to)) return;
      var sum = 0;
      var got = 0;
      for (var i = 0; i < p.words.length; i++) {
        var s = score(b, p.words[i], gs[i]);
        if (s) got++; else if (!some) return;
        sum += s;
      }
      if (some) { if (!got || got * 2 < p.words.length) return; sum += got * 40; }
      if (p.phrase && p.words.length) {
        var t = b.f[0].trim();
        if (t === p.phrase) sum += 60; else if (t.indexOf(p.phrase) === 0) sum += 25; else if (p.words.length > 1 && t.indexOf(p.phrase) >= 0) sum += 15;
        sum -= Math.min(6, t.length / 30);
      }
      hits.push({ b: b, s: sum });
    });
    hits.sort(function (x, y) { return y.s - x.s || x.b.i - y.b.i; });
    return hits.map(function (h) { return h.b; });
  }
  function known(w) { var g = sound(w); return CAT.all.some(function (b) { return score(b, w, g) > 0; }); }
  function nearest(w, least) {                         // least: only words that this many books have
    var g = sound(w), max = w.length < 7 ? 1 : 2, best = null, bs = 1e9;
    if (w.length < 4) return null;
    vocabulary().forEach(function (n, v) {
      if (least && (n < least || sound(v) === g)) return;
      var d = Math.min(distance(g, sound(v), max), distance(w, v, max));
      if (d > max) return;
      if (v[0] !== w[0] && (d > 1 || w.length < 6)) return;        // a guess begins like the word
      var s = d * 10 - Math.min(6, Math.log(n + 1));
      if (s < bs) { bs = s; best = v; }
    });
    return best;
  }
  /* {list, said}: said is the spelling that was used when the one typed finds nothing */
  function search(q, pool) {
    index();
    pool = pool || CAT.all;
    var p = parse(q), list = run(p, pool), said = "";
    if (!list.length && p.words.length) {
      var changed = false, ws = p.words.map(function (w) { if (known(w)) return w; var n = nearest(w); if (n) { changed = true; return n; } return w; });
      if (changed) {
        var p2 = { from: p.from, to: p.to, words: ws, phrase: ws.join(" ") };
        list = run(p2, pool);
        if (list.length) { said = ws.join(" "); p = p2; }
      }
    }
    // a word that few books spell this way (Upnishad): the books with the usual spelling follow
    var also = "";
    if (list.length && !said && list.length < 6) {
      var ch2 = false, w3 = p.words.map(function (w) {
        var g = sound(w), n = 0;
        for (var i = 0; i < CAT.all.length && n < 4; i++) if (score(CAT.all[i], w, g)) n++;
        var v = n < 4 ? nearest(w, 5) : null;
        if (v) ch2 = true;
        return v || w;
      });
      if (ch2) {
        var more = run({ from: p.from, to: p.to, words: w3, phrase: w3.join(" ") }, pool).filter(function (b) { return list.indexOf(b) < 0; });
        if (more.length) { also = w3.join(" "); list = list.concat(more); }
      }
    }
    var some = false;
    if (!list.length && p.words.length > 1) { list = run(p, pool, true).slice(0, 300); some = list.length > 0; }
    return { list: list, said: said, words: also ? p.words.concat(also.split(" ")) : p.words, some: some, also: also };
  }
  function authorsOf(list, words) {
    var m = {}, gs = words.map(sound);
    list.forEach(function (b) {
      if (!b.a || !words.length) return;
      if (words.every(function (w, i) { return b.f[1].indexOf(" " + w) >= 0 || (gs[i].length > 2 && b.g[1].indexOf(" " + gs[i]) >= 0); })) m[b.a] = (m[b.a] || 0) + 1;
    });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3).map(function (a) { return { a: a, n: m[a] }; });
  }
  function subjectsOf(words) {
    var gs = words.map(sound);
    if (!words.length) return [];
    return CAT.subj.filter(function (s) {
      var f = " " + fold(s.t), g = " " + soundAll(fold(s.t));
      return words.every(function (w, i) { return f.indexOf(" " + w) >= 0 || (gs[i].length > 2 && g.indexOf(" " + gs[i]) >= 0); });
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
  }
  /* the headings inside the books */
  function loadHeads() {
    if (!chP) chP = get("assets/chapters.json").then(function (d) {
      CH = Object.keys(d).filter(function (id) { return CAT.by[id]; }).map(function (id) { return { b: CAT.by[id], raw: d[id], f: null }; });
      return CH;
    }).catch(function (e) { chP = null; throw e; });
    return chP;
  }
  function searchHeads(words, max) {
    var out = [], total = 0, ws = words.filter(function (w) { return w.length > 1; });
    if (!ws.length) return { list: out, total: 0 };
    for (var i = 0; i < CH.length; i++) {
      var c = CH[i];
      if (c.f === null) c.f = c.raw.split("\n").map(function (x) { return " " + fold(x.slice(x.indexOf("\t") + 1)); });
      for (var k = 0, per = 0; k < c.f.length; k++) {
        var f = c.f[k], ok = true;
        for (var j = 0; j < ws.length; j++) if (f.indexOf(" " + ws[j]) < 0) { ok = false; break; }
        if (!ok) continue;
        total++;
        if (per++ < 3 && out.length < max * 4) {
          var line = c.raw.split("\n")[k], at = line.indexOf("\t"), t = line.slice(at + 1);
          out.push({ b: c.b, t: t, url: c.b.url + line.slice(0, at) + ".html", s: f.length + (c.b.f ? 0 : 0) });
        }
      }
    }
    out.sort(function (a, b) { return a.s - b.s; });
    return { list: out.slice(0, max), total: total };
  }
  function mark(text, words) {                         // the words found, in bold, in the spelling of the book
    var gs = words.map(sound);
    return esc(text).replace(/(&[a-z]+;)|([\p{L}\p{M}\p{N}'’]+)/gu, function (all, ent) {
      if (ent) return ent;
      var f = fold(all), g = sound(f);
      return f && words.some(function (w, i) { return f.indexOf(w) === 0 || (gs[i].length > 2 && g.indexOf(gs[i]) === 0); }) ? "<b>" + all + "</b>" : all;
    });
  }

  /* ---------------------------------------------------------------- covers */
  function langAttr(b) { return b.l && b.l !== "en" ? ' lang="' + esc(b.l) + '"' : ""; }
  function colours(b) {
    if (b.look) return { bg: b.look[0], ac: b.look[1], fg: b.look[2] || "#fcf8e8" };
    // the colour of the category, a little different from book to book
    var h = hash(b.id), hue = b.main ? (b.main.i * 137 + 4) % 360 : 10;
    hue = (hue + (h % 5) * 4 - 8 + 360) % 360;
    if ((h >>> 9) % 6 === 0) return { bg: "hsl(" + hue + " 30% 86%)", ac: "hsl(" + hue + " 48% 34%)", fg: "hsl(" + hue + " 45% 17%)" };     // a light cloth, now and then
    return { bg: "hsl(" + hue + " " + (36 + h % 16) + "% " + (20 + (h >>> 5) % 10) + "%)", ac: "hsl(" + (38 + h % 9) + " 66% 70%)", fg: "#fcf8ee" };
  }
  function vars(b) {
    var c = colours(b), h = hash(b.id);
    return "--cv-bg:" + c.bg + ";--cv-accent:" + c.ac + ";--cv-fg:" + c.fg + ";--cv-n:" + [8, 12, 16, 20, 24, 32][h % 6] + ";--cv-rot:" + (h >> 4) % 90 +
      "deg;--cv-x:" + (20 + (h >> 8) % 70) + "%;--cv-y:" + (52 + (h >> 12) % 40) + "%";
  }
  function coverHTML(b) {
    var la = langAttr(b), tone = document.querySelector(".pk-modern") ? "cv-modern" : "cv-classic";
    if (b.img) return '<span class="book-cover has-image ' + tone + '"><img src="' + esc(b.url) + 'cover.jpg" alt="" loading="lazy" decoding="async"><span class="cv-hidden"><span class="vol-title"' + la + ">" +
      esc(b.t) + '</span><span class="vol-sub">' + esc(b.s) + "</span></span></span>";
    var long = b.t.length > 70 ? " cv-xlong" : b.t.length > 38 ? " cv-long" : "";
    return '<span class="book-cover ' + tone + long + '"><span class="cv-art" aria-hidden="true"></span><span class="cv-series">' + esc(b.main ? b.main.t : b.coll) +
      '</span><span class="cv-rule"></span><span class="vol-title"' + la + ">" + esc(b.t) + '</span><span class="vol-sub"' + la + ">" + esc(b.s) + '</span><span class="cv-author">' +
      esc(b.a) + (b.y ? '<i class="cv-year">' + b.y + "</i>" : "") + "</span></span>";
  }
  function metaText(b) { return [b.a || b.s, b.y || ""].filter(Boolean).join(" · "); }
  function cardHTML(b, i) {
    var la = langAttr(b);
    return '<div class="vol-item pk-item" data-vol="' + esc(b.id) + '" style="--i:' + Math.min(i || 0, 12) + '"><a class="vol-card" href="' + esc(b.url) + 'index.html" style="' + vars(b) + '">' + coverHTML(b) +
      '<span class="vol-cap"><span class="vol-name"' + la + ">" + esc(b.t) + '</span><span class="vol-meta">' + esc(metaText(b)) + "</span></span></a>" +
      '<button type="button" class="vol-info" data-look="' + esc(b.id) + '" aria-label="Quick look: ' + esc(b.t) + '" title="Quick look">' + IC.info + "</button></div>";
  }
  function rowHTML(b, words) {
    var la = langAttr(b), chips = [b.main ? b.main.t : "", b.l !== "en" ? CAT.lang[b.l] : "", b.ch ? b.ch + (b.ch === 1 ? " chapter" : " chapters") : ""].filter(Boolean);
    return '<div class="pf-row vol-item" data-vol="' + esc(b.id) + '"><a class="vol-card pf-row-a" href="' + esc(b.url) + 'index.html" style="' + vars(b) + '"><span class="pf-chip-cover" aria-hidden="true"></span>' +
      '<span class="pf-row-tx"><span class="vol-name"' + la + ">" + (words && words.length ? mark(b.t, words) : esc(b.t)) + '</span><span class="pf-row-sub">' + (words && words.length ? mark([b.a, b.s].filter(Boolean).join(" · "), words) : esc([b.a, b.s].filter(Boolean).join(" · "))) +
      '</span><span class="pf-row-f">' + chips.map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + '</span></span><span class="pf-row-y">' + (b.y || "") + "</span></a>" +
      '<button type="button" class="pf-row-i" data-look="' + esc(b.id) + '" aria-label="Quick look: ' + esc(b.t) + '" title="Quick look">' + IC.info + "</button></div>";
  }
  function spineHTML(b) {
    var h = hash(b.id), w = Math.max(30, Math.min(58, 28 + Math.sqrt(b.ch || 1) * 4.2)) | 0, ht = 178 + h % 52, t = b.t, room = Math.floor((w - 4) / 15) * Math.floor((ht - 62) / 7.6);
    if (t.length > room) t = t.slice(0, room - 2).replace(/[\s,;:(]+\S*$/, "") + "\u2026";      // as much of the title as the back has room for
    return '<button type="button" class="pf-spine" data-look="' + esc(b.id) + '" style="' + vars(b) + ";--w:" + w + "px;--ht:" + ht + 'px" title="' + esc(b.t + (b.a ? " · " + b.a : "") + (b.y ? " · " + b.y : "")) + '">' +
      '<span class="pf-spine-t"' + langAttr(b) + ">" + esc(t) + '</span><span class="pf-spine-y">' + (b.y || "") + "</span></button>";
  }

  /* ---------------------------------------------------------------- quick look */
  var sheet = null, sheetBack = null;
  function closeSheet() {
    if (!sheet) return;
    sheet.remove(); sheet = null;
    document.documentElement.classList.remove("pf-lock");
    if (sheetBack && sheetBack.focus) sheetBack.focus({ preventScroll: true });
  }
  function alike(b) {
    var out = [], a = b.a;
    (b.house ? CAT.own : CAT.b).forEach(function (x) {
      if (x === b) return;
      var s = (a && x.a === a ? 8 : 0) + (b.main && x.main === b.main ? 4 : b.top && x.top === b.top ? 1 : 0) + (x.l === b.l ? 2 : 0) + (b.y && x.y ? Math.max(0, 2 - Math.abs(b.y - x.y) / 15) : 0);
      if (s > 4) out.push([s + (hash(b.id + x.id) % 100) / 200, x]);
    });
    return out.sort(function (p, q) { return q[0] - p[0]; }).slice(0, 10).map(function (p) { return p[1]; });
  }
  function look(id) {
    load().then(function () {
      var b = CAT.by[id];
      if (!b) return;
      if (!sheet) sheetBack = document.activeElement; else sheet.remove();
      var rec = ((app().books && app().books()) || {})[id], pct = rec && typeof rec.pct === "number" ? Math.round(rec.pct) : 0;
      var facts = [b.y ? "Printed " + b.y : "", CAT.lang[b.l], b.ch ? b.ch + (b.ch === 1 ? " chapter" : " chapters") : "", b.kd ? b.kd[1] : "", b.lv && b.lv[0] !== "advanced" ? b.lv[1] : ""].filter(Boolean);
      var cats = Object.keys(b.subj).map(function (k) { return CAT.sid[k]; }).filter(Boolean);
      sheet = el('<div class="pf-sheet" role="dialog" aria-modal="true" aria-labelledby="pf-sh-t"><div class="pf-sheet-bg" data-close></div><div class="pf-sheet-in">' +
        '<button type="button" class="pf-sheet-x" data-close aria-label="Close">' + IC.x + "</button>" +
        '<div class="pf-sh-top" data-vol="' + esc(b.id) + '"><a class="vol-card pf-sh-cover" href="' + esc(b.url) + 'index.html" tabindex="-1" style="' + vars(b) + '">' + coverHTML(b) + "</a>" +
        '<div class="pf-sh-tx"><h2 id="pf-sh-t"' + langAttr(b) + ">" + esc(b.t) + "</h2>" + (b.s ? '<p class="pf-sh-s"' + langAttr(b) + ">" + esc(b.s) + "</p>" : "") +
        (b.a ? '<p class="pf-sh-a">by <a href="' + esc(finderURL({ author: b.a })) + '">' + esc(b.a) + "</a></p>" : "") +
        '<p class="pf-sh-f">' + facts.map(function (f) { return "<span>" + esc(f) + "</span>"; }).join("") + "</p>" +
        (b.ocr ? '<p class="pf-sh-n">A rare book read by machine from its scanned pages. It has not been proofread and has some reading errors.</p>' : "") +
        '<p class="pf-sh-act"><a class="pk-btn pk-btn-primary pk-read" href="' + esc(b.url) + 'index.html">' + IC.book + "<span>" + (rec && rec.path ? "Continue" + (pct ? " · " + pct + "%" : "") : "Read") + "</span></a></p>" +
        '<p class="pf-sh-c">' + cats.map(function (c) { return '<a class="pk-chip" href="' + esc(ROOT + "subjects/" + c.id + ".html") + '">' + esc(c.t) + "</a>"; }).join("") + "</p></div></div>" +
        '<div class="pf-sh-in" hidden><h3>Inside this book</h3><ol class="pf-sh-ch"></ol></div>' +
        '<div class="pf-sh-like"><h3>Books like this</h3><div class="pf-rail-in"></div></div></div></div>');
      document.body.appendChild(sheet);
      document.documentElement.classList.add("pf-lock");
      var sim = alike(b), like = $(".pf-sh-like", sheet);
      if (sim.length) { $(".pf-rail-in", like).innerHTML = sim.map(cardHTML).join(""); progress(); } else like.remove();
      $(".pf-sheet-x", sheet).focus({ preventScroll: true });
      loadHeads().then(function () {
        if (!sheet) return;
        var c = CH.filter(function (x) { return x.b === b; })[0], box = $(".pf-sh-in", sheet);
        if (!c || !box || box.closest(".pf-sheet") !== sheet || $("#pf-sh-t", sheet).textContent !== b.t) return;
        var lines = c.raw.split("\n");
        $(".pf-sh-ch", box).innerHTML = lines.slice(0, SHEET_HEADS).map(function (x) {
          var at = x.indexOf("\t");
          return '<li><a href="' + esc(b.url + x.slice(0, at) + ".html") + '">' + esc(x.slice(at + 1).replace(/^\d+\.\s+/, "")) + "</a></li>";
        }).join("");
        box.hidden = false;
      }, function () { /* without the headings the rest of the sheet stands */ });
    });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-look], [data-close], [data-surprise]");
    if (!t) return;
    if (t.hasAttribute("data-close")) { if (panel && panel.contains(t)) closePanel(); else closeSheet(); return; }
    e.preventDefault();
    if (t.hasAttribute("data-surprise")) load().then(function () {
      var pool = finder && finder.list.length ? finder.list : CAT.b.filter(function (b) { return b.ch > 2; });
      look(pool[Math.floor(Math.random() * pool.length)].id);
    });
    else look(t.getAttribute("data-look"));
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (sheet) { e.stopPropagation(); closeSheet(); } else if (panel) closePanel(); }
    if (e.key === "Tab" && (sheet || panel)) {
      var f = $$("a[href], button:not([disabled]), input", sheet || panel).filter(function (x) { return x.offsetParent !== null && x.tabIndex >= 0; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }, true);
  function progress() { if (app().mark) app().mark(); }

  function finderURL(o, house) {
    if (CAT && CAT.who && o.author === CAT.who[0]) house = true;
    var u = new URL(house ? CAT.who[1] : "books.html", ROOT);
    for (var k in o) if (o[k] && !(house && k === "author")) u.searchParams.set(k, o[k]);
    return u.href;
  }

  /* ---------------------------------------------------------------- results while typing */
  var sugId = 0;
  function suggest(input, box) {
    if (input.__pf) return;
    input.__pf = true;
    var id = "pf-sug" + (++sugId), at = -1, timer = null, turn = 0;
    box.id = id;
    box.setAttribute("role", "listbox");
    box.setAttribute("aria-label", "Suggestions");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-controls", id);
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    function show(on) { box.hidden = !on; input.setAttribute("aria-expanded", String(on)); if (!on) { at = -1; input.removeAttribute("aria-activedescendant"); } }
    function opts() { return $$("[role=option]", box); }
    function move(d) {
      var o = opts();
      if (!o.length) return;
      at = (at + d + o.length + (at < 0 && d < 0 ? 1 : 0)) % o.length;
      o.forEach(function (x, i) { x.classList.toggle("is-on", i === at); x.setAttribute("aria-selected", String(i === at)); });
      input.setAttribute("aria-activedescendant", o[at].id);
      o[at].scrollIntoView({ block: "nearest" });
    }
    function opt(i, cls, href, inner, extra) { return '<a role="option" aria-selected="false" tabindex="-1" id="' + id + "-" + i + '" class="pf-o ' + cls + '" href="' + esc(href) + '"' + (extra || "") + ">" + inner + "</a>"; }
    function draw(q, r, heads) {
      var n = 0, h = "", w = r.words;
      if (r.said) h += '<p class="pf-said">Nothing is spelt that way. Showing <b>' + esc(r.said) + "</b></p>";
      if (r.also) h += '<p class="pf-said">With the books spelt <b>' + esc(r.also) + "</b></p>";
      if (r.some) h += '<p class="pf-said">No book has all these words. These have some of them.</p>';
      var own = r.also ? r.also.split(" ") : w, sj = subjectsOf(own), au = authorsOf(r.list, own);
      if (sj.length || au.length) {
        h += '<div class="pf-os">' + sj.map(function (s) { return opt(n++, "pf-o-s", ROOT + "subjects/" + s.id + ".html", IC.tag + "<span>" + esc(s.t) + "</span><i>" + num(s.n) + "</i>"); }).join("") +
          au.map(function (a) { return opt(n++, "pf-o-s", finderURL({ author: a.a }), IC.person + "<span>" + esc(a.a) + "</span><i>" + num(a.n) + "</i>"); }).join("") + "</div>";
      }
      var most = r.list.filter(function (b) { return !b.house; }), ours = r.list.filter(function (b) { return b.house; });
      function rows(l) {
        return l.map(function (b) {
          return opt(n++, "pf-o-b", b.url + "index.html", '<span class="pf-chip-cover" aria-hidden="true" style="' + vars(b) + '"></span><span class="pf-o-tx"><span class="pf-o-t"' + langAttr(b) + ">" + mark(b.t, w) + '</span><span class="pf-o-m">' +
            mark([b.a, b.s].filter(Boolean).join(" · "), w) + "</span></span><i>" + (b.y || "") + "</i>");
        }).join("");
      }
      if (most.length) h += '<p class="pf-ok">Books</p>' + rows(most.slice(0, ours.length ? 5 : 7)) + opt(n++, "pf-o-all", finderURL({ find: r.said || q }), "<span>See all " + books(most.length) + "</span>" + IC.arrow);
      if (ours.length) h += '<p class="pf-ok">Books by ' + esc(CAT.who[0]) + "</p>" + rows(ours.slice(0, 3)) +
        (ours.length > 3 ? opt(n++, "pf-o-all", finderURL({ find: r.said || q }, true), "<span>See all " + books(ours.length) + "</span>" + IC.arrow) : "");
      if (heads && heads.total) {
        h += '<p class="pf-ok">Inside the books <span>' + num(heads.total) + (heads.total === 1 ? " heading" : " headings") + "</span></p>" + heads.list.map(function (x) {
          return opt(n++, "pf-o-h", x.url, IC.head + '<span class="pf-o-tx"><span class="pf-o-t">' + mark(x.t, w) + '</span><span class="pf-o-m">' + esc(x.b.t) + (x.b.y ? " · " + x.b.y : "") + "</span></span>");
        }).join("");
      } else if (!heads) h += '<p class="pf-wait">Looking inside the books…</p>';
      else if (!r.list.length) h += '<p class="pf-none">No book or chapter has these words. Try fewer words, or a subject such as <a href="' + esc(finderURL({ find: "yoga" })) + '">yoga</a> or <a href="' + esc(finderURL({ find: "astronomy" })) + '">astronomy</a>.</p>';
      box.innerHTML = h;
      at = -1;
      show(true);
    }
    function go() {
      var q = input.value.trim(), me2 = ++turn;
      if (q.length < 2) { box.innerHTML = ""; show(false); input.dispatchEvent(new CustomEvent("pf-empty")); return; }
      load().then(function () {
        if (me2 !== turn) return;
        var r = search(q), hw = r.also ? r.also.split(" ") : r.words;
        draw(q, r, CH ? searchHeads(hw, 5) : null);
        if (!CH) loadHeads().then(function () { if (me2 === turn) draw(q, r, searchHeads(hw, 5)); }, function () { if (me2 === turn) draw(q, r, { list: [], total: 0 }); });
      }, function () { if (me2 === turn) { box.innerHTML = '<p class="pf-none">The list of books could not be fetched. Check the connection and try again.</p>'; show(true); } });
    }
    input.addEventListener("focus", function () { load().catch(function () {}); if (input.value.trim().length > 1 && box.innerHTML) show(true); });
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(go, 90); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") {
        var o = opts()[at], q = input.value.trim();
        if (o) { e.preventDefault(); o.click(); } else if (q) { e.preventDefault(); location.assign(finderURL({ find: q })); }
      } else if (e.key === "Escape" && !box.hidden && !panel) { show(false); e.stopPropagation(); }
    });
    if (!box.closest(".pf-panel")) document.addEventListener("click", function (e) { if (!box.contains(e.target) && e.target !== input) show(false); });
  }

  /* the search over any page of the library */
  var panel = null, panelBack = null;
  function closePanel() { if (!panel) return; panel.remove(); panel = null; document.documentElement.classList.remove("pf-lock"); if (panelBack && panelBack.focus && !panelBack.closest(".md-search")) panelBack.focus({ preventScroll: true }); }
  function openPanel(q) {
    if (panel) return;
    var hero = $("#pf-home-in");
    if (hero && hero.getBoundingClientRect().top > 0 && hero.getBoundingClientRect().bottom < innerHeight) { hero.focus(); return; }
    panelBack = document.activeElement;
    panel = el('<div class="pf-panel md-typeset" role="dialog" aria-modal="true" aria-label="Search the library"><div class="pf-sheet-bg" data-close></div><div class="pf-panel-in"><div class="pf-box">' + IC.find +
      '<input type="search" placeholder="Title, author, subject, year or chapter" aria-label="Search the library" autocomplete="off" spellcheck="false" enterkeyhint="search"><button type="button" class="pf-box-x" data-close aria-label="Close">' + IC.x +
      '</button></div><div class="pf-sug"></div><div class="pf-tips">' + tips() + "</div></div></div>");
    document.body.appendChild(panel);
    document.documentElement.classList.add("pf-lock");
    var inp = $("input", panel), box = $(".pf-sug", panel), tp = $(".pf-tips", panel);
    suggest(inp, box);
    inp.addEventListener("input", function () { tp.hidden = inp.value.trim().length > 1; });
    if (q) { inp.value = q; inp.dispatchEvent(new Event("input")); }
    inp.focus();
  }
  function tips() {
    return '<p>Try</p><div class="pf-try">' + [["Upanishad", "Upanishad"], ["रामायण", "रामायण"], ["mathematics 1890s", "mathematics 1890s"], ["Asiatic Society", "Asiatic Society"], ["Tamil grammar", "Tamil grammar"]].map(function (t) {
      return '<a class="pk-chip" href="' + esc(finderURL({ find: t[1] })) + '">' + esc(t[0]) + "</a>";
    }).join("") + "</div>";
  }
  function inBook() { return !!app().scope; }
  document.addEventListener("focusin", function (e) {
    if (!inBook() && e.target.matches && e.target.matches(".md-search__input")) { e.target.blur(); openPanel(); }
  });
  document.addEventListener("click", function (e) {
    var l = e.target.closest && e.target.closest('label[for="__search"], .md-search__form');
    if (l && !inBook() && !panel) { e.preventDefault(); e.stopImmediatePropagation(); openPanel(); }
  }, true);
  document.addEventListener("keydown", function (e) {
    if ((e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key === "k")) && !inBook() && !panel && !sheet && !(e.target.closest && e.target.closest("input, textarea, select, [contenteditable]"))) { e.preventDefault(); e.stopImmediatePropagation(); openPanel(); }
  }, true);

  /* ---------------------------------------------------------------- the timeline */
  function decades(list) {
    var m = {}, first = 1800;
    list.forEach(function (b) { if (b.y) { var d = b.y < first ? first - 10 : Math.floor(b.y / 10) * 10; m[d] = (m[d] || 0) + 1; } });
    return m;
  }
  function timelineHTML(list, sel) {
    var m = decades(list), ks = Object.keys(m).map(Number), h = "", d, top = 1;
    if (ks.length < 2) return "";
    var lo = Math.min.apply(0, ks), hi = Math.max.apply(0, ks);
    for (d in m) top = Math.max(top, m[d]);
    for (d = lo; d <= hi; d += 10) {
      var n = m[d] || 0, on = sel && sel.from && d <= sel.to && d + 9 >= sel.from, old = d < 1800, name = old ? "Before 1800" : d + "s";
      h += '<button type="button" class="pf-bar' + (on ? " is-on" : "") + '" data-from="' + (old ? 1400 : d) + '" data-to="' + (d + 9) + '"' + (n ? "" : " disabled") + ' aria-pressed="' + !!on + '" aria-label="' + name + ", " + books(n) + '"><span class="pf-bar-tip">' + name + " · " + num(n) +
        '</span><span class="pf-bar-i" style="height:' + (n ? Math.max(4, Math.round(Math.sqrt(n / top) * 100)) : 0) + '%"></span><span class="pf-bar-l">' + (old ? "Early" : d % 50 === 0 && !(d === 1800 && lo < 1800) ? d : "") + "</span></button>";
    }
    return '<div class="pf-time' + (sel && sel.from ? " has-sel" : "") + '" role="group" aria-label="Books by the decade they were printed">' + h + "</div>";
  }

  /* ---------------------------------------------------------------- the front page */
  var NATIVE = { en: "English", hi: "हिन्दी", sa: "संस्कृतम्", ta: "தமிழ்", te: "తెలుగు", bn: "বাংলা",
    ur: "اردو", ml: "മലയാളം", mr: "मराठी", gu: "ગુજરાતી", or: "ଓଡ଼ିଆ", pa: "ਪੰਜਾਬੀ", kn: "ಕನ್ನಡ" };
  function rail(title, note, list, more) {
    if (!list.length) return "";
    return '<section class="pf-rail"><div class="pk-sec-head"><h2>' + esc(title) + "</h2>" + (note ? '<span class="pf-rail-n">' + esc(note) + "</span>" : "") + (more ? '<a class="pk-more" href="' + esc(more) + '">See all' + IC.arrow + "</a>" : "") +
      '</div><div class="pf-rail-in">' + list.map(cardHTML).join("") + "</div></section>";
  }
  function sample(list, n, seed) { return list.slice().sort(function (a, b) { return hash(seed + a.id) - hash(seed + b.id); }).slice(0, n); }
  function readable(b) { return b.t.length < 90 && b.ch > 1; }
  function home() {
    var box = $("#pf-home"), first = $("#pf-top");
    if (!box || !first || box.__pf) return;
    box.__pf = true;
    suggest($("#pf-home-in"), $("#pf-home-sug"));
    load().then(function () {
      // the books being read, for "Continue reading" (assets/app.js), which reads them from their covers on the page
      var recs = (app().books && app().books()) || {}, mine = Object.keys(recs).filter(function (id) { return CAT.by[id]; }).map(function (id) { return CAT.by[id]; });
      $("#pf-pool").innerHTML = mine.map(cardHTML).join("");
      if (app().cont) app().cont();
      if (app().onInterests) app().onInterests(function () { if (document.contains(box)) { box.__pf = false; home(); } });
      var act = app().interests && app().interests(), day = new Date().toISOString().slice(0, 10), h = "";
      if (app().foryou) app().foryou(act, act ? CAT.b.filter(function (b) { return liked(b, act); }).length : undefined);
      if (act) h += rail("For you", act.names.join(", "), sample(CAT.b.filter(function (b) { return liked(b, act) && readable(b); }), 14, day));
      var dated = CAT.b.filter(function (b) { return b.d; }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : hash(a.id) - hash(b.id); });
      h += rail("Newly added", "", dated.filter(readable).slice(0, 18), finderURL({ sort: "new" }));
      h += '<section class="pf-era"><div class="pk-sec-head"><h2>Walk through time</h2><span class="pf-rail-n">Tap a decade to see the books printed in it</span></div>' + timelineHTML(CAT.b) + "</section>";
      if (CAT.own.length) h = '<div class="pf-own">' + rail("Books by " + CAT.who[0], books(CAT.own.length), CAT.own, ROOT + CAT.who[1]) + "</div>" + h;
      first.innerHTML = h;
      h = "";
      // a shelf for each of the subjects with the most books, other covers every day
      var mains = {};
      CAT.b.forEach(function (b) { if (b.main) mains[b.main.id] = (mains[b.main.id] || 0) + 1; });
      Object.keys(mains).map(function (k) { return CAT.sid[k]; }).sort(function (a, b) { return (act ? liked2(b, act) - liked2(a, act) : 0) || mains[b.id] - mains[a.id]; }).slice(0, 8).forEach(function (s) {
        h += rail(s.t, books(s.n), sample(CAT.b.filter(function (b) { return b.main === s && readable(b); }), 14, day), ROOT + "subjects/" + s.id + ".html");
      });
      var ln = {};
      CAT.b.forEach(function (b) { ln[b.l] = (ln[b.l] || 0) + 1; });
      h += '<section class="pf-langs"><div class="pk-sec-head"><h2>By language</h2></div><div class="pf-lang-in">' + Object.keys(ln).sort(function (a, b) { return ln[b] - ln[a]; }).map(function (l) {
        return '<a class="pf-lang" href="' + esc(finderURL({ lang: l })) + '"><b lang="' + l + '">' + esc(NATIVE[l] || CAT.lang[l]) + "</b><span>" + (NATIVE[l] && l !== "en" ? esc(CAT.lang[l]) + " · " : "") + num(ln[l]) + "</span></a>";
      }).join("") + "</div></section>";
      box.innerHTML = h;
      progress();
      $$(".pf-bar", first).forEach(function (b) { b.addEventListener("click", function () { location.assign(finderURL({ from: b.dataset.from, to: b.dataset.to })); }); });
    }, function () { first.innerHTML = '<p class="pf-none">The list of books could not be fetched. Check the connection and open this page again.</p>'; });
  }
  function liked(b, act) { return !(act.level && b.lv && b.lv[0] !== act.level) && act.sets.some(function (set) { return set.some(function (x) { return b.subj[x]; }); }); }
  function liked2(s, act) { return act.sets.some(function (set) { return set.some(function (x) { return x === s.id || s.kids.some(function (k) { return k.id === x; }); }); }) ? 1 : 0; }

  /* ---------------------------------------------------------------- all books, and the books of a category */
  var finder = null, KEY = "pk.view2", VIEWS = [["grid", "Covers", IC.grid], ["list", "List", IC.list], ["shelf", "Bookshelf", IC.spines], ["time", "Timeline", IC.time]];
  function Finder(box) {
    var self = this, fixed = box.getAttribute("data-cat") || "", mine = box.hasAttribute("data-own"), POOL = mine ? CAT.own : CAT.b, S = { find: "", cat: "", sub: "", lang: "", kind: "", level: "", author: "", from: "", to: "", sort: "" };
    self.list = []; self.box = box;
    var view = "grid", shown = 0, words = [], said = "", some = false, also = "", turn = 0;
    try { view = localStorage.getItem(KEY) || (innerWidth < 600 ? "list" : "grid"); } catch (e) { /* no storage */ }
    if (!VIEWS.some(function (v) { return v[0] === view; })) view = "grid";
    var sp = new URLSearchParams(location.search);
    for (var k in S) S[k] = sp.get(k) || "";
    if (sp.get("subject") && !S.cat) S.cat = sp.get("subject");
    if (S.cat && CAT.sid[S.cat] && CAT.sid[S.cat].up) { S.sub = S.cat; S.cat = CAT.sid[S.cat].up; }
    box.innerHTML = '<div class="pf-box pf-box-page">' + IC.find + '<input type="search" aria-label="Search these books" placeholder="' + (mine ? "Search these books" : fixed ? "Search in this category" : "Title, author, subject, year or chapter") +
      '" autocomplete="off" spellcheck="false" enterkeyhint="search"></div><div class="pf-cols"><aside class="pf-side" aria-label="Filters"><div class="pf-side-h"><b>Filters</b><button type="button" class="pf-side-x" aria-label="Close the filters">' + IC.x +
      '</button></div><div class="pf-facets"></div><div class="pf-side-f"><button type="button" class="pk-btn pk-btn-primary pf-side-ok"></button></div></aside><div class="pf-main"><div class="pf-timebox"></div><div class="pf-bar-top"><p class="pf-count" role="status" aria-live="polite"></p>' +
      '<div class="pf-tools"><button type="button" class="pf-btn pf-open">' + IC.sliders + '<span>Filters</span></button><button type="button" class="pf-btn" data-surprise title="Open one of these books at random">' + IC.dice + '<span>Surprise me</span></button>' +
      '<label class="pf-btn pf-sort"><span class="bjp-sr">Sort</span><select></select></label><div class="pk-view pf-views" role="group" aria-label="View">' +
      VIEWS.map(function (v) { return '<button type="button" data-v="' + v[0] + '" title="' + v[1] + '">' + v[2] + '<span class="bjp-sr">' + v[1] + "</span></button>"; }).join("") +
      '</div></div></div><div class="pf-set"></div><div class="pf-out"></div><div class="pf-end"></div><div class="pf-heads"></div></div></div>';
    var input = $("input[type=search]", box), out = $(".pf-out", box), end = $(".pf-end", box), sortSel = $(".pf-sort select", box), side = $(".pf-side", box);
    input.value = S.find;

    function passes(b, skip) {
      return (!fixed || b.subj[fixed]) && (skip === "cat" || !S.cat || b.subj[S.cat]) && (skip === "cat" || skip === "sub" || !S.sub || b.subj[S.sub]) && (skip === "lang" || !S.lang || b.l === S.lang) &&
        (skip === "kind" || !S.kind || (b.kd && b.kd[0] === S.kind)) && (skip === "level" || !S.level || (b.lv && b.lv[0] === S.level)) && (!S.author || b.a === S.author) &&
        (skip === "time" || !S.from || (b.y >= +S.from && b.y <= +S.to));
    }
    function facet(key, title, opts, fold2) {
      opts = opts.filter(function (o) { return o.n || S[key] === o.k; });
      if (opts.length < 2 && !S[key]) return "";
      var many = fold2 && opts.length > fold2 + 2 && !self["all_" + key];
      return '<fieldset class="pf-f"><legend>' + title + "</legend>" + (many ? opts.slice(0, fold2) : opts).map(function (o) {
        return '<button type="button" class="pf-fo' + (o.kid ? " is-kid" : "") + '" data-k="' + key + '" data-val="' + esc(o.k) + '" aria-pressed="' + (S[key] === o.k) + '"><span>' + esc(o.t) + "</span><i>" + num(o.n) + "</i></button>" + (o.kids || "");
      }).join("") + (many ? '<button type="button" class="pf-fmore" data-more="' + key + '">All ' + opts.length + "</button>" : "") + "</fieldset>";
    }
    function count(list, skip, of) { var m = {}; list.forEach(function (b) { if (passes(b, skip)) of(b).forEach(function (x) { m[x] = (m[x] || 0) + 1; }); }); return m; }
    function facets(found) {
      var h = "", m;
      var root = fixed ? (CAT.sid[fixed].up ? null : CAT.sid[fixed]) : null;
      if (!fixed) {
        m = count(found, "cat", function (b) { return Object.keys(b.subj); });
        h += facet("cat", "Category", CAT.subj.filter(function (s) { return !s.up; }).map(function (s) {
          var kids = S.cat === s.id ? s.kids.filter(function (x) { return m[x.id]; }).map(function (x) {
            return '<button type="button" class="pf-fo is-kid" data-k="sub" data-val="' + x.id + '" aria-pressed="' + (S.sub === x.id) + '"><span>' + esc(x.t) + "</span><i>" + num(m[x.id]) + "</i></button>";
          }).join("") : "";
          return { k: s.id, t: s.t, n: m[s.id] || 0, kids: kids };
        }).sort(function (a, b) { return (b.k === S.cat) - (a.k === S.cat) || b.n - a.n; }), 8);
      } else if (root && root.kids.length) {
        m = count(found, "sub", function (b) { return Object.keys(b.subj); });
        h += facet("sub", "Subcategory", root.kids.map(function (x) { return { k: x.id, t: x.t, n: m[x.id] || 0 }; }).sort(function (a, b) { return b.n - a.n; }), 10);
      }
      m = count(found, "lang", function (b) { return [b.l]; });
      h += facet("lang", "Language", Object.keys(CAT.lang).map(function (l) { return { k: l, t: CAT.lang[l], n: m[l] || 0 }; }).sort(function (a, b) { return b.n - a.n; }), 6);
      m = count(found, "kind", function (b) { return b.kd ? [b.kd[0]] : []; });
      h += facet("kind", "Kind of book", CAT.kind.map(function (x) { return { k: x[0], t: x[1], n: m[x[0]] || 0 }; }).sort(function (a, b) { return b.n - a.n; }));
      m = count(found, "level", function (b) { return b.lv ? [b.lv[0]] : []; });
      h += facet("level", "Level", CAT.level.map(function (x) { return { k: x[0], t: x[1], n: m[x[0]] || 0 }; }));
      $(".pf-facets", box).innerHTML = h;
    }
    function chosen() {
      var c = [];
      if (S.cat) c.push(["cat", CAT.sid[S.cat] ? CAT.sid[S.cat].t : S.cat]);
      if (S.sub) c.push(["sub", CAT.sid[S.sub] ? CAT.sid[S.sub].t : S.sub]);
      if (S.author) c.push(["author", S.author]);
      if (S.from) c.push(["from", +S.from < 1800 ? "Before " + (+S.to + 1) : S.from + "–" + S.to]);
      if (S.lang) c.push(["lang", CAT.lang[S.lang] || S.lang]);
      if (S.kind) c.push(["kind", (CAT.kind.filter(function (x) { return x[0] === S.kind; })[0] || ["", S.kind])[1]]);
      if (S.level) c.push(["level", (CAT.level.filter(function (x) { return x[0] === S.level; })[0] || ["", S.level])[1]]);
      $(".pf-set", box).innerHTML = c.map(function (x) { return '<button type="button" class="pf-tag" data-off="' + x[0] + '" aria-label="Remove the filter ' + esc(x[1]) + '">' + esc(x[1]) + IC.x + "</button>"; }).join("") +
        (c.length > 1 ? '<button type="button" class="pf-clear">Clear all</button>' : "");
      $(".pf-open", box).classList.toggle("is-set", c.length > 0);
    }
    function sorted(list) {
      var s = S.sort, l = list.slice(), recs = (app().books && app().books()) || {};
      if (s === "title") { var col = new Intl.Collator("en", { sensitivity: "base", numeric: true, ignorePunctuation: true }); l.sort(function (a, b) { return col.compare(a.t.replace(/^(the|an?) /i, ""), b.t.replace(/^(the|an?) /i, "")); }); }
      else if (s === "old") l.sort(function (a, b) { return (a.y || 9999) - (b.y || 9999) || a.i - b.i; });
      else if (s === "late") l.sort(function (a, b) { return b.y - a.y || a.i - b.i; });
      else if (s === "new") l.sort(function (a, b) { return (a.d < b.d ? 1 : a.d > b.d ? -1 : 0) || a.i - b.i; });
      else if (s === "read") l.sort(function (a, b) { return ((recs[b.id] || {}).t || 0) - ((recs[a.id] || {}).t || 0) || a.i - b.i; });
      else if (!S.find && fixed) l.sort(function (a, b) { return own(b) - own(a) || a.i - b.i; });
      return l;
    }
    function own(b) { return b.main && (b.main.id === fixed || b.main.up === fixed) ? 1 : 0; }
    function more() {
      var l = self.list, part = l.slice(shown, shown + (view === "shelf" ? 160 : STEP)), h = "";
      if (!part.length) { end.hidden = true; return; }
      if (view === "grid") h = part.map(function (b, i) { return cardHTML(b, i); }).join("");
      else if (view === "list") h = part.map(function (b) { return rowHTML(b, words); }).join("");
      else if (view === "shelf") h = part.map(spineHTML).join("");
      else {
        // one heading for each decade; a decade that runs over two fetches goes on in the same row
        part.forEach(function (b) {
          var d = b.y ? Math.floor(b.y / 10) * 10 : 0;
          if (d !== self.dec) {
            if (h) { put(h); h = ""; }
            self.dec = d;
            out.appendChild(el('<h2 class="pf-dec">' + (d ? d + "s" : "Year not known") + "</h2>"));
            out.appendChild(el('<div class="vol-grid pf-grid"></div>'));
          }
          h += cardHTML(b, 0);
        });
      }
      put(h);
      shown += part.length;
      end.hidden = shown >= l.length;
      end.textContent = end.hidden ? "" : "Showing " + num(shown) + " of " + num(l.length);
      progress();
    }
    function put(h) { (view === "time" ? out.lastElementChild : out.firstElementChild).insertAdjacentHTML("beforeend", h); }
    function draw() {
      out.innerHTML = view === "time" ? "" : '<div class="' + { grid: "vol-grid pf-grid", list: "pf-list", shelf: "pf-shelf" }[view] + '"></div>';
      shown = 0; self.dec = -1;
      $$(".pf-views button", box).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === view)); });
      if (!self.list.length) { out.innerHTML = '<p class="pf-none">No book matches these choices.' + ($(".pf-tag", box) ? ' <button type="button" class="pf-clear">Clear the filters</button>' : "") + "</p>"; end.hidden = true; return; }
      more();
    }
    function inside() {
      var hb = $(".pf-heads", box), q = S.find, me2 = turn;
      hb.innerHTML = "";
      if (!q || !words.length) return;
      loadHeads().then(function () {
        if (me2 !== turn) return;
        var r = searchHeads(also ? also.split(" ") : words, 40);
        r.list = r.list.filter(function (x) { return x.b.house === mine && passes(x.b); });
        if (!r.list.length) return;
        hb.innerHTML = '<h2>Inside the books</h2><p class="pf-heads-n">Chapter headings with these words</p><ul>' + r.list.map(function (x) {
          return '<li><a href="' + esc(x.url) + '"><span>' + mark(x.t, words) + "</span><small>" + esc(x.b.t) + (x.b.y ? " · " + x.b.y : "") + "</small></a></li>";
        }).join("") + "</ul>";
      }, function () { /* offline without the headings */ });
    }
    function apply(keep) {
      turn++;
      var r = S.find ? search(S.find, POOL) : { list: POOL, said: "", words: [] };
      words = r.words; said = r.said; some = !!r.some; also = r.also || "";
      if (view === "time" && !/^(old|late)$/.test(S.sort)) S.sort = "old";
      self.list = sorted(r.list.filter(function (b) { return passes(b); }));
      var o = [["", S.find ? "Best match" : fixed ? "Suggested" : "Library order"], ["title", "Title A–Z"], ["old", "Oldest first"], ["late", "Latest first"], ["new", "Newly added"], ["read", "Recently read"]];
      sortSel.innerHTML = o.filter(function (x) { return view !== "time" || x[0] === "old" || x[0] === "late"; }).map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === S.sort ? " selected" : "") + ">" + x[1] + "</option>"; }).join("");
      facets(r.list);
      $(".pf-timebox", box).innerHTML = timelineHTML(r.list.filter(function (b) { return passes(b, "time"); }), { from: +S.from, to: +S.to });
      chosen();
      var n = self.list.length;
      $(".pf-count", box).innerHTML = "<b>" + books(n) + "</b>" + (S.find ? " for “" + esc(said || S.find) + "”" + (said ? ' <span class="pf-said">(nothing is spelt “' + esc(S.find) + "”)</span>" : also ? ' <span class="pf-said">(with the books spelt “' + esc(also) + "”)</span>" : some ? ' <span class="pf-said">(no book has all these words; these have some of them)</span>' : "") : "");
      // the books by the library's own author are not among these: say so when the search finds some of them
      var o2 = !mine && S.find && CAT.own.length ? search(S.find, CAT.own) : null, n2 = o2 && !o2.said && !o2.some ? o2.list.length : 0;
      if (n2) $(".pf-count", box).insertAdjacentHTML("beforeend", ' <a class="pf-also" href="' + esc(finderURL({ find: S.find }, true)) + '">and ' + num(n2) + " by " + esc(CAT.who[0]) + "</a>");
      $(".pf-side-ok", box).textContent = "Show " + books(n);
      draw();
      inside();
      if (!keep) {
        var u = new URL(location.href);
        u.searchParams.delete("subject");
        for (var k2 in S) if (S[k2] && !(k2 === "sort" && view === "time" && S[k2] === "old")) u.searchParams.set(k2, S[k2]); else u.searchParams.delete(k2);
        try { history.replaceState(history.state, "", u.href); } catch (e) { /* the address stays */ }
      }
    }
    var tm = null;
    input.addEventListener("input", function () { clearTimeout(tm); tm = setTimeout(function () { S.find = input.value.trim(); apply(); }, 140); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") input.blur(); });
    sortSel.addEventListener("change", function () { S.sort = sortSel.value; apply(); });
    function filters(on) { side.classList.toggle("is-open", on); document.documentElement.classList.toggle("pf-lock", on); if (on) $(".pf-side-x", box).focus(); }
    box.addEventListener("click", function (e) {
      var t = e.target.closest("button");
      if (!t || !box.contains(t)) { if (e.target === side) filters(false); return; }
      var k2 = t.dataset.k, y = window.scrollY;
      if (k2) {
        S[k2] = S[k2] === t.dataset.val ? "" : t.dataset.val;
        if (k2 === "cat") S.sub = "";
        apply();
        var again = $('.pf-fo[data-k="' + k2 + '"][data-val="' + t.dataset.val + '"]', box);
        if (again) again.focus({ preventScroll: true });
      } else if (t.dataset.more) { self["all_" + t.dataset.more] = true; apply(true); }
      else if (t.dataset.off) { S[t.dataset.off] = ""; if (t.dataset.off === "cat") S.sub = ""; if (t.dataset.off === "from") S.to = ""; apply(); }
      else if (t.classList.contains("pf-clear")) { ["cat", "sub", "lang", "kind", "level", "author", "from", "to"].forEach(function (x) { S[x] = ""; }); apply(); }
      else if (t.dataset.v) { if (view === "time" && t.dataset.v !== "time" && S.sort === "old") S.sort = ""; view = t.dataset.v; try { localStorage.setItem(KEY, view); } catch (x) { /* not kept */ } apply(); }
      else if (t.classList.contains("pf-open")) filters(true);
      else if (t.classList.contains("pf-side-x") || t.classList.contains("pf-side-ok")) filters(false);
      else if (t.classList.contains("pf-bar")) {
        // the first tap takes a decade, a tap on another stretches the period to it, a tap on a single one lets it go
        var a = +t.dataset.from, b = +t.dataset.to, f = +S.from, g = +S.to;
        if (!f) { f = a; g = b; } else if (f === a && g === b) { f = g = 0; } else if (a < f) f = a; else if (b > g) g = b; else { f = a; g = b; }
        S.from = f || ""; S.to = g || "";
        apply();
        var bar = $('.pf-bar[data-from="' + a + '"]', box);
        if (bar) bar.focus({ preventScroll: true });
      } else return;
      if (Math.abs(window.scrollY - y) > 4) window.scrollTo(0, y);
    });
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { if (es[0].isIntersecting && shown) more(); }, { rootMargin: "900px" }).observe(end);
    else end.addEventListener("click", more);
    self.more = more;
    apply(true);
  }

  /* ---------------------------------------------------------------- each page */
  function page() {
    closeSheet(); closePanel();
    document.documentElement.classList.remove("pf-lock");
    finder = null;
    home();
    var box = $(".pk-finder");
    if (box && !box.__pf) {
      box.__pf = true;
      load().then(function () { if (document.contains(box)) finder = new Finder(box); },
        function () { box.innerHTML = '<p class="pf-none">The list of books could not be fetched. Check the connection and open this page again.</p>'; });
    }
  }
  window.pkFind = { search: function (q) { return load().then(function () { var r = search(q); return { said: r.said || r.also, n: r.list.length, list: r.list.slice(0, 10).map(function (b) { return b.t + " | " + b.a + " | " + b.y; }) }; }); }, open: openPanel, look: look };
  if (window.document$ && window.document$.subscribe) window.document$.subscribe(page);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", page);
  else page();
})();
