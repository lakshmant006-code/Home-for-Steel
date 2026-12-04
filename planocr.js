/* Reads the printed room names and sizes on an uploaded plan, in the browser, with Tesseract.js (Apache-2.0).
   Nothing is uploaded: the text reader and its English data are served from assets/ocr and run on the visitor's computer.
   window.UBCPlanOCR.read(imgEl)                -> Promise<[{ t, c, b:[x0,y0,x1,y1] }]>   words found, in image pixels
   window.UBCPlanOCR.label(words, rooms, rin)   -> [{ name, dim:[w,d] feet, print }|null] one entry per room
   window.UBCPlanOCR.scale(rooms, labels)       -> { fx, fy } pixels per foot from the printed sizes, or null */
(function () {
  'use strict';
  var BASE = null, workerP = null;
  var SKIP = /^(FLOOR|AREA|SCALE|SHEET|NOTES?|TOTAL|PLAN|DRAWN|DATE|SQ|FT|OHD|TYP|HVAC|ELEV|ELEVATION|OVERHEAD|OVER|OHD|DEEP|CEILING|CLG|CATH|CATHEDRAL|BELOW|ABOVE|OPEN|TALL|DESK|BENCH|RAMP|LANDING|AWNING|STORY|PAID|OPTION|LEVEL|CHANGES|NICHES|PLATFORM|SCREEN|GOLF|CART|HOUSE|MAIN|APPLIANCE|MICRO|DROP|KEY|WIRELESS|TO|DN|UP|COVERED|LAKE|STORAGE|OUTDOOR|SHOWER|MECH|BEAMS?|VAULTED|FIREPLACE|ISLAND|DEPTH|WIDTH|PORCHES|RAILING|BALING)$/;   // words that are drawing text, not room names
  var PORCHES = /PORCH|PATIO|DECK|BALCONY/;

  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('could not load ' + src)); }; document.head.appendChild(s); });
  }
  function worker() {
    if (workerP) return workerP;
    BASE = new URL('assets/ocr/', document.baseURI).href;
    workerP = (window.Tesseract ? Promise.resolve() : loadScript(BASE + 'tesseract.min.js')).then(function () {
      return window.Tesseract.createWorker('eng', 1, { workerPath: BASE + 'worker.min.js', corePath: BASE, langPath: BASE, gzip: true });
    }).then(function (w) {
      return w.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' }).then(function () { return w; });
    }).catch(function (e) { workerP = null; throw e; });
    return workerP;
  }

  function read(img) {
    var W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    var sc = Math.max(1, Math.min(2.5, 2800 / Math.max(W, H)));            // small text needs about 2x; very large sheets are read as they are
    function pass(w, bin) {                                                // pass 2 turns everything but black ink white, so coloured fills and thin furniture lines stop confusing the reader
      var cv = document.createElement('canvas'); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
      var cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, cv.width, cv.height);
      if (bin) { var d = cx.getImageData(0, 0, cv.width, cv.height), p = d.data, i; for (i = 0; i < p.length; i += 4) { var v = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114 < 140 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; } cx.putImageData(d, 0, 0); }
      return w.recognize(cv).then(function (r) {
        return (r.data.words || []).map(function (x) { return { t: x.text, c: x.confidence, b: [x.bbox.x0 / sc, x.bbox.y0 / sc, x.bbox.x1 / sc, x.bbox.y1 / sc] }; });
      });
    }
    return worker().then(function (w) {
      return pass(w, false).then(function (A) {
        return pass(w, true).then(function (B) {
          var kept = [];
          A.concat(B).sort(function (p, q) { return q.c - p.c; }).forEach(function (x) {
            var cx = (x.b[0] + x.b[2]) / 2, cy = (x.b[1] + x.b[3]) / 2;
            if (!kept.some(function (k) {
              var kx = (k.b[0] + k.b[2]) / 2, ky = (k.b[1] + k.b[3]) / 2, ox = Math.min(x.b[2], k.b[2]) - Math.max(x.b[0], k.b[0]), oy = Math.min(x.b[3], k.b[3]) - Math.max(x.b[1], k.b[1]);
              return (cx >= k.b[0] && cx <= k.b[2] && cy >= k.b[1] && cy <= k.b[3]) || (kx >= x.b[0] && kx <= x.b[2] && ky >= x.b[1] && ky <= x.b[3]) || (ox > 0 && oy > 0 && ox * oy > 0.3 * Math.min((x.b[2] - x.b[0]) * (x.b[3] - x.b[1]), (k.b[2] - k.b[0]) * (k.b[3] - k.b[1])));
            })) kept.push(x);
          });
          return kept;
        });
      });
    });
  }

  function readBox(img, b) {                                                // one room's own corner of the plan, enlarged and cleaned: small lettering reads far better than inside a whole sheet
    var pad = 4, x0 = Math.max(0, Math.floor(b[0]) - pad), y0 = Math.max(0, Math.floor(b[1]) - pad), x1 = Math.min(img.naturalWidth || img.width, Math.ceil(b[2]) + pad), y1 = Math.min(img.naturalHeight || img.height, Math.ceil(b[3]) + pad);
    var bw = x1 - x0, bh = y1 - y0; if (bw < 12 || bh < 12) return Promise.resolve([]);
    var sc = Math.max(2, Math.min(5, 1600 / Math.max(bw, bh)));
    return worker().then(function (w) {
      var cv = document.createElement('canvas'); cv.width = Math.round(bw * sc); cv.height = Math.round(bh * sc);
      var cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, x0, y0, bw, bh, 0, 0, cv.width, cv.height);
      var d = cx.getImageData(0, 0, cv.width, cv.height), p = d.data, i;
      for (i = 0; i < p.length; i += 4) { var v = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114 < 150 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; }
      cx.putImageData(d, 0, 0);
      return w.setParameters({ tessedit_pageseg_mode: '6' }).then(function () { return w.recognize(cv); }).then(function (r) {
        return w.setParameters({ tessedit_pageseg_mode: '11' }).then(function () {
          return (r.data.words || []).map(function (x) { return { t: x.text, c: x.confidence, b: [x.bbox.x0 / sc + x0, x.bbox.y0 / sc + y0, x.bbox.x1 / sc + x0, x.bbox.y1 / sc + y0] }; });
        });
      });
    });
  }
  function cut(items, b) {                                                  // split a box between several names: cut across the widest gap, then do each half
    if (items.length <= 1) return items.length ? [{ n: items[0].n, b: b }] : [];
    var best = null;
    ['x', 'y'].forEach(function (ax) {
      var v = items.slice().sort(function (p, q) { return p[ax] - q[ax]; }), i;
      for (i = 0; i < v.length - 1; i++) {
        var gap = (v[i + 1][ax] - v[i][ax]) / Math.max(1, ax === 'x' ? b[2] - b[0] : b[3] - b[1]);
        if (!best || gap > best.gap) best = { ax: ax, at: (v[i][ax] + v[i + 1][ax]) / 2, gap: gap };
      }
    });
    var lo = items.filter(function (o) { return o[best.ax] < best.at; }), hi = items.filter(function (o) { return o[best.ax] >= best.at; }), bl = b.slice(), bh = b.slice();
    if (best.ax === 'x') { bl[2] = best.at; bh[0] = best.at; } else { bl[3] = best.at; bh[1] = best.at; }
    return cut(lo, bl).concat(cut(hi, bh));
  }
  function refine(img, rooms) {                                             // rooms whose name was not read cleanly get a second, closer look
    var areas = rooms.map(function (r) { return (r.b[2] - r.b[0]) * (r.b[3] - r.b[1]); }).sort(function (p, q) { return p - q; }), med = areas[areas.length >> 1] || 1;
    function wide(r) { return r.kind === 'room' && (r.b[2] - r.b[0]) * (r.b[3] - r.b[1]) > med * 1.8; }      // a box far bigger than its neighbours may hold two rooms
    var todo = rooms.filter(function (r) { return !r.known || r.synthetic || wide(r); });
    return todo.reduce(function (chain, r) {
      return chain.then(function () {
        return readBox(img, r.b).then(function (words) {
          var ls = lines(words).filter(function (l) { return l.c >= 45; }), best = null, dim = null;
          ls.forEach(function (l) {
            var d = parseDim(l.t); if (d) { if (!dim) dim = d; return; }
            var nm = nameOf(l.t); if (!nm) return;
            var kn = isKnown(l.t), score = (kn ? 100 : 0) + l.c + (l.b[3] - l.b[1]);       // a known name wins; bigger lettering is more likely the title
            if (!best || score > best.score) best = { name: nm, score: score, known: kn };
          });
          var own = r.known && r.tx ? [{ n: r.n, x: r.tx, y: r.ty }] : [];
          var kn = ls.map(function (l) { return { l: l, nm: parseDim(l.t) ? '' : nameOf(l.t), k: isKnown(l.t) }; }).filter(function (o) { return o.nm && o.k; });
          if ((r.synthetic || wide(r)) && kn.length + own.length >= 2) {                           // an open area holding several names: cut it into one box per name
            var cand = kn.map(function (o) { return { n: o.nm, x: o.l.b[0] / 2 + o.l.b[2] / 2, y: o.l.b[1] / 2 + o.l.b[3] / 2 }; }).filter(function (o) { return !own.some(function (q) { return q.n.split(' ')[0] === o.n.split(' ')[0] || (Math.abs(q.x - o.x) < 25 && Math.abs(q.y - o.y) < 12); }); });
            var parts = cut(own.concat(cand), r.b.slice()), at = rooms.indexOf(r);
            if (at >= 0 && parts.length >= 2) {
              rooms.splice.apply(rooms, [at, 1].concat(parts.map(function (q) { return { n: q.n, name: q.n, known: true, synthetic: false, dim: null, print: '', kind: 'room', b: q.b, rects: [q.b.slice()], share: r.share / parts.length }; })));
              return;
            }
          }
          if (best && r.known && !r.synthetic) return;
          if (best && (best.known || !r.known) && (best.known || r.synthetic || r.n === 'Room')) { r.name = r.n = best.name; r.known = best.known; r.synthetic = false; }
          if (dim && !r.dim) { r.dim = dim.d; r.print = dim.print; }
        }).catch(function () {});
      });
    }, Promise.resolve());
  }

  /* ---------- words -> lines ---------- */
  function lines(words) {
    var ws = words.filter(function (w) { return w.c >= 40 && /\S/.test(w.t); }).sort(function (a, b) { return a.b[1] - b.b[1] || a.b[0] - b.b[0]; }), out = [];
    ws.forEach(function (w) {
      var h = w.b[3] - w.b[1], cy = (w.b[1] + w.b[3]) / 2, hit = null;
      out.forEach(function (l) { if (!hit && Math.abs(l.cy - cy) < h * .5 && w.b[0] - l.b[2] < h * 1.3 && w.b[0] >= l.b[0]) hit = l; });
      if (hit) { hit.t += ' ' + w.t; hit.b = [hit.b[0], Math.min(hit.b[1], w.b[1]), Math.max(hit.b[2], w.b[2]), Math.max(hit.b[3], w.b[3])]; hit.c = Math.min(hit.c, w.c); hit.cy = (hit.b[1] + hit.b[3]) / 2; }
      else out.push({ t: w.t, b: w.b.slice(), c: w.c, cy: cy });
    });
    return out;
  }
  /* One side of a size: feet, with inches after a mark, a slash, a dash or a space.  The reader often drops the foot mark
     (11'-4" comes out 11-4" or 114"), and many plans print 10/6 or a raised 6 for 10'6", so all of those are accepted. */
  function side(s) {
    s = s.replace(/^[^\d]+|[^\d"”″'’′`´]+$/g, '').trim();
    var m = /^(\d{1,2})(?:\s*[\/'’′`´".\-]\s*|\s+)(\d{1,2})\s*["”″'’′`´]{0,2}$/.exec(s);
    if (m) return +m[2] <= 11 ? { f: +m[1], i: +m[2], has: true } : null;
    m = /^(\d{1,2})\s*["”″'’′`´]{0,2}$/.exec(s);
    if (m) return { f: +m[1], i: 0, has: false };
    m = /^(\d{2})(\d{1,2})["”″'’′`´]{0,2}$/.exec(s);                        // 114 -> 11 ft 4 in
    if (m && +m[2] <= 11) return { f: +m[1], i: +m[2], has: true };
    return null;
  }
  function tail(s, fromEnd) {                                               // the longest run of words at one end that reads as a size
    var w = s.trim().split(/\s+/), n, k, r;
    for (k = w.length; k >= 1; k--) {
      var part = fromEnd ? w.slice(w.length - k).join(' ') : w.slice(0, k).join(' ');
      r = side(part); if (r) return r;
    }
    return null;
  }
  function fmtSide(x) { return x.f + "'" + (x.has ? '-' + x.i + '"' : ''); }
  function parseDim(t) {                                                    // 11'-4"X11'-0" | 10/6x14/0 | 15 4 x 17 8 | 13 x 11   ->  [11.33, 11]
    var s = t.replace(/[“”″]/g, '"').replace(/[‘’′`´]/g, "'").replace(/\([^)]*\)/g, ' ').replace(/[|_,;:~]/g, ' ').replace(/\s+/g, ' ');
    var m = /(.{1,14}?)\s*[xX×*]\s*(.{1,14})/.exec(s);
    if (!m) return null;
    var A = tail(m[1], true), B = tail(m[2], false);
    if (!A || !B) return null;
    var a = A.f + A.i / 12, b = B.f + B.i / 12;
    if (a < 3 || b < 3 || a > 80 || b > 80) return null;
    return { d: [a, b], print: fmtSide(A) + ' × ' + fmtSide(B) };
  }

  /* room names: full words, and the short forms used on drawings (DIN, KIT, PR. BDRM, WIC ...) */
  var ALIAS = [
    [/^(PR|PRIMARY|MASTER|MSTR|MBR|MAIN)[ .]*(BDRM|BEDROOM|BED|BR|SUITE|BEDRM)?$/, 'Primary bedroom'], [/^(PR|PRIMARY|MASTER|MSTR)[ .]*(BATH|BA)$/, 'Primary bath'],
    [/^(BDRM|BEDRM|BEDROOM|BED ?RM|BR|BED)[ .]*(\d)?$/, 'Bedroom'], [/^(BATH|BA|BATHROOM|BTH)[ .]*(\d)?$/, 'Bath'], [/^(LAV|LAVATORY)$/, 'Bath'], [/^(PWDR|POWDER|PWD|PDR|HALF BATH|1 ?2 BA)( ROOM)?$/, 'Powder room'],
    [/^(KIT|K|KITCHEN)$/, 'Kitchen'], [/^(DIN|DINING|DINING ROOM|DR|DINE)$/, 'Dining'], [/^(LIV|LIVING|LR|LIVING ROOM)$/, 'Living room'], [/^(GRT|GREAT)[ .]*(RM|ROOM)?$/, 'Great room'],
    [/^(FAM|FAMILY)[ .]*(RM|ROOM)?$/, 'Family room'], [/^(REC|REC ROOM)$/, 'Rec room'], [/^(UTIL|UTILITY|LAUNDRY|LDRY)( RM| ROOM)?$/, 'Utility'], [/^(MUD|MUDROOM|MUD RM|MUD ROOM)$/, 'Mud room'],
    [/^(PAN|PANTRY)$/, 'Pantry'], [/^(WIC|WALK ?IN CLOSET|WALK IN CLOSET)$/, 'Walk-in closet'], [/^(CLO|CLOSET|CL)$/, 'Closet'], [/^(GAR|GARAGE|GARAGE SHOP|GARAGE\/SHOP)$/, 'Garage'],
    [/^(FOYER|ENTRY|HALL|OFFICE|STUDY|STUDY LOFT|DEN|LOFT|STAIRS|THEATER|BONUS)$/, null], [/^(\d) ?CAR GARAGE$/, 'Garage']
  ];
  var KEYS = ['DIN', 'KIT', 'LIV', 'PAN', 'WIC', 'UTIL', 'MUD', 'BATH', 'LAV', 'CLO', 'FAM', 'REC', 'GAR', 'FOYER', 'HALL', 'PWDR', 'GARAGE', 'KITCHEN', 'DINING', 'LIVING', 'BEDROOM', 'CLOSET', 'PANTRY', 'OFFICE', 'LAUNDRY', 'POWDER', 'STUDY', 'THEATER', 'FAMILY', 'ENTRY', 'BDRM', 'UTILITY', 'MUDROOM'];
  function lev(a, b) { var d = [], i, j; for (i = 0; i <= a.length; i++) { d[i] = [i]; } for (j = 1; j <= b.length; j++) d[0][j] = j; for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
  function fuzzy(w) {
    var best = null;
    KEYS.forEach(function (k) {
      if (Math.abs(k.length - w.length) > 1) return;
      var d = lev(w, k), lim = k.length <= 4 ? 1 : 2;
      if (d <= lim && (k.length > 4 || k.charAt(0) === w.charAt(0)) && (!best || d < best.d)) best = { k: k, d: d };
    });
    return best ? best.k : '';
  }
  function nameOf(t) {
    var s = t.toUpperCase().replace(/[^A-Z0-9 .\/]/g, ' ').replace(/\s+/g, ' ').trim();
    if (s.length < 1 || /\d\s*[xX×]\s*\d/.test(s) || /\d['"\/]\d/.test(s)) return '';
    var plain = s.replace(/\.$/, '').replace(/\./g, ' ').replace(/\s+/g, ' ').trim(), num = (/\s(\d)$/.exec(plain) || [])[1] || '', base = num ? plain.replace(/\s\d$/, '') : plain, i, m;
    for (i = 0; i < ALIAS.length; i++) {
      m = ALIAS[i][0].exec(plain) || ALIAS[i][0].exec(base);
      if (m) {
        var full = ALIAS[i][1] === null ? base.charAt(0) + base.slice(1).toLowerCase() : ALIAS[i][1], digit = (m[m.length - 1] && /^\d$/.test(m[m.length - 1])) ? m[m.length - 1] : (num && /^(Bedroom|Bath)$/.test(full) ? num : '');
        return full + (digit ? ' ' + digit : '');
      }
    }
    var letters = plain.replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (letters.length < 3 || SKIP.test(letters)) return '';
    var one = letters.replace(/ /g, '');
    if (one.length >= 3 && one.length <= 8 && letters.indexOf(' ') < 0) { var fz = fuzzy(one); if (fz) return nameOf(fz); }   // a letter or two misread (KIR for KIT)
    var words = letters.split(' ').filter(function (w) { return w.length > 1; });
    if (!words.length || words.some(function (w) { return SKIP.test(w); })) return '';
    if (words.join('').length < 3 || words.length > 3) return '';
    return words.map(function (w) { return w.charAt(0) + w.slice(1).toLowerCase(); }).join(' ') + (num ? ' ' + num : '');
  }

  /* ---------- match text to the rooms found on the plan ---------- */
  function label(words, rooms, rin) {
    var ls = lines(words).map(function (l) {
      return { b: l.b, x: (l.b[0] + l.b[2]) / 2, y: (l.b[1] + l.b[3]) / 2, dim: parseDim(l.t), name: parseDim(l.t) ? '' : nameOf(l.t), c: l.c };
    });
    var res = rooms.map(function (r) {
      var inside = ls.filter(function (l) { return rin(r, l.x, l.y); });
      var nm = inside.filter(function (l) { return l.name && l.c >= 60; }).sort(function (a, b) { return a.y - b.y; })[0];
      if (!nm) { var dm0 = inside.filter(function (l) { return l.dim; })[0]; return dm0 ? { name: '', dim: dm0.dim.d, print: dm0.dim.print } : null; }
      var dms = inside.filter(function (l) { return l.dim; }).sort(function (a, b) { return Math.abs(a.y - nm.y) - Math.abs(b.y - nm.y); });
      return { name: nm.name, dim: dms[0] ? dms[0].dim.d : null, print: dms[0] ? dms[0].dim.print : '' };
    });
    var count = {}, seen = {};                                              // Bedroom, Bedroom, Bedroom -> Bedroom 1, 2, 3
    res.forEach(function (x) { if (x && x.name && !/\d$/.test(x.name)) count[x.name] = (count[x.name] || 0) + 1; });
    res.forEach(function (x) { if (x && x.name && !/\d$/.test(x.name) && count[x.name] > 1) { seen[x.name] = (seen[x.name] || 0) + 1; x.name += ' ' + seen[x.name]; } });
    return res;
  }

  function median(a) { a = a.slice().sort(function (p, q) { return p - q; }); return a[a.length >> 1]; }
  function scale(rooms, labels, rin) {                                      // printed width and depth of rooms, against their size in pixels, give the true scale on each axis
    var c = [];
    rooms.forEach(function (r, i) {
      var l = labels[i]; if (!l || !l.dim || PORCHES.test(l.name.toUpperCase())) return;
      var bw = r.b[2] - r.b[0], bh = r.b[3] - r.b[1];
      var o1 = Math.abs(Math.log((bw / l.dim[0]) / (bh / l.dim[1]))), o2 = Math.abs(Math.log((bw / l.dim[1]) / (bh / l.dim[0])));
      if (o2 < o1) l.dim = [l.dim[1], l.dim[0]], l.print = l.print.split(' × ').reverse().join(' × ');   // printed the other way round
      c.push({ l: l, x: bw / l.dim[0], y: bh / l.dim[1] });
    });
    if (c.length < 2) return null;
    var best = null;                                                        // the scale most rooms agree on; a name matched to a merged open area is the odd one out
    c.forEach(function (k) {
      var agree = c.filter(function (q) { return Math.abs(q.x / k.x - 1) < .2 && Math.abs(q.y / k.y - 1) < .25; });
      if (!best || agree.length > best.length) best = agree;
    });
    c.forEach(function (k) { k.l.reject = best.indexOf(k) < 0; });
    if (best.length < 2) return null;
    return { fx: median(best.map(function (q) { return q.x; })), fy: median(best.map(function (q) { return q.y; })), n: best.length };
  }

  function spots(words) {                                                   // every printed line as a name or a size, with where it sits
    var ls0 = lines(words);
    ls0.slice().forEach(function (a) {                                      // PR. over BDRM is one name printed on two rows
      if (!/^(PR|PRIMARY|MASTER|MSTR|MBR)\.?$/i.test(a.t.trim())) return;
      var hh = a.b[3] - a.b[1], below = ls0.filter(function (q) { return q !== a && ((q.b[1] >= a.b[3] - hh * .5 && q.b[1] - a.b[3] < hh * 1.2 && Math.abs((q.b[0] + q.b[2]) / 2 - (a.b[0] + a.b[2]) / 2) < hh * 3) || (q.b[0] - a.b[2] < hh * 1.6 && q.b[0] >= a.b[0] && Math.abs((q.b[1] + q.b[3]) / 2 - (a.b[1] + a.b[3]) / 2) < hh)) && /^(BDRM|BEDROOM|BED|BATH|BA|SUITE)\.?$/i.test(q.t.trim()); })[0];
      if (below) { a.t += ' ' + below.t; a.b = [Math.min(a.b[0], below.b[0]), a.b[1], Math.max(a.b[2], below.b[2]), below.b[3]]; ls0.splice(ls0.indexOf(below), 1); }
    });
    return ls0.map(function (l) {
      var d = parseDim(l.t);
      return { b: l.b, x: (l.b[0] + l.b[2]) / 2, y: (l.b[1] + l.b[3]) / 2, c: l.c, dim: d ? d.d : null, print: d ? d.print : '', name: d ? '' : nameOf(l.t), known: !d && isKnown(l.t) };
    }).map(function (o) {
      if (o.name && !o.known && o.name.split(' ').some(function (w) { return KEYS.indexOf(w.toUpperCase()) >= 0; })) o.name = '';      // APPLIANCE GARAGE is a note about a cabinet, not a room
      return o;
    });
  }
  function isKnown(t) {
    var plain = t.toUpperCase().replace(/[^A-Z0-9 .\/]/g, ' ').replace(/\.$/, '').replace(/\./g, ' ').replace(/\s+/g, ' ').trim(), base = plain.replace(/\s\d$/, '');
    var one = plain.replace(/[^A-Z]/g, '');
    return ALIAS.some(function (a) { return a[0].test(plain) || a[0].test(base); }) || PORCHES.test(plain) || (plain.indexOf(' ') < 0 && one.length >= 3 && one.length <= 8 && !SKIP.test(one) && !!fuzzy(one));
  }
  window.UBCPlanOCR = { read: read, label: label, scale: scale, parseDim: parseDim, spots: spots, refine: refine, readBox: readBox };
})();
