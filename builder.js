/* Home page room builder.
   Pick predetermined rooms (kitchen, dining, hall...), attach them to each other, and type each room's size in feet: the rectangle rescales to match.
   Rooms snap flush to each other's edges, cannot overlap, and the whole layout can be sent to us from the Contact page. */
(function () {
  'use strict';
  var root = document.getElementById('roomBuilder');
  if (!root) return;
  var G = window.gsap, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var CW = 84, CH = 56;                                      // the canvas is 84 ft by 56 ft
  var SNAP = 1.5, MIN = 3, MAX = 40, EPS = 1e-6;
  var TYPES = [
    { k: 'kitchen', n: 'Kitchen', w: 12, d: 11, c: '#ffffff' },
    { k: 'dining', n: 'Dining', w: 11, d: 11, c: '#ffffff' },
    { k: 'hall', n: 'Hall', w: 4, d: 12, c: '#ffffff' },
    { k: 'living', n: 'Living area', w: 16, d: 14, c: '#ffffff' },
    { k: 'bed1', n: 'Bedroom 1', w: 13, d: 14, c: '#ffffff' },
    { k: 'bed2', n: 'Bedroom 2', w: 11, d: 11, c: '#ffffff' },
    { k: 'closet', n: 'Closet', w: 5, d: 6, c: '#ffffff' },
    { k: 'wash', n: 'Washroom', w: 8, d: 6, c: '#ffffff' }
  ];
  var P = window.UBCProject = window.UBCProject || {};                      // the whole project: site, floors, roof and wall style
  P.site = P.site || {}; P.roof = { type: 'gable', mat: 'shingle' }; P.facade = { style: 'lap', color: '#ece7dc' };
  P.cfg0 = { wall: 9, slab: .6, thick: .5, pitch: 6, overhang: 1.5, sill: 3, winH: 4, doorH: 6.8 };   // assumed until you change them
  P.cfg = {}; P.cfgSpec = {}; for (var ck in P.cfg0) P.cfg[ck] = P.cfg0[ck];
  P.origin = 'scratch'; P.originName = ''; P.edited = false; P.floors = [{ rooms: [], ops: [], stairs: [] }]; P.cur = 0;
  P.limit = 0; P.maxFloors = 4; P.limitLabel = '';                         // the home page limits a project to tiny homes and ADUs; the Showroom has no limit
  var loading = false;
  function markEdited() { if (!loading) P.edited = true; }
  var ops = [], opEls = {}, selOp = null, nextOp = 1, opDrag = null;
  var stairs = [], stEls = {}, selSt = null, nextSt = 1, stDrag = null;       // staircases on this floor; the floor above gets an opening the same size
  var rooms = [], els = {}, sel = null, nextId = 1, drag = null, pd = null, suppressClick = false, msgT = 0;

  function fmt(n) { return String(Math.round(n * 10) / 10); }
  function get(id) { for (var i = 0; i < rooms.length; i++) if (rooms[i].id === id) return rooms[i]; return null; }
  var COMP = [                                                               // components that sit in a wall: w = width in ft, h = height, sill = height of the bottom edge
    { k: 'door', n: 'Door', w: 3, d: 1, h: 6.8, sill: 0, c: '#ffffff', comp: 1 },
    { k: 'window', n: 'Window', w: 4, d: 1, h: 4, sill: 3, c: '#ffffff', comp: 1 }
  ];
  var ICON = {
    door: '<svg width="44" height="30" viewBox="0 0 44 30" aria-hidden="true"><path d="M3 24H14M32 24H41M14 24V6M14 6A18 18 0 0 1 32 24" fill="none" stroke="#000" stroke-width="2"/></svg>',
    window: '<svg width="44" height="30" viewBox="0 0 44 30" aria-hidden="true"><path d="M3 15H12M32 15H41" stroke="#000" stroke-width="2"/><rect x="12" y="12" width="20" height="6" fill="#fff" stroke="#000" stroke-width="1.6"/><path d="M12 15H32" stroke="#000" stroke-width="1"/></svg>'
  };
  var STAIR = { k: 'stairs', n: 'Stairs', w: 3.5, d: 12, c: '#ffffff', stair: 1 };   // 15 risers at 10 in treads need about 11.7 ft of run
  ICON.stairs = '<svg width="44" height="30" viewBox="0 0 44 30" aria-hidden="true"><path d="M4 26H12V20H20V14H28V8H36V4" fill="none" stroke="#000" stroke-width="2"/><path d="M36 4V26H4" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="2 2"/></svg>';
  function areaAll() { var a = 0; allFloors().forEach(function (f) { f.rooms.forEach(function (r) { a += r.w * r.d; }); }); return a; }
  function limitHit(extra) {
    if (!P.limit || areaAll() + extra <= P.limit + 1e-6) return false;
    msg((P.limitLabel || 'This project') + ' are limited to ' + P.limit.toLocaleString() + ' sq ft. For bigger homes, shop ready plans or use the Showroom.'); return true;
  }
  function typeOf(k) { return TYPES.concat(COMP, [STAIR]).filter(function (t) { return t.k === k; })[0]; }
  function compOf(k) { return COMP.filter(function (t) { return t.k === k; })[0]; }

  /* ---------- markup ---------- */
  root.innerHTML =
    '<div class="bm-wrap"><aside class="bm-side" aria-label="Floors and toolbox">' +
    '<div class="bm-sl">Floors</div><div class="bm-fl" id="bmFloors" role="tablist" aria-label="Floors"></div>' +
    '<div class="bm-fa"><button type="button" class="skb" id="bmFAdd">Add floor</button><button type="button" class="skb" id="bmFCopy">Copy floor up</button><button type="button" class="skb" id="bmFDel">Remove floor</button></div>' +
    '<div class="bm-sl">Rooms and openings</div>' +
    '<div class="bm-pal" id="bmPal" role="group" aria-label="Rooms you can add">' + TYPES.map(function (t) {
      var sw = Math.max(10, Math.min(44, t.w * 2.8)), sh = Math.max(10, Math.min(30, t.d * 2.8));
      return '<button type="button" class="bm-t" data-k="' + t.k + '" aria-label="Add ' + t.n + '"><span class="bm-sw"><i style="width:' + sw + 'px;height:' + sh + 'px;background:' + t.c + '"></i></span><b>' + t.n + '</b><small>' + t.w + ' × ' + t.d + ' ft</small></button>';
    }).join('') + COMP.map(function (t) {
      return '<button type="button" class="bm-t bm-c" data-k="' + t.k + '" aria-label="Add a ' + t.n.toLowerCase() + ' to a wall"><span class="bm-sw">' + ICON[t.k] + '</span><b>' + t.n + '</b><small>' + t.w + ' ft wide</small></button>';
    }).join('') + '<button type="button" class="bm-t bm-c" data-k="stairs" aria-label="Add a staircase. The floor above gets an opening the same size."><span class="bm-sw">' + ICON.stairs + '</span><b>Stairs</b><small>3.5 × 12 ft</small></button></div></aside><div class="bm-main" id="bmMain">' +
    '<div class="bm-views" role="tablist" aria-label="Plan view"><button type="button" role="tab" class="on" id="bmV2" aria-selected="true">2D plan</button><button type="button" role="tab" id="bmView" aria-selected="false" disabled>3D view</button></div>' +
    '<div class="bm-stage" id="bmStage"><svg id="bmSvg" viewBox="0 0 ' + CW + ' ' + CH + '" role="group" aria-label="Your plan. Drag rooms to attach them to each other.">' +
    '<defs><pattern id="bmHatch" width=".9" height=".9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2=".9" stroke="#000" stroke-width=".07"/></pattern><pattern id="bmG" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="rgba(46,106,142,.13)" stroke-width=".04"/></pattern>' +
    '<pattern id="bmG5" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="rgba(46,106,142,.26)" stroke-width=".06"/></pattern></defs>' +
    '<rect width="' + CW + '" height="' + CH + '" fill="#fff"/><rect width="' + CW + '" height="' + CH + '" fill="url(#bmG)"/><rect width="' + CW + '" height="' + CH + '" fill="url(#bmG5)"/><g id="bmRooms"></g></svg>' +
    '<div id="bm3" class="bm-3" hidden role="img" aria-label="Your plan in 3D. Drag to turn it."></div><p class="bm-empty" id="bmEmpty">Pick a room above to start.<br>Rooms snap together when they touch.</p></div>' +
    '<div class="bm-edit"><div class="bm-sel" id="bmSelName">No room selected</div>' +
    '<label>Width <input id="bmW" type="number" min="' + MIN + '" max="' + MAX + '" step="0.5" disabled> ft</label>' +
    '<label>Depth <input id="bmD" type="number" min="' + MIN + '" max="' + MAX + '" step="0.5" disabled> ft</label>' +
    '<label>Space <select id="bmKind" disabled><option value="room">Room</option><option value="void">Open to below (double height)</option><option value="balcony">Balcony</option><option value="courtyard">Courtyard or shaft</option></select></label>' +
    '<button type="button" class="skb" id="bmRot" disabled>Rotate</button><button type="button" class="skb" id="bmDel" disabled>Remove</button></div>' +
    '<div class="bm-foot"><span class="bm-tot" id="bmTot">No rooms yet</span><span class="bm-msg" id="bmMsg" role="status"></span>' +
    '<span class="bm-act"><button type="button" class="skb" id="bmClear" disabled>Clear</button><button type="button" class="btn" id="bmReq" disabled>Request this plan</button></span></div></div></div>';

  function $(s) { return root.querySelector(s); }
  var svg = $('#bmSvg'), layer = $('#bmRooms'), stage = $('#bmStage'), pal = $('#bmPal'), empty = $('#bmEmpty'),
    inW = $('#bmW'), inD = $('#bmD'), btnRot = $('#bmRot'), btnDel = $('#bmDel'), btnClr = $('#bmClear'), btnReq = $('#bmReq'), selName = $('#bmSelName'), tot = $('#bmTot'), msgEl = $('#bmMsg'), s3 = $('#bm3'), btnView = $('#bmView'), inK = $('#bmKind'), btn2d = $('#bmV2'), floorsEl = $('#bmFloors'), btnFAdd = $('#bmFAdd'), btnFCopy = $('#bmFCopy'), btnFDel = $('#bmFDel');

  function msg(t) { msgEl.textContent = t; clearTimeout(msgT); msgT = setTimeout(function () { msgEl.textContent = ''; }, 3600); }
  function pt(e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; }

  /* ---------- geometry: overlap, attaching, finding a free spot ---------- */
  function hit(a, b) { return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.d - EPS && a.y + a.d > b.y + EPS; }
  function free(c, ignore) {
    if (c.x < -EPS || c.y < -EPS || c.x + c.w > CW + EPS || c.y + c.d > CH + EPS) return false;
    for (var i = 0; i < rooms.length; i++) if (rooms[i].id !== ignore && hit(c, rooms[i])) return false;
    return true;
  }
  function contact(c, ignore) {                                              // how much of this rectangle's edge touches other rooms
    var s = 0;
    rooms.forEach(function (o) {
      if (o.id === ignore) return;
      var oy = Math.min(c.y + c.d, o.y + o.d) - Math.max(c.y, o.y), ox = Math.min(c.x + c.w, o.x + o.w) - Math.max(c.x, o.x);
      if ((Math.abs(c.x + c.w - o.x) < .01 || Math.abs(o.x + o.w - c.x) < .01) && oy > 0) s += oy;
      if ((Math.abs(c.y + c.d - o.y) < .01 || Math.abs(o.y + o.d - c.y) < .01) && ox > 0) s += ox;
    });
    return s;
  }
  function snapPos(c, ignore) {                                              // snap to the 1 ft grid, then flush to nearby room edges
    var ax = Math.round(c.x), ay = Math.round(c.y), bx = SNAP + 1, by = SNAP + 1;
    rooms.forEach(function (o) {
      if (o.id === ignore) return;
      [o.x + o.w, o.x - c.w, o.x, o.x + o.w - c.w].forEach(function (v) { var dd = Math.abs(v - c.x); if (dd <= SNAP && dd < bx) { bx = dd; ax = v; } });
      [o.y + o.d, o.y - c.d, o.y, o.y + o.d - c.d].forEach(function (v) { var dd = Math.abs(v - c.y); if (dd <= SNAP && dd < by) { by = dd; ay = v; } });
    });
    return { x: Math.max(0, Math.min(CW - c.w, ax)), y: Math.max(0, Math.min(CH - c.d, ay)) };
  }
  var MAG = 4;                                                               // how far (ft) a room feels the pull of another room's edge
  function magnet(c, id) {                                                   // the place where this room would click onto its neighbours, if one is close enough
    var best = null, bd = MAG, raw = { x: c.x, y: c.y };
    function tryC(x, y) {
      x = Math.max(0, Math.min(CW - c.w, x)); y = Math.max(0, Math.min(CH - c.d, y));
      var cand = { x: x, y: y, w: c.w, d: c.d }, dd = Math.hypot(x - raw.x, y - raw.y);
      if (dd >= bd || !free(cand, id) || contact(cand, id) <= 0) return;
      bd = dd; best = cand;
    }
    var rx = Math.round(raw.x * 2) / 2, ry = Math.round(raw.y * 2) / 2;
    rooms.forEach(function (o) {
      if (o.id === id) return;
      [o.x + o.w, o.x - c.w].forEach(function (x) { [ry, o.y, o.y + o.d - c.d, o.y + (o.d - c.d) / 2].forEach(function (y) { tryC(x, y); }); });
      [o.y + o.d, o.y - c.d].forEach(function (y) { [rx, o.x, o.x + o.w - c.w, o.x + (o.w - c.w) / 2].forEach(function (x) { tryC(x, y); }); });
    });
    if (best) { best.attached = true; return best; }
    return { x: Math.max(0, Math.min(CW - c.w, Math.round(raw.x))), y: Math.max(0, Math.min(CH - c.d, Math.round(raw.y))), attached: false };
  }
  function findSpot(w, d, prefer, ignore) {                                  // the free place that touches the most walls, near where the visitor wants it
    var others = rooms.filter(function (r) { return r.id !== ignore; });
    if (!others.length) return { x: Math.round((CW - w) / 2 * 2) / 2, y: Math.round((CH - d) / 2 * 2) / 2 };
    var pc = prefer;
    if (!pc) { var sx = 0, sy = 0, sa = 0; others.forEach(function (o) { var a = o.w * o.d; sx += (o.x + o.w / 2) * a; sy += (o.y + o.d / 2) * a; sa += a; }); pc = { x: sx / sa, y: sy / sa }; }
    var cand = [];
    others.forEach(function (o) {
      [[o.x + o.w, o.y], [o.x + o.w, o.y + o.d - d], [o.x - w, o.y], [o.x - w, o.y + o.d - d], [o.x, o.y + o.d], [o.x + o.w - w, o.y + o.d], [o.x, o.y - d], [o.x + o.w - w, o.y - d]]
        .forEach(function (p) { cand.push({ x: p[0], y: p[1], w: w, d: d }); });
    });
    var best = null;
    cand.forEach(function (c) {
      if (!free(c, ignore)) return;
      var s = contact(c, ignore) * 2 - Math.hypot(c.x + w / 2 - pc.x, c.y + d / 2 - pc.y) * .35;
      if (!best || s > best.s) best = { s: s, x: c.x, y: c.y };
    });
    if (best) return best;
    for (var yy = 0; yy <= CH - d + EPS; yy++) for (var xx = 0; xx <= CW - w + EPS; xx++) {      // last resort: any free gap on the canvas
      var c2 = { x: xx, y: yy, w: w, d: d };
      if (free(c2, ignore)) { var s2 = -Math.hypot(xx + w / 2 - pc.x, yy + d / 2 - pc.y); if (!best || s2 > best.s) best = { s: s2, x: xx, y: yy }; }
    }
    return best;
  }

  /* ---------- motion: rooms glide to where they snap, and press into place when they stick ---------- */
  var seams = document.createElementNS(NS, 'g'); seams.setAttribute('pointer-events', 'none'); svg.appendChild(seams);
  var envG = document.createElementNS(NS, 'g'), underG = document.createElementNS(NS, 'g'); envG.setAttribute('pointer-events', 'none'); underG.setAttribute('pointer-events', 'none');
  svg.insertBefore(envG, layer); svg.insertBefore(underG, layer);
  var openG = document.createElementNS(NS, 'g'), stLayer = document.createElementNS(NS, 'g'); openG.setAttribute('pointer-events', 'none');
  svg.appendChild(openG); svg.appendChild(stLayer);
  function drawUnder() {                                                     // the floor below, as a faint dashed outline to line things up
    if (P.cur < 1) { underG.innerHTML = ''; openG.innerHTML = ''; return; }
    underG.innerHTML = P.floors[P.cur - 1].rooms.map(function (r) { return '<rect class="bm-under" x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.d + '"/>'; }).join('');
    openG.innerHTML = (P.floors[P.cur - 1].stairs || []).map(function (s) {      // the stairs below come up through this floor: an opening of the same size
      return '<g class="bm-open"><rect x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.d + '"/><text x="' + (s.x + s.w / 2) + '" y="' + (s.y + s.d / 2) + '" text-anchor="middle">Stair opening</text></g>';
    }).join('');
  }
  function envelope(w, d) {                                                  // buildable area on the lot, drawn when it fits the canvas
    if (!(w > 0 && d > 0) || w > CW || d > CH) { envG.innerHTML = ''; return; }
    envG.innerHTML = '<rect class="bm-env" x="' + (CW - w) / 2 + '" y="' + (CH - d) / 2 + '" width="' + w + '" height="' + d + '"/>';
  }
  var gliding = false, magG = document.createElementNS(NS, 'g'); magG.setAttribute('pointer-events', 'none'); svg.appendChild(magG);
  var wallsG = document.createElementNS(NS, 'g'), liqG = document.createElementNS(NS, 'g'), liq = null;
  wallsG.setAttribute('pointer-events', 'none'); liqG.setAttribute('pointer-events', 'none'); svg.insertBefore(wallsG, seams); svg.appendChild(liqG);
  function neigh(r, s) {                                                     // the rooms this room touches when it sits at s, and along which stretch
    var out = [];
    rooms.forEach(function (o) {
      if (o.id === r.id) return;
      var oy0 = Math.max(s.y, o.y), oy1 = Math.min(s.y + r.d, o.y + o.d), ox0 = Math.max(s.x, o.x), ox1 = Math.min(s.x + r.w, o.x + o.w);
      if (oy1 - oy0 > .5) { if (Math.abs(s.x - (o.x + o.w)) < .01) out.push({ o: o, v: true, side: 'L', a: oy0, b: oy1, edge: o.x + o.w }); if (Math.abs(s.x + r.w - o.x) < .01) out.push({ o: o, v: true, side: 'R', a: oy0, b: oy1, edge: o.x }); }
      if (ox1 - ox0 > .5) { if (Math.abs(s.y - (o.y + o.d)) < .01) out.push({ o: o, v: false, side: 'T', a: ox0, b: ox1, edge: o.y + o.d }); if (Math.abs(s.y + r.d - o.y) < .01) out.push({ o: o, v: false, side: 'B', a: ox0, b: ox1, edge: o.y }); }
    });
    return out;
  }
  function drawLiquid() {                                                    // two walls pulled toward each other stretch into a liquid bridge that thins as they part
    liqG.innerHTML = ''; if (!liq) return; var r = liq.r, e = els[r.id], d = ''; if (!e) return;
    liq.nbs.forEach(function (n) {
      var gap, dir, a = n.a, b = n.b;
      if (n.v) { gap = n.side === 'L' ? e.v.x - n.edge : n.edge - (e.v.x + r.w); dir = n.side === 'L' ? 1 : -1; var va = Math.max(e.v.y, n.o.y), vb = Math.min(e.v.y + r.d, n.o.y + n.o.d); if (vb - va > .5) { a = va; b = vb; } }
      else { gap = n.side === 'T' ? e.v.y - n.edge : n.edge - (e.v.y + r.d); dir = n.side === 'T' ? 1 : -1; var ha = Math.max(e.v.x, n.o.x), hb = Math.min(e.v.x + r.w, n.o.x + n.o.w); if (hb - ha > .5) { a = ha; b = hb; } }
      if (gap < .06 || gap > MAG + 3) return;
      var pinch = (b - a) / 2 * Math.min(.95, gap / MAG);
      function P(u, w) { return n.v ? (n.edge + dir * w).toFixed(2) + ' ' + u.toFixed(2) : u.toFixed(2) + ' ' + (n.edge + dir * w).toFixed(2); }
      d += 'M' + P(a, 0) + 'L' + P(b, 0) + 'C' + P(b - pinch * .9, gap * .35) + ',' + P(b - pinch * .9, gap * .65) + ',' + P(b, gap) + 'L' + P(a, gap) + 'C' + P(a + pinch * .9, gap * .65) + ',' + P(a + pinch * .9, gap * .35) + ',' + P(a, 0) + 'Z';
    });
    if (d) liqG.innerHTML = '<path class="bm-liq" d="' + d + '"/>';
  }
  function liquidOn(r, s) { if (!s.attached) { liq = null; liqG.innerHTML = ''; return; } liq = { r: r, nbs: neigh(r, s) }; drawLiquid(); }
  function liquidOff() { liq = null; liqG.innerHTML = ''; }
  function refreshWalls() {                                                  // where two rooms share a wall, one thick wall instead of two thin lines
    var h = '', skip = 0, n = rooms.length, i, j;
    if (drag) { var de = els[drag.id], dr = get(drag.id); if (de && dr && (Math.abs(de.v.x - dr.x) > .05 || Math.abs(de.v.y - dr.y) > .05)) skip = drag.id; }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var a = rooms[i], b = rooms[j]; if (a.id === skip || b.id === skip) continue;
      var oy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y), ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x0 = Math.max(a.x, b.x);
      if (oy > .01) [a.x + a.w, b.x + b.w].forEach(function (x, k) { var other = k ? a.x : b.x; if (Math.abs(x - other) < .01) h += '<rect class="bm-wall" x="' + (x - TH / 2) + '" y="' + y0 + '" width="' + TH + '" height="' + oy + '"/>'; });
      if (ox > .01) [a.y + a.d, b.y + b.d].forEach(function (y, k) { var other = k ? a.y : b.y; if (Math.abs(y - other) < .01) h += '<rect class="bm-wall" x="' + x0 + '" y="' + (y - TH / 2) + '" width="' + ox + '" height="' + TH + '"/>'; });
    }
    wallsG.innerHTML = h;
  }
  function fuse(r) {                                                         // at the moment of joining, the bridge swells and settles into the wall
    if (RM || !G) return;
    neigh(r, r).forEach(function (n) {
      var el = document.createElementNS(NS, 'rect'); el.setAttribute('class', 'bm-fuse'); liqG.appendChild(el);
      var o = { t: TH * 3 };
      function set() { if (n.v) { el.setAttribute('x', n.edge - o.t / 2); el.setAttribute('y', n.a); el.setAttribute('width', o.t); el.setAttribute('height', n.b - n.a); } else { el.setAttribute('x', n.a); el.setAttribute('y', n.edge - o.t / 2); el.setAttribute('width', n.b - n.a); el.setAttribute('height', o.t); } el.setAttribute('rx', Math.min(o.t / 2, .6)); }
      set(); G.to(o, { t: TH, duration: .7, ease: 'elastic.out(1,.45)', onUpdate: set, onComplete: function () { if (el.parentNode) el.parentNode.removeChild(el); } });
    });
  }
  function showMag(r, s) {
    magG.innerHTML = '';
    if (!s.attached) return;
    seamsOf({ id: r.id, x: s.x, y: s.y, w: r.w, d: r.d }).forEach(function (q) { var l = document.createElementNS(NS, 'line'); l.setAttribute('class', 'bm-mag'); l.setAttribute('x1', q[0]); l.setAttribute('y1', q[1]); l.setAttribute('x2', q[2]); l.setAttribute('y2', q[3]); magG.appendChild(l); });
  }
  function glide(r) {                                                        // ease the drawn room toward its snapped position
    var e = els[r.id]; if (!e) return;
    if (RM || !G) { e.v.x = r.x; e.v.y = r.y; paint(r, r); return; }
    if (gliding) return; gliding = true;
    (function step() {
      var busy = false;
      rooms.forEach(function (q) {
        var x = els[q.id]; if (!x) return;
        var dx = q.x - x.v.x, dy = q.y - x.v.y; x.vx = x.vx || 0; x.vy = x.vy || 0;
        if (Math.abs(dx) < .02 && Math.abs(dy) < .02 && Math.abs(x.vx) < .02 && Math.abs(x.vy) < .02) { if (dx || dy || x.vx || x.vy) { x.v.x = q.x; x.v.y = q.y; x.vx = x.vy = 0; paint(q, { x: q.x, y: q.y, w: q.w, d: q.d }); } return; }
        var ka = liq ? .075 : .16, kd = liq ? .72 : .6;                         // slower while the bridge stretches, so you can see it
        x.vx = (x.vx + dx * ka) * kd; x.vy = (x.vy + dy * ka) * kd;           // pulled toward the target, with some give, like a magnet
        x.v.x += x.vx; x.v.y += x.vy; busy = true; paint(q, { x: x.v.x, y: x.v.y, w: q.w, d: q.d });
      });
      if (liq) drawLiquid();
      if (busy) requestAnimationFrame(step); else { gliding = false; if (liq && !drag) liquidOff(); refreshWalls(); }
    })();
  }
  function seamsOf(r) {                                                      // the edges this room now shares with its neighbours
    var out = [];
    rooms.forEach(function (o) {
      if (o.id === r.id) return;
      var oy0 = Math.max(r.y, o.y), oy1 = Math.min(r.y + r.d, o.y + o.d), ox0 = Math.max(r.x, o.x), ox1 = Math.min(r.x + r.w, o.x + o.w);
      if (oy1 - oy0 > .01) { if (Math.abs(r.x + r.w - o.x) < .01) out.push([o.x, oy0, o.x, oy1]); if (Math.abs(o.x + o.w - r.x) < .01) out.push([r.x, oy0, r.x, oy1]); }
      if (ox1 - ox0 > .01) { if (Math.abs(r.y + r.d - o.y) < .01) out.push([ox0, o.y, ox1, o.y]); if (Math.abs(o.y + o.d - r.y) < .01) out.push([ox0, r.y, ox1, r.y]); }
    });
    return out;
  }
  function stick(r) {                                                        // press the room in, and flash the joint
    var e = els[r.id], sm = seamsOf(r); if (!e || !sm.length || RM || !G) return;
    G.killTweensOf(e); e.s = 1.035;
    G.to(e, { s: 1, duration: .5, ease: 'elastic.out(1.1,.45)', onUpdate: function () { paint(r, { x: e.v.x, y: e.v.y, w: r.w, d: r.d }); }, onComplete: function () { paint(r, { x: r.x, y: r.y, w: r.w, d: r.d }); } });
    fuse(r);
  }

  /* ---------- 3D view: the same rooms, raised into a cut-away model you can turn ---------- */
  var V = { on: false, yaw: .62, pitch: 90, mode: 'cut', elev: null }, WALL = 9, LOW = 1.2, FH = 9.6, TH = .5, raf3 = 0;
  function applyCfg() { var c = P.cfg; WALL = c.wall; FH = c.wall + c.slab; TH = c.thick; COMP[0].h = c.doorH; COMP[1].sill = c.sill; COMP[1].h = c.winH; }
  applyCfg();
  var LINES = { lap: ['h', .75], batten: ['v', 1.2], brick: ['h', .5], metal: ['v', 1.6] };
  var ROOFC = { shingle: 0x4a4a4a, metal: 0xc4c4c4, tile: 0x8c8c8c };            // greys only
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); }); return 'rgb(' + c.join(',') + ')'; }
  function sched3() { if (!V.on || raf3) return; raf3 = requestAnimationFrame(function () { raf3 = 0; build3(); render3(); }); }
  function flr(i) { if (i === P.cur) return { rooms: rooms, ops: ops, stairs: stairs }; var f = P.floors[i]; if (!f.stairs) f.stairs = []; return f; }
  function allFloors() { var o = []; for (var i = 0; i < P.floors.length; i++) o.push(flr(i)); return o; }
  function bbox(list) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; list.forEach(function (r) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.d); }); return list.length ? { x0: x0, y0: y0, x1: x1, y1: y1 } : null; }
  function wallSegs(r, e, rs, ext) {                                         // the stretches of one room edge to build: outside walls, plus each shared wall once
    var A = e[0], B = e[1], horiz = A[1] === B[1], lo = horiz ? Math.min(A[0], B[0]) : Math.min(A[1], B[1]), hi = horiz ? Math.max(A[0], B[0]) : Math.max(A[1], B[1]), fixed = horiz ? A[1] : A[0], cov = [];
    rs.forEach(function (o) {
      if (o === r) return;
      var on = horiz ? (e[3] < 0 ? Math.abs(o.y + o.d - fixed) < .01 : Math.abs(o.y - fixed) < .01) : (e[2] < 0 ? Math.abs(o.x + o.w - fixed) < .01 : Math.abs(o.x - fixed) < .01);
      if (!on) return;
      var s = Math.max(lo, horiz ? o.x : o.y), f = Math.min(hi, horiz ? o.x + o.w : o.y + o.d); if (f - s > .01) cov.push([s, f, o.id < r.id]);
    });
    cov.sort(function (p, q) { return p[0] - q[0]; });
    var out = [], cur = lo;
    cov.forEach(function (c) { if (c[0] > cur + .01) out.push({ a: cur, b: c[0], shared: false }); if (!ext && !c[2]) out.push({ a: Math.max(c[0], cur), b: c[1], shared: true }); cur = Math.max(cur, c[1]); });
    if (hi > cur + .01) out.push({ a: cur, b: hi, shared: false });
    return out.map(function (s) { return { horiz: horiz, c: fixed, u0: s.a, u1: s.b, shared: s.shared, nx: e[2], ny: e[3] }; });
  }
  /* ---- the 3D model: three.js (self-hosted), white faces with black edges, cut-away walls, doors, windows and a roof ---- */
  var T3 = null, R3 = null;
  function load3(cb) {
    if (window.THREE) { cb(); return; }
    var s = document.createElement('script'); s.src = 'assets/vendor/three.min.js'; s.onload = cb; s.onerror = function () { msg('The 3D view could not load. Check your connection and try again.'); };
    document.head.appendChild(s);
  }
  function init3() {
    if (R3) return true; if (!window.THREE) return false; T3 = window.THREE;
    var r; try { r = new T3.WebGLRenderer({ antialias: true, alpha: false }); } catch (e) { msg('Your browser could not start the 3D view.'); return false; }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setClearColor(0xf7f8f9, 1); r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap;
    s3.innerHTML = ''; s3.appendChild(r.domElement); r.domElement.style.display = 'block'; r.domElement.style.width = '100%'; r.domElement.style.height = '100%';
    var lb = document.createElement('div'); lb.className = 'bm-lbls'; s3.appendChild(lb);
    var scene = new T3.Scene(), cam = new T3.OrthographicCamera(-10, 10, 10, -10, .1, 2000);
    scene.add(new T3.AmbientLight(0xffffff, .64));
    var sun = new T3.DirectionalLight(0xffffff, .5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; scene.add(sun); scene.add(sun.target);
    var ground = new T3.Mesh(new T3.PlaneGeometry(1400, 1400), new T3.ShadowMaterial({ opacity: .22 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.82; ground.receiveShadow = true; scene.add(ground);
    function lam(c) { return new T3.MeshLambertMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); }
    R3 = { r: r, scene: scene, cam: cam, sun: sun, lb: lb, model: null, walls: [], floors: [], scaled: [], rooms: [], lblEls: [], c: { x: 0, z: 0 }, rad: 20, totalH: 10, w: 0, h: 0,
      m: { wall: lam(0xffffff), slab: lam(0xf0f0f0), door: lam(0x7a7a7a), glass: new T3.MeshBasicMaterial({ color: 0x9a9a9a, transparent: true, opacity: .85, depthWrite: false }), line: new T3.LineBasicMaterial({ color: 0x0b0b0b }), faint: new T3.LineBasicMaterial({ color: 0x8a8a8a }),
        roof: { shingle: lam(ROOFC.shingle), metal: lam(ROOFC.metal), tile: lam(ROOFC.tile) } } };
    ['shingle', 'metal', 'tile'].forEach(function (k) { R3.m.roof[k].side = T3.DoubleSide; });
    return true;
  }
  function subRects(rc, holes) {                                            // a rectangle with openings cut out of it, as the rectangles that are left
    var out = [rc];
    holes.forEach(function (h) {
      var next = [];
      out.forEach(function (q) {
        var ix0 = Math.max(q.x0, h.x), ix1 = Math.min(q.x1, h.x + h.w), iy0 = Math.max(q.y0, h.y), iy1 = Math.min(q.y1, h.y + h.d);
        if (ix1 <= ix0 + 1e-6 || iy1 <= iy0 + 1e-6) { next.push(q); return; }
        if (iy0 > q.y0) next.push({ x0: q.x0, x1: q.x1, y0: q.y0, y1: iy0 });
        if (iy1 < q.y1) next.push({ x0: q.x0, x1: q.x1, y0: iy1, y1: q.y1 });
        if (ix0 > q.x0) next.push({ x0: q.x0, x1: ix0, y0: iy0, y1: iy1 });
        if (ix1 < q.x1) next.push({ x0: ix1, x1: q.x1, y0: iy0, y1: iy1 });
      });
      out = next;
    });
    return out;
  }
  function box(parent, x0, x1, y0, y1, z0, z1, mat, cast) {                  // a box in plan feet: x and y across the plan, z up
    var w = x1 - x0, d = y1 - y0, h = z1 - z0; if (w < .005 || d < .005 || h < .005) return null;
    var g = new T3.BoxGeometry(w, h, d), m = new T3.Mesh(g, mat); m.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
    m.castShadow = cast !== false; m.receiveShadow = true; parent.add(m); m.add(new T3.LineSegments(new T3.EdgesGeometry(g), R3.m.line)); return m;
  }
  function addWall(parent, sg, H, cuts) {                                    // one stretch of wall, with real openings for doors and windows
    var horiz = sg.horiz, c = sg.c, e0 = horiz ? TH / 2 : 0, M = R3.m;
    function part(u0, u1, z0, z1, mat) { if (u1 - u0 < .005 || z1 - z0 < .005) return; if (horiz) box(parent, u0, u1, c - TH / 2, c + TH / 2, z0, z1, mat); else box(parent, c - TH / 2, c + TH / 2, u0, u1, z0, z1, mat); }
    var cur = sg.u0 - e0; cuts.sort(function (p, q) { return p.lo - q.lo; });
    cuts.forEach(function (o) {
      var lo = Math.max(sg.u0, o.lo), hi = Math.min(sg.u1, o.hi), z0 = o.sill, z1 = Math.min(o.sill + o.h, H);
      part(cur, lo, 0, H, M.wall);
      if (z0 > .01) part(lo, hi, 0, Math.min(z0, H), M.wall);
      if (z1 < H - .01) part(lo, hi, z1, H, M.wall);
      if (z1 > z0 + .05) { var th = o.k === 'door' ? .14 : .08, m = o.k === 'door' ? M.door : M.glass; if (horiz) box(parent, lo, hi, c - th / 2, c + th / 2, z0, z1, m, false); else box(parent, c - th / 2, c + th / 2, lo, hi, z0, z1, m, false); }
      cur = Math.max(cur, hi);
    });
    part(cur, sg.u1 + e0, 0, H, M.wall);
  }
  function opsOn(os, rs, sg) {
    var out = [];
    os.forEach(function (op) {
      var orr = null; rs.forEach(function (q) { if (q.id === op.rid) orr = q; }); if (!orr) return;
      var q = geo(orr, op); if ((q.tx !== 0) !== sg.horiz) return;
      var on = sg.horiz ? Math.abs(q.cy - sg.c) < .05 && q.cx >= sg.u0 - .05 && q.cx <= sg.u1 + .05 : Math.abs(q.cx - sg.c) < .05 && q.cy >= sg.u0 - .05 && q.cy <= sg.u1 + .05;
      if (!on) return; var cc = sg.horiz ? q.cx : q.cy, c = compOf(op.k); out.push({ lo: cc - op.w / 2, hi: cc + op.w / 2, sill: c.sill, h: c.h, k: op.k });
    });
    return out;
  }
  function sidingLines(sg, H) {                                              // siding, board and batten, brick or panel seams on the outside face, in grey
    var st = LINES[P.facade.style]; if (!st || H < 1) return null;
    var off = TH / 2 + .02, ox = sg.horiz ? 0 : sg.nx * off, oy = sg.horiz ? sg.ny * off : 0, pts = [], z, u;
    function pt(uu, zz) { return sg.horiz ? [uu, zz, sg.c + oy] : [sg.c + ox, zz, uu]; }
    if (st[0] === 'h') { for (z = st[1]; z < H - .05; z += st[1]) pts.push(pt(sg.u0, z), pt(sg.u1, z)); }
    else { for (u = sg.u0 + st[1]; u < sg.u1 - .05; u += st[1]) pts.push(pt(u, 0), pt(u, H)); }
    if (!pts.length) return null;
    var arr = []; pts.forEach(function (q) { arr.push(q[0], q[1], q[2]); });
    var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(arr, 3)); return new T3.LineSegments(g, R3.m.faint);
  }
  function build3() {
    if (!R3) return;
    var ext = V.mode === 'ext', fls = allFloors(), nf = fls.length, M = R3.m;
    if (R3.model) { R3.scene.remove(R3.model); R3.model.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    var model = new T3.Group(); R3.scene.add(model); R3.model = model; R3.walls = []; R3.floors = []; R3.scaled = []; R3.rooms = [];
    var every = []; fls.forEach(function (f) { every = every.concat(f.rooms); });
    var bb = bbox(every), topIdx = -1; fls.forEach(function (f, i) { if (f.rooms.length) topIdx = i; });
    fls.forEach(function (fl, f) {
      var fg = new T3.Group(); model.add(fg); R3.floors.push({ g: fg, f: f });
      var rs = fl.rooms, os = fl.ops, capG = new T3.Group(); fg.add(capG); R3.scaled.push(capG);
      var stg = new T3.Group(); fg.add(stg); R3.scaled.push(stg);
      (fl.stairs || []).forEach(function (s) {                               // steps from this floor up to the next
        var vert = s.dir === 'n' || s.dir === 's', run = vert ? s.d : s.w, n = Math.max(3, Math.round(run / .9)), tr = run / n, rise = FH / n;
        for (var i = 1; i <= n; i++) {
          var a0 = (i - 1) * tr, a1 = i * tr, x0, x1, y0, y1;
          if (s.dir === 'n') { x0 = s.x; x1 = s.x + s.w; y0 = s.y + s.d - a1; y1 = s.y + s.d - a0; }
          else if (s.dir === 's') { x0 = s.x; x1 = s.x + s.w; y0 = s.y + a0; y1 = s.y + a1; }
          else if (s.dir === 'e') { y0 = s.y; y1 = s.y + s.d; x0 = s.x + a0; x1 = s.x + a1; }
          else { y0 = s.y; y1 = s.y + s.d; x0 = s.x + s.w - a1; x1 = s.x + s.w - a0; }
          box(stg, x0, x1, y0, y1, 0, i * rise, M.wall);
        }
      });
      rs.forEach(function (r) {
        var ex = f === 0 ? .6 : 0, th = f === 0 ? .8 : FH - WALL;            // the base slab sticks out past the walls, like a plinth
        if (r.kind !== 'void' && r.kind !== 'courtyard') subRects({ x0: r.x - ex, x1: r.x + r.w + ex, y0: r.y - ex, y1: r.y + r.d + ex }, f > 0 ? (fls[f - 1].stairs || []) : []).forEach(function (q) { box(fg, q.x0, q.x1, q.y0, q.y1, -th, 0, M.slab); });   // no floor over a void or a courtyard; the stairs below come up through here
        var Hh = r.kind === 'balcony' ? 3.5 : (ext && f === topIdx ? WALL - (P.cfg.pitch / 12) * TH / 2 - .01 : WALL);   // a balcony has a guard rail, not walls; under the roof the wall top stops at the roof surface
        if (!ext) R3.rooms.push({ n: r.n, x: r.x + r.w / 2, y: r.y + r.d / 2, f: f, w: r.w });
        if (ext && f < topIdx && r.kind !== 'courtyard' && r.kind !== 'balcony') box(capG, r.x - .3, r.x + r.w + .3, r.y - .3, r.y + r.d + .3, WALL, WALL + .35, M.slab);
        var A = [r.x, r.y], B = [r.x + r.w, r.y], C = [r.x + r.w, r.y + r.d], D = [r.x, r.y + r.d];
        [[A, B, 0, -1], [B, C, 1, 0], [C, D, 0, 1], [D, A, -1, 0]].forEach(function (e) {
          wallSegs(r, e, rs, ext).forEach(function (sg) {
            var cuts = opsOn(os, rs, sg), full = new T3.Group(), low = null; addWall(full, sg, Hh, cuts); fg.add(full); R3.scaled.push(full);
            if (ext) { var ln = sidingLines(sg, Hh); if (ln) full.add(ln); }
            else { low = new T3.Group(); addWall(low, sg, Math.min(LOW, Hh), cuts); fg.add(low); R3.scaled.push(low); }
            R3.walls.push({ full: full, low: low, nx: sg.nx, ny: sg.ny });
          });
        });
      });
    });
    var roofMax = 0; R3.roofRes = null;
    if (ext && topIdx > -1 && window.UBCGeom) {                              // the roof over every mass of the building, from exact plane intersections
      var rp = window.UBCGeom.roofPlan(floorsData(), P.cfg, P.roof.type), rg = new T3.Group(); model.add(rg); R3.scaled.push(rg); R3.roofRes = rp;
      rp.faces.forEach(function (fc) {
        var pos = [], edge = [], i; fc.pts.forEach(function (q) { roofMax = Math.max(roofMax, q[2]); });
        for (i = 1; i < fc.pts.length - 1; i++) [fc.pts[0], fc.pts[i], fc.pts[i + 1]].forEach(function (q) { pos.push(q[0], q[2], q[1]); });
        var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
        var m = new T3.Mesh(g, fc.kind === 'gable' ? M.wall : (M.roof[P.roof.mat] || M.roof.shingle)); m.castShadow = true; m.receiveShadow = true; rg.add(m);
        for (i = 0; i < fc.pts.length; i++) { var q0 = fc.pts[i], q1 = fc.pts[(i + 1) % fc.pts.length]; edge.push(q0[0], q0[2], q0[1], q1[0], q1[2], q1[1]); }
        var eg = new T3.BufferGeometry(); eg.setAttribute('position', new T3.Float32BufferAttribute(edge, 3)); rg.add(new T3.LineSegments(eg, M.line));
      });
    }
    R3.totalH = Math.max(nf * FH + (ext ? 2 : 0), roofMax) + (ext ? 1 : 0);
    if (bb) { R3.c = { x: (bb.x0 + bb.x1) / 2, z: (bb.y0 + bb.y1) / 2 }; R3.rad = Math.hypot(Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 2 + 1.5, R3.totalH / 2) * 1.02; }
    R3.lb.innerHTML = ''; R3.lblEls = R3.rooms.map(function (q) { var d = document.createElement('span'); d.className = 'bm-lbl'; d.textContent = q.n; R3.lb.appendChild(d); return d; });
  }
  function render3() {
    if (!R3 || !V.on || !R3.model) return;
    var w = s3.clientWidth, h = s3.clientHeight; if (!w || !h) return;
    if (R3.w !== w || R3.h !== h) { R3.r.setSize(w, h, false); R3.w = w; R3.h = h; }
    var ext = V.mode === 'ext', lift = Math.min(1, (90 - V.pitch) / (ext ? 25 : 35)), p = Math.min(V.pitch, 89.5) * Math.PI / 180;
    var dir = [Math.sin(V.yaw) * Math.cos(p), Math.sin(p), Math.cos(V.yaw) * Math.cos(p)];
    R3.floors.forEach(function (f) { f.g.position.y = f.f * FH * lift; });
    R3.scaled.forEach(function (g) { g.scale.y = Math.max(lift, .0001); });
    R3.walls.forEach(function (x) {                                          // walls that face the viewer are cut low so you can see in
      if (ext || !x.low) { x.full.visible = true; return; }
      var facing = x.nx * dir[0] + x.ny * dir[2] > .02; x.full.visible = !facing; x.low.visible = facing;
    });
    var tx = R3.c.x, ty = R3.totalH * lift * .4, tz = R3.c.z, cam = R3.cam, aspect = w / h, hh = R3.rad, hw = hh * aspect;
    if (hw < R3.rad) { hw = R3.rad; hh = hw / aspect; }
    cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.updateProjectionMatrix();
    cam.position.set(tx + dir[0] * 500, ty + dir[1] * 500, tz + dir[2] * 500); cam.lookAt(tx, ty, tz);
    R3.sun.position.set(tx - 70, ty + 130, tz + 90); R3.sun.target.position.set(tx, ty, tz);
    var sc = R3.sun.shadow.camera, sr = R3.rad * 1.6; sc.left = -sr; sc.right = sr; sc.top = sr; sc.bottom = -sr; sc.near = 1; sc.far = 700; sc.updateProjectionMatrix();
    R3.r.render(R3.scene, cam);
    var show = !ext && V.pitch > 14, v = new T3.Vector3();
    R3.lblEls.forEach(function (el, i) {
      var q = R3.rooms[i], on = show && q.f === P.cur; el.style.display = on ? '' : 'none'; if (!on) return;   // names of the floor you are on
      v.set(q.x, q.f * FH * lift + .05, q.y).project(cam); el.style.left = ((v.x * .5 + .5) * w) + 'px'; el.style.top = ((-v.y * .5 + .5) * h) + 'px';
    });
  }
  function draw3() { render3(); }
  function tweenView(pitch, yaw, dur) {
    if (G && !RM) { G.killTweensOf(V); G.to(V, { pitch: pitch, yaw: yaw, duration: dur || .9, ease: 'power3.inOut', onUpdate: draw3, onComplete: draw3 }); }
    else { V.pitch = pitch; V.yaw = yaw; draw3(); }
  }
  function set3(on) {
    if (on === V.on) return; V.on = on; setTimeout(function () { root.dispatchEvent(new CustomEvent('bmview', { detail: on })); }, 0); btnView.classList.toggle('on', on); btn2d.classList.toggle('on', !on); btnView.setAttribute('aria-selected', on ? 'true' : 'false'); btn2d.setAttribute('aria-selected', on ? 'false' : 'true');
    stage.classList.toggle('is3', on);
    if (on) { select(null); s3.removeAttribute('hidden'); V.pitch = 90; V.yaw = 0; empty.hidden = true; load3(function () { if (init3()) { build3(); render3(); } }); }
    else { empty.hidden = rooms.length > 0; }
    var to = on ? (V.mode === 'ext' ? { pitch: 40, yaw: .62 } : { pitch: 52, yaw: .62 }) : { pitch: 90, yaw: 0 };
    if (G && !RM) { G.killTweensOf(V); G.to(V, { pitch: to.pitch, yaw: to.yaw, duration: 1.1, ease: 'power3.inOut', onUpdate: draw3, onComplete: function () { if (!on) s3.setAttribute('hidden', ''); else draw3(); } }); }
    else { V.pitch = to.pitch; V.yaw = to.yaw; if (!on) s3.setAttribute('hidden', ''); else draw3(); }
  }
  function setExt(on) {                                                      // exterior mode: full walls, roof and wall style, with the elevation views
    V.elev = null;
    if (on) { V.mode = 'ext'; if (!V.on) set3(true); else { build3(); tweenView(40, .62, .9); } }
    else { V.mode = 'cut'; if (V.on) set3(false); else draw3(); }
  }
  function view(name) {                                                      // 3D, or a straight-on elevation from one side of the house
    if (!V.on) return;
    var yaws = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
    V.elev = name === '3d' ? null : name;
    if (name === '3d') tweenView(40, .62, .9); else tweenView(0, yaws[name], .9);
  }
  btnView.addEventListener('click', function () { set3(true); }); btn2d.addEventListener('click', function () { set3(false); });
  var turn = null;
  s3.addEventListener('pointerdown', function (e) { if (V.elev) return; turn = { x: e.clientX, y: e.clientY, yaw: V.yaw, pitch: V.pitch }; G && G.killTweensOf(V); try { s3.setPointerCapture(e.pointerId); } catch (x) {} });
  s3.addEventListener('pointermove', function (e) { if (!turn) return; V.yaw = turn.yaw + (e.clientX - turn.x) * .008; V.pitch = Math.max(V.mode === 'ext' ? 8 : 30, Math.min(80, turn.pitch - (e.clientY - turn.y) * .3)); draw3(); });
  s3.addEventListener('pointerup', function () { turn = null; }); s3.addEventListener('pointercancel', function () { turn = null; });

  /* ---------- doors and windows: components that sit in a wall ---------- */
  var opsLayer = document.createElementNS(NS, 'g'); svg.insertBefore(opsLayer, seams);
  function getOp(id) { for (var i = 0; i < ops.length; i++) if (ops[i].id === id) return ops[i]; return null; }
  function geo(o, op) {                                                      // where the component sits on its room's wall: centre, direction along the wall, direction into the room
    var len = op.edge % 2 ? o.d : o.w, p = Math.max(op.w / 2 + .4, Math.min(len - op.w / 2 - .4, op.o));
    switch (op.edge) {
      case 0: return { cx: o.x + p, cy: o.y, tx: 1, ty: 0, ix: 0, iy: 1 };
      case 1: return { cx: o.x + o.w, cy: o.y + p, tx: 0, ty: 1, ix: -1, iy: 0 };
      case 2: return { cx: o.x + p, cy: o.y + o.d, tx: 1, ty: 0, ix: 0, iy: -1 };
      default: return { cx: o.x, cy: o.y + p, tx: 0, ty: 1, ix: 1, iy: 0 };
    }
  }
  function mkOp(op) {
    var g = document.createElementNS(NS, 'g'), w = op.w, h = w / 2;
    g.setAttribute('class', 'bm-op-g');
    g.innerHTML = op.k === 'door'
      ? '<rect class="bm-gap" x="' + -h + '" y="-.36" width="' + w + '" height=".72"/><path class="bm-dl" d="M' + -h + ' -.36V.36M' + h + ' -.36V.36M' + -h + ' 0V' + w + 'M' + -h + ' ' + w + 'A' + w + ' ' + w + ' 0 0 0 ' + h + ' 0"/>'
      : '<rect class="bm-gap" x="' + -h + '" y="-.36" width="' + w + '" height=".72"/><rect class="bm-wr" x="' + -h + '" y="-.3" width="' + w + '" height=".6"/><path class="bm-dl" d="M' + -h + ' 0H' + h + '"/>';
    opsLayer.appendChild(g);
    var d = document.createElement('div'); d.className = 'bm-hit bm-op'; d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('data-op', op.id);
    d.setAttribute('aria-label', (op.k === 'door' ? 'Door' : 'Window') + ', ' + fmt(op.w) + ' feet wide. Arrow keys slide it along the wall, Delete removes it.');
    stage.appendChild(d);
    opEls[op.id] = { g: g, h: d };
  }
  function paintOp(op, o) {
    var e = opEls[op.id]; if (!e) return; var q = geo(o, op);
    e.g.setAttribute('transform', 'matrix(' + q.tx + ' ' + q.ty + ' ' + q.ix + ' ' + q.iy + ' ' + q.cx + ' ' + q.cy + ')');
    var hx = Math.abs(q.tx) * op.w / 2 + Math.abs(q.ix) * .9, hy = Math.abs(q.ty) * op.w / 2 + Math.abs(q.iy) * .9;
    e.h.style.left = ((q.cx - hx) / CW * 100) + '%'; e.h.style.top = ((q.cy - hy) / CH * 100) + '%'; e.h.style.width = (2 * hx / CW * 100) + '%'; e.h.style.height = (2 * hy / CH * 100) + '%';
  }
  function paintOps(r, o) { ops.forEach(function (op) { if (op.rid === r.id) paintOp(op, o); }); }
  function clash(tg, w, ignore, list) { return (list || ops).some(function (q) { return q !== ignore && q.rid === tg.rid && q.edge === tg.edge && Math.abs(q.o - tg.o) < (q.w + w) / 2 + .2; }); }
  function nearestWall(p, w, list, tol) {                                    // the wall closest to a point, and where along it the component would sit
    var best = null, bd = tol || 4;
    (list || rooms).forEach(function (r) {
      for (var i = 0; i < 4; i++) {
        var vert = i % 2, len = vert ? r.d : r.w; if (len < w + .8) continue;
        var along = vert ? p.y - r.y : p.x - r.x, across = vert ? Math.abs(p.x - (i === 1 ? r.x + r.w : r.x)) : Math.abs(p.y - (i === 2 ? r.y + r.d : r.y));
        if (along < -1 || along > len + 1 || across >= bd) continue;
        bd = across; best = { rid: r.id, edge: i, o: Math.round(Math.max(w / 2 + .4, Math.min(len - w / 2 - .4, along)) * 2) / 2 };
      }
    });
    return best;
  }
  function selectOp(id) {
    select(null); selOp = id;
    var op = getOp(id); Object.keys(opEls).forEach(function (k) { opEls[k].g.classList.toggle('sel', +k === id); });
    selName.textContent = op ? (op.k === 'door' ? 'Door' : 'Window') + ' · ' + fmt(op.w) + ' ft' : 'No room selected'; btnDel.disabled = !op;
  }
  function addComp(k, at) {
    var c = compOf(k); if (!c) return null;
    if (V.on) set3(false);
    var tg = null;
    if (at) {
      tg = nearestWall(at, c.w);
      if (!tg) { msg('Drop the ' + c.n.toLowerCase() + ' on a wall of a room.'); return null; }
      if (clash(tg, c.w, null)) { msg('There is already something there. Try another spot on the wall.'); return null; }
    } else {
      var r = (sel && get(sel)) || rooms[rooms.length - 1];
      if (!r) { msg('Add a room first, then put the ' + c.n.toLowerCase() + ' in its wall.'); return null; }
      [0, 2, 1, 3].some(function (edge) {
        var len = edge % 2 ? r.d : r.w; if (len < c.w + .8) return false;
        for (var o = Math.round(len / 2); o <= len - c.w / 2 - .4; o++) { var cand = { rid: r.id, edge: edge, o: o }; if (!clash(cand, c.w, null)) { tg = cand; return true; } }
        for (var o2 = Math.round(len / 2) - 1; o2 >= c.w / 2 + .4; o2--) { var cd = { rid: r.id, edge: edge, o: o2 }; if (!clash(cd, c.w, null)) { tg = cd; return true; } }
        return false;
      });
      if (!tg) { msg('No free wall on ' + r.n + '. Drop it on another room.'); return null; }
    }
    var op = { id: nextOp++, k: k, rid: tg.rid, edge: tg.edge, o: tg.o, w: c.w };
    ops.push(op); mkOp(op); paintOp(op, get(op.rid)); selectOp(op.id); totals();
    if (G && !RM) G.from(opEls[op.id].g, { opacity: 0, duration: .35, ease: 'power2.out' });
    return op;
  }
  function removeOp(id) {
    var op = getOp(id); if (!op) return; var e = opEls[id];
    ops.splice(ops.indexOf(op), 1); delete opEls[id];
    if (e.h.parentNode) e.h.parentNode.removeChild(e.h);
    var done = function () { if (e.g.parentNode) e.g.parentNode.removeChild(e.g); };
    if (G && !RM) G.to(e.g, { opacity: 0, duration: .2, onComplete: done }); else done();
    select(null); totals();
  }
  function moveOp(e) {                                                       // slide a component along the walls, onto another wall, or into another room
    var op = opDrag && opDrag.op; if (!op) return;
    var tg = nearestWall(pt(e), op.w); if (!tg || clash(tg, op.w, op)) return;
    if (tg.rid === op.rid && tg.edge === op.edge && tg.o === op.o) return;
    op.rid = tg.rid; op.edge = tg.edge; op.o = tg.o; opDrag.moved = true; paintOp(op, get(op.rid)); sched3();
  }

  /* ---------- staircases: they sit on one floor, and the floor above gets an opening of the same size ---------- */
  var STMIN = 2.5, STMAX = 30;
  function getSt(id) { for (var i = 0; i < stairs.length; i++) if (stairs[i].id === id) return stairs[i]; return null; }
  function stHit(a, b) { return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.d - EPS && a.y + a.d > b.y + EPS; }
  function stFree(c, ignore) {
    if (c.x < -EPS || c.y < -EPS || c.x + c.w > CW + EPS || c.y + c.d > CH + EPS) return false;
    return !stairs.some(function (s) { return s !== ignore && stHit(c, s); });
  }
  function mkSt(s) {
    var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'bm-stair'); g.setAttribute('data-st', s.id); stLayer.appendChild(g);
    var h = document.createElement('div'); h.className = 'bm-hit bm-stx'; h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('data-st', s.id); stage.appendChild(h);
    stEls[s.id] = { g: g, h: h };
  }
  function paintSt(s) {
    var e = stEls[s.id]; if (!e) return; var vert = s.dir === 'n' || s.dir === 's', run = vert ? s.d : s.w, n = Math.max(3, Math.round(run / .9)), i, d = '';
    for (i = 1; i < n; i++) { var u = run * i / n; d += vert ? 'M' + s.x + ' ' + (s.y + u) + 'H' + (s.x + s.w) : 'M' + (s.x + u) + ' ' + s.y + 'V' + (s.y + s.d); }
    var cx = s.x + s.w / 2, cy = s.y + s.d / 2, a, b, hx, hy;                                // an arrow in the direction that goes up
    if (s.dir === 'n') { a = [cx, s.y + s.d - .8]; b = [cx, s.y + .8]; hx = [[-.5, .7], [.5, .7]]; hy = 0; }
    else if (s.dir === 's') { a = [cx, s.y + .8]; b = [cx, s.y + s.d - .8]; hx = [[-.5, -.7], [.5, -.7]]; }
    else if (s.dir === 'e') { a = [s.x + .8, cy]; b = [s.x + s.w - .8, cy]; hx = [[-.7, -.5], [-.7, .5]]; }
    else { a = [s.x + s.w - .8, cy]; b = [s.x + .8, cy]; hx = [[.7, -.5], [.7, .5]]; }
    var arrow = 'M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1] + 'M' + (b[0] + hx[0][0]) + ' ' + (b[1] + hx[0][1]) + 'L' + b[0] + ' ' + b[1] + 'L' + (b[0] + hx[1][0]) + ' ' + (b[1] + hx[1][1]);
    e.g.innerHTML = '<rect class="bm-st-r" x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.d + '"/><path class="bm-st-t" d="' + d + '"/><path class="bm-st-a" d="' + arrow + '"/><text class="bm-st-n" x="' + (a[0] + (vert ? 0 : 0)) + '" y="' + (vert ? (s.dir === 'n' ? s.y + s.d - .1 : s.y + .9) : (cy + 1.7)) + '" text-anchor="middle">UP</text>';
    e.h.style.left = (s.x / CW * 100) + '%'; e.h.style.top = (s.y / CH * 100) + '%'; e.h.style.width = (s.w / CW * 100) + '%'; e.h.style.height = (s.d / CH * 100) + '%';
    e.h.setAttribute('aria-label', 'Staircase, ' + fmt(s.w) + ' by ' + fmt(s.d) + ' feet. The floor above gets an opening this size. Arrow keys move it, Delete removes it.');
    e.g.classList.toggle('sel', selSt === s.id); sched3();
  }
  function selectStair(id) {
    select(null); selSt = id; var s = getSt(id);
    Object.keys(stEls).forEach(function (k) { stEls[k].g.classList.toggle('sel', +k === id); });
    selName.textContent = s ? 'Staircase' : 'No room selected';
    [inW, inD, btnRot, btnDel].forEach(function (x) { x.disabled = !s; }); inW.value = s ? fmt(s.w) : ''; inD.value = s ? fmt(s.d) : '';
  }
  function nearEdges(c) {                                                    // a staircase lines up with the walls of the rooms it sits in
    var x = Math.round(c.x * 2) / 2, y = Math.round(c.y * 2) / 2, bx = 1.01, by = 1.01;
    rooms.forEach(function (o) {
      [o.x, o.x + o.w - c.w, o.x + o.w, o.x - c.w].forEach(function (v) { var dd = Math.abs(v - c.x); if (dd < bx) { bx = dd; x = v; } });
      [o.y, o.y + o.d - c.d, o.y + o.d, o.y - c.d].forEach(function (v) { var dd = Math.abs(v - c.y); if (dd < by) { by = dd; y = v; } });
    });
    return { x: Math.max(0, Math.min(CW - c.w, x)), y: Math.max(0, Math.min(CH - c.d, y)) };
  }
  function addStairs(at) {
    if (V.on) set3(false);
    var w = STAIR.w, d = STAIR.d, c = { w: w, d: d }, cx, cy;
    if (at) { cx = at.x; cy = at.y; }
    else { var r = (sel && get(sel)) || rooms[rooms.length - 1]; if (r) { cx = r.x + r.w / 2; cy = r.y + r.d / 2; } else { cx = CW / 2; cy = CH / 2; } }
    var best = null, bd = 1e9;
    for (var dy = -20; dy <= 20; dy++) for (var dx = -20; dx <= 20; dx++) {
      var q = { x: Math.round((cx - w / 2 + dx) * 2) / 2, y: Math.round((cy - d / 2 + dy) * 2) / 2, w: w, d: d };
      if (!stFree(q, null)) continue; var dist = Math.hypot(dx, dy); if (dist < bd) { bd = dist; best = q; }
    }
    if (!best) { msg('No space left for a staircase here.'); return null; }
    var sn = nearEdges(best); if (stFree({ x: sn.x, y: sn.y, w: w, d: d }, null)) { best.x = sn.x; best.y = sn.y; }
    var s = { id: nextSt++, x: best.x, y: best.y, w: w, d: d, dir: 'n' };
    stairs.push(s); mkSt(s); paintSt(s); selectStair(s.id); totals();
    if (G && !RM) G.from(stEls[s.id].g, { opacity: 0, duration: .35, ease: 'power2.out' });
    msg(P.floors.length > P.cur + 1 ? 'The floor above now has an opening this size.' : 'Add a floor above: it will get an opening this size.');
    return s;
  }
  function removeStair(id) {
    var s = getSt(id); if (!s) return; var e = stEls[id];
    stairs.splice(stairs.indexOf(s), 1); delete stEls[id]; if (e) { if (e.h.parentNode) e.h.parentNode.removeChild(e.h); if (e.g.parentNode) e.g.parentNode.removeChild(e.g); }
    select(null); totals();
  }
  function resizeStair(s, w, d) {
    var c = { x: Math.min(s.x, CW - w), y: Math.min(s.y, CH - d), w: w, d: d };
    if (!stFree(c, s)) { msg('That size would overlap another staircase or leave the canvas.'); inW.value = fmt(s.w); inD.value = fmt(s.d); return false; }
    s.x = c.x; s.y = c.y; s.w = w; s.d = d; paintSt(s); totals(); return true;
  }
  function rotateStair(s) {
    var ord = ['n', 'e', 's', 'w'], nd = ord[(ord.indexOf(s.dir) + 1) % 4], vertNow = s.dir === 'n' || s.dir === 's', vertNext = nd === 'n' || nd === 's';
    if (vertNow === vertNext) { s.dir = nd; paintSt(s); totals(); return; }                     // a quarter turn swaps width and depth around the centre
    var w = s.d, d = s.w, c = { x: Math.max(0, Math.min(CW - w, s.x + (s.w - w) / 2)), y: Math.max(0, Math.min(CH - d, s.y + (s.d - d) / 2)), w: w, d: d };
    c.x = Math.round(c.x * 2) / 2; c.y = Math.round(c.y * 2) / 2;
    if (!stFree(c, s)) { msg('There is no room to turn it here.'); return; }
    s.x = c.x; s.y = c.y; s.w = w; s.d = d; s.dir = nd; inW.value = fmt(s.w); inD.value = fmt(s.d); paintSt(s); totals();
  }
  function moveStair(e) {
    var s = stDrag && getSt(stDrag.id); if (!s) return; var p = pt(e);
    var c = nearEdges({ x: p.x - stDrag.ox, y: p.y - stDrag.oy, w: s.w, d: s.d }); c.w = s.w; c.d = s.d;
    if (!stFree(c, s) || (c.x === s.x && c.y === s.y)) return;
    s.x = c.x; s.y = c.y; stDrag.moved = true; paintSt(s);
  }

  /* ---------- drawing a room ---------- */
  function mk(r) {
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'bm-room'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('data-id', r.id);
    g.innerHTML = '<title></title><rect class="bm-r"></rect><text class="bm-n"></text><text class="bm-d"></text><g class="bm-m"><rect></rect><rect></rect><rect></rect><rect></rect></g>';
    layer.appendChild(g);
    var h = document.createElement('div');
    h.className = 'bm-hit'; h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('data-id', r.id);
    stage.appendChild(h);
    els[r.id] = { s: 1, v: { x: r.x, y: r.y }, h: h, g: g, r: g.querySelector('.bm-r'), n: g.querySelector('.bm-n'), d: g.querySelector('.bm-d'), t: g.querySelector('title'), m: [].slice.call(g.querySelectorAll('.bm-m rect')) };
  }
  function paint(r, o) {                                                     // o: optional in-between geometry while a resize animates
    var e = els[r.id]; if (!e) return; o = o || r;
    if (e.s && e.s !== 1) o = { x: o.x - (o.w * e.s - o.w) / 2, y: o.y - (o.d * e.s - o.d) / 2, w: o.w * e.s, d: o.d * e.s };   // a small squash while a room sticks
    e.g.setAttribute('transform', 'translate(' + o.x + ' ' + o.y + ')');
    e.h.style.left = (o.x / CW * 100) + '%'; e.h.style.top = (o.y / CH * 100) + '%'; e.h.style.width = (o.w / CW * 100) + '%'; e.h.style.height = (o.d / CH * 100) + '%';
    e.r.setAttribute('width', o.w); e.r.setAttribute('height', o.d); e.r.style.fill = r.c;
    ['void', 'balcony', 'courtyard'].forEach(function (k) { e.g.classList.toggle('k-' + k, r.kind === k); });
    var fs = Math.max(.8, Math.min(1.35, Math.min(o.w, o.d) / 5.2, o.w / (r.n.length * .62)));
    e.n.textContent = o.w >= 3.5 ? r.n : '';
    e.n.setAttribute('x', o.w / 2); e.n.setAttribute('y', o.d / 2 - fs * .12); e.n.style.fontSize = fs + 'px';
    e.d.textContent = (o.w >= 6 && o.d >= 4.5) ? fmt(r.w) + "' × " + fmt(r.d) + "'" : '';
    e.d.setAttribute('x', o.w / 2); e.d.setAttribute('y', o.d / 2 + fs * 1.05); e.d.style.fontSize = fs * .82 + 'px';
    [[0, 0], [o.w, 0], [0, o.d], [o.w, o.d]].forEach(function (p, i) { var m = e.m[i]; m.setAttribute('x', p[0] - .3); m.setAttribute('y', p[1] - .3); m.setAttribute('width', .6); m.setAttribute('height', .6); });
    e.t.textContent = r.n + ', ' + fmt(r.w) + ' by ' + fmt(r.d) + ' ft';
    paintOps(r, o); sched3();
    e.h.setAttribute('aria-label', r.n + ', ' + fmt(r.w) + ' by ' + fmt(r.d) + ' feet. Arrow keys move it, Delete removes it.');
  }
  function totals() {
    var area = Math.round(rooms.reduce(function (s, r) { return s + r.w * r.d; }, 0));
    var nd = ops.filter(function (q) { return q.k === 'door'; }).length, nw = ops.length - nd;
    tot.textContent = rooms.length ? rooms.length + (rooms.length > 1 ? ' rooms' : ' room') + ' · ' + area.toLocaleString() + ' sq ft' + (nd ? ' · ' + nd + (nd > 1 ? ' doors' : ' door') : '') + (nw ? ' · ' + nw + (nw > 1 ? ' windows' : ' window') : '') + (stairs.length ? ' · ' + stairs.length + (stairs.length > 1 ? ' staircases' : ' staircase') : '') : 'No rooms yet';
    var any = allFloors().some(function (f) { return f.rooms.length; });
    empty.hidden = rooms.length > 0 || V.on; btnView.disabled = !any; if (!any && V.on) set3(false); sched3(); markEdited(); renderFloors(); refreshWalls(); root.dispatchEvent(new CustomEvent('bmchange')); btnClr.disabled = !rooms.length; btnReq.disabled = !rooms.length;
  }
  function select(id) {
    sel = id; if (selOp) { selOp = null; Object.keys(opEls).forEach(function (k) { opEls[k].g.classList.remove('sel'); }); }
    if (selSt) { selSt = null; Object.keys(stEls).forEach(function (k) { stEls[k].g.classList.remove('sel'); }); }
    rooms.forEach(function (r) { els[r.id].g.classList.toggle('sel', r.id === id); });
    var r = id ? get(id) : null;
    selName.textContent = r ? r.n : 'No room selected';
    [inW, inD, btnRot, btnDel, inK].forEach(function (x) { x.disabled = !r; });
    inW.value = r ? fmt(r.w) : ''; inD.value = r ? fmt(r.d) : ''; inK.value = r ? (r.kind || 'room') : 'room';
    if (r) layer.appendChild(els[r.id].g);                                   // bring the selected room to the front
  }
  function uniqueName(t) {
    var n = 0, name = t.n;
    while (rooms.some(function (r) { return r.n === name; })) { n++; name = t.n + ' (' + (n + 1) + ')'; }
    return name;
  }

  /* ---------- add, move, resize, remove ---------- */
  function addType(k, at, nofly) {
    if (compOf(k)) return addComp(k, at);
    if (k === 'stairs') return addStairs(at);
    var t = typeOf(k); if (!t) return null;
    if (limitHit(t.w * t.d)) return null;
    if (V.on) set3(false);
    var spot;
    var from = null;
    if (at) { var c = { x: at.x - t.w / 2, y: at.y - t.d / 2, w: t.w, d: t.d }, s = magnet(c, 0); from = { x: c.x, y: c.y }; c.x = s.x; c.y = s.y; spot = free(c, 0) ? c : findSpot(t.w, t.d, at, 0); }
    else spot = findSpot(t.w, t.d, null, 0);
    if (!spot) { msg('No space left on the canvas. Remove or shrink a room first.'); return null; }
    var r = { id: nextId++, k: k, n: uniqueName(t), c: t.c, x: spot.x, y: spot.y, w: t.w, d: t.d };
    rooms.push(r); mk(r);
    if (from && !nofly && G && !RM) { els[r.id].v.x = from.x; els[r.id].v.y = from.y; liq = { r: r, nbs: neigh(r, r) }; glide(r); } else paint(r);
    select(r.id); totals();
    if (G && !RM) { G.from(els[r.id].g, { opacity: 0, duration: .3, ease: 'power2.out' }); setTimeout(function () { stick(r); }, from && !nofly ? 320 : 120); }
    return r;
  }
  function removeRoom(id) {
    var r = get(id); if (!r) return;
    ops.filter(function (q) { return q.rid === id; }).forEach(function (q) { var oe = opEls[q.id]; ops.splice(ops.indexOf(q), 1); delete opEls[q.id]; if (oe) { if (oe.g.parentNode) oe.g.parentNode.removeChild(oe.g); if (oe.h.parentNode) oe.h.parentNode.removeChild(oe.h); } });
    var e = els[id], done = function () { if (e.g.parentNode) e.g.parentNode.removeChild(e.g); if (e.h.parentNode) e.h.parentNode.removeChild(e.h); };
    rooms.splice(rooms.indexOf(r), 1); delete els[id];
    e.h.style.pointerEvents = 'none';
    if (G && !RM) G.to(e.g, { opacity: 0, duration: .2, onComplete: done }); else done();
    select(rooms.length ? rooms[rooms.length - 1].id : null); totals();
  }
  function resizeTo(r, w, d, center) {
    if (w * d > r.w * r.d + 1e-6 && limitHit(w * d - r.w * r.d)) { inW.value = fmt(r.w); inD.value = fmt(r.d); return false; }
    var x = center ? r.x + (r.w - w) / 2 : r.x, y = center ? r.y + (r.d - d) / 2 : r.y;
    x = Math.max(0, Math.min(CW - w, Math.round(x * 2) / 2)); y = Math.max(0, Math.min(CH - d, Math.round(y * 2) / 2));
    var c = { x: x, y: y, w: w, d: d };
    if (!free(c, r.id)) {
      var s = findSpot(w, d, { x: r.x + r.w / 2, y: r.y + r.d / 2 }, r.id);
      if (!s) { msg('There is no room for that size here. Move or shrink another room.'); inW.value = fmt(r.w); inD.value = fmt(r.d); return false; }
      c.x = s.x; c.y = s.y;
    }
    var from = { x: r.x, y: r.y, w: r.w, d: r.d };
    r.x = c.x; r.y = c.y; r.w = w; r.d = d; r.spec = true;
    if (G && !RM) { G.killTweensOf(from); G.to(from, { x: r.x, y: r.y, w: r.w, d: r.d, duration: .35, ease: 'power3.out', onUpdate: function () { paint(r, from); }, onComplete: function () { paint(r); } }); }
    else paint(r);
    totals(); return true;
  }

  /* ---------- the size boxes ---------- */
  function onSize() {
    if (selSt) {
      var s = getSt(selSt), sw = parseFloat(inW.value), sd = parseFloat(inD.value); if (!s || !(sw >= STMIN && sw <= STMAX && sd >= STMIN && sd <= STMAX)) return;
      if (Math.abs(sw - s.w) < EPS && Math.abs(sd - s.d) < EPS) return; resizeStair(s, sw, sd); return;
    }
    var r = sel && get(sel); if (!r) return;
    var w = parseFloat(inW.value), d = parseFloat(inD.value);
    if (!(w >= MIN && w <= MAX && d >= MIN && d <= MAX)) return;             // wait until the typed number is valid
    if (Math.abs(w - r.w) < EPS && Math.abs(d - r.d) < EPS) return;
    resizeTo(r, w, d, false);
  }
  function clampBox(inp) { var v = parseFloat(inp.value); if (selSt) { var s = getSt(selSt); if (s && isNaN(v)) { inp.value = fmt(inp === inW ? s.w : s.d); return; } if (s) { inp.value = fmt(Math.max(STMIN, Math.min(STMAX, v))); onSize(); } return; } if (isNaN(v)) { var r = sel && get(sel); if (r) inp.value = fmt(inp === inW ? r.w : r.d); return; } inp.value = fmt(Math.max(MIN, Math.min(MAX, v))); onSize(); }
  inW.addEventListener('input', onSize); inD.addEventListener('input', onSize);
  inK.addEventListener('change', function () { var r = sel && get(sel); if (!r) return; r.kind = inK.value === 'room' ? undefined : inK.value; paint(r); totals(); });
  inW.addEventListener('change', function () { clampBox(inW); }); inD.addEventListener('change', function () { clampBox(inD); });
  btnRot.addEventListener('click', function () { if (selSt) { var ss = getSt(selSt); if (ss) rotateStair(ss); return; } var r = sel && get(sel); if (r && resizeTo(r, r.d, r.w, true)) { inW.value = fmt(r.w); inD.value = fmt(r.d); } });
  btnDel.addEventListener('click', function () { if (selSt) removeStair(selSt); else if (selOp) removeOp(selOp); else if (sel) removeRoom(sel); });
  btnClr.addEventListener('click', function () { select(null); wipe(); rooms = []; ops = []; stairs = []; P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops; P.floors[P.cur].stairs = stairs; totals(); msg('Cleared this floor.'); });
  btnReq.addEventListener('click', function () {
    if (!rooms.length) return;
    var area = Math.round(rooms.reduce(function (s, r) { return s + r.w * r.d; }, 0));
    var line = 'My layout from the home page builder (' + rooms.length + ' room' + (rooms.length > 1 ? 's' : '') + ', about ' + area + ' sq ft): ' + rooms.map(function (r) { return r.n + " " + fmt(r.w) + "' x " + fmt(r.d) + "'"; }).join('; ') + '.' + (ops.length ? ' With ' + ops.filter(function (q) { return q.k === 'door'; }).length + ' door(s) and ' + ops.filter(function (q) { return q.k === 'window'; }).length + ' window(s).' : '');
    var m = document.getElementById('m'); if (m) m.value = (m.value ? m.value + '\n\n' : '') + line;
    location.hash = '#contact';
  });

  /* ---------- dragging a placed room ---------- */
  stage.addEventListener('pointerdown', function (e) {
    var sh = e.target.closest && e.target.closest('.bm-stx');
    if (sh) { var st0 = getSt(+sh.getAttribute('data-st')); if (!st0 || e.button > 0) return; selectStair(st0.id); var pp = pt(e); stDrag = { id: st0.id, ox: pp.x - st0.x, oy: pp.y - st0.y, moved: false }; try { sh.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
    var oh = e.target.closest && e.target.closest('.bm-op');
    if (oh) { var op = getOp(+oh.getAttribute('data-op')); if (!op || e.button > 0) return; selectOp(op.id); opDrag = { op: op, moved: false }; try { oh.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
    var g = e.target.closest && e.target.closest('.bm-hit');
    if (!g) { if (sel || selOp || selSt) select(null); return; }
    if (e.button > 0) return;
    var id = +g.getAttribute('data-id'), r = get(id); if (!r) return;
    select(id);
    var p = pt(e); els[id].g.classList.add('lift'); drag = { touch: contact(r, id) > 0, id: id, ox: p.x - r.x, oy: p.y - r.y, sx: r.x, sy: r.y, moved: false, g: g };
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  });
  stage.addEventListener('pointermove', function (e) {
    if (stDrag) { moveStair(e); return; }
    if (opDrag) { moveOp(e); return; }
    if (!drag) return;
    var r = get(drag.id); if (!r) return;
    var p = pt(e), raw = { x: p.x - drag.ox, y: p.y - drag.oy }, s = magnet({ x: raw.x, y: raw.y, w: r.w, d: r.d }, r.id), tx = s.x, ty = s.y;
    drag.target = s.attached ? s : null;
    if (s.attached) {                                                          // the pull grows as the room gets closer, and only the last foot snaps flush
      var dd = Math.hypot(raw.x - s.x, raw.y - s.y);
      if (dd > 1) { var f = Math.min(.7, (1 - dd / MAG) * .8 + .1); tx = Math.round((raw.x + (s.x - raw.x) * f) * 2) / 2; ty = Math.round((raw.y + (s.y - raw.y) * f) * 2) / 2; }
    }
    tx = Math.max(0, Math.min(CW - r.w, tx)); ty = Math.max(0, Math.min(CH - r.d, ty));
    if (Math.abs(tx - r.x) > 0 || Math.abs(ty - r.y) > 0) drag.moved = true;
    liquidOn(r, s);
    var had = drag.touch; r.x = tx; r.y = ty; glide(r);
    var now = free(r, r.id) && contact(r, r.id) > 0; if (now && !had) stick(r); drag.touch = now;
    els[r.id].g.classList.toggle('bad', !free(r, r.id));
  });
  function endDrag() {
    if (stDrag) { if (stDrag.moved) { markEdited(); root.dispatchEvent(new CustomEvent('bmchange')); } stDrag = null; return; }
    if (opDrag) { if (opDrag.moved) markEdited(); opDrag = null; return; }
    if (!drag) return;
    magG.innerHTML = '';
    var tg = drag.target, r0 = get(drag.id);
    if (tg && r0 && (r0.x !== tg.x || r0.y !== tg.y) && free({ x: tg.x, y: tg.y, w: r0.w, d: r0.d }, r0.id)) { r0.x = tg.x; r0.y = tg.y; liq = { r: r0, nbs: neigh(r0, r0) }; glide(r0); setTimeout(function () { stick(r0); }, 250); }   // let go close enough and it is drawn in, then fuses
    else liquidOff();
    if (drag.moved) { markEdited(); root.dispatchEvent(new CustomEvent('bmchange')); }
    var r = get(drag.id);
    if (r) {
      els[r.id].g.classList.remove('bad'); els[r.id].g.classList.remove('lift');
      if (!free(r, r.id)) { r.x = drag.sx; r.y = drag.sy; glide(r); msg('Rooms cannot overlap. Drag it next to the other room instead.'); }
    }
    drag = null; refreshWalls();
  }
  stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('keydown', function (e) {                           // keyboard: arrows move the focused room, Delete removes it
    var sg0 = e.target.closest && e.target.closest('.bm-stx');
    if (sg0) {
      var s2 = getSt(+sg0.getAttribute('data-st')); if (!s2) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectStair(s2.id); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeStair(s2.id); return; }
      var sx = 0, sy = 0, stp = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowLeft') sx = -stp; else if (e.key === 'ArrowRight') sx = stp; else if (e.key === 'ArrowUp') sy = -stp; else if (e.key === 'ArrowDown') sy = stp; else return;
      e.preventDefault(); var cc = { x: Math.max(0, Math.min(CW - s2.w, s2.x + sx)), y: Math.max(0, Math.min(CH - s2.d, s2.y + sy)), w: s2.w, d: s2.d };
      if (stFree(cc, s2)) { s2.x = cc.x; s2.y = cc.y; paintSt(s2); markEdited(); } return;
    }
    var og = e.target.closest && e.target.closest('.bm-op');
    if (og) {
      var oo = getOp(+og.getAttribute('data-op')); if (!oo) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectOp(oo.id); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeOp(oo.id); return; }
      var dd = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
      if (dd) { e.preventDefault(); var cand = { rid: oo.rid, edge: oo.edge, o: oo.o + dd }, rr = get(oo.rid), ln = oo.edge % 2 ? rr.d : rr.w; if (cand.o >= oo.w / 2 + .4 && cand.o <= ln - oo.w / 2 - .4 && !clash(cand, oo.w, oo)) { oo.o = cand.o; paintOp(oo, rr); sched3(); } }
      return;
    }
    var g = e.target.closest && e.target.closest('.bm-hit'); if (!g) return;
    var id = +g.getAttribute('data-id'), r = get(id); if (!r) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeRoom(id); return; }
    var step = e.shiftKey ? 5 : 1, dx = 0, dy = 0;
    if (e.key === 'ArrowLeft') dx = -step; else if (e.key === 'ArrowRight') dx = step; else if (e.key === 'ArrowUp') dy = -step; else if (e.key === 'ArrowDown') dy = step; else return;
    e.preventDefault(); select(id);
    var c = { x: Math.max(0, Math.min(CW - r.w, r.x + dx)), y: Math.max(0, Math.min(CH - r.d, r.y + dy)), w: r.w, d: r.d };
    if (free(c, r.id)) { r.x = c.x; r.y = c.y; paint(r); refreshWalls(); } else msg('Rooms cannot overlap.');
    var ng = els[id] && els[id].h; if (ng) ng.focus();
  });

  /* ---------- the room tiles: click or tap to add, or drag onto the canvas ---------- */
  pal.addEventListener('click', function (e) {
    var t = e.target.closest('.bm-t'); if (!t) return;
    if (suppressClick) { suppressClick = false; return; }
    addType(t.getAttribute('data-k'));
  });
  pal.addEventListener('pointerdown', function (e) {
    var t = e.target.closest('.bm-t'); if (!t || e.button > 0 || e.pointerType === 'touch') return;   // touch just taps: swiping the row must still scroll
    pd = { k: t.getAttribute('data-k'), x: e.clientX, y: e.clientY, moved: false, ghost: null };
    document.addEventListener('pointermove', onPalMove); document.addEventListener('pointerup', onPalUp); document.addEventListener('pointercancel', onPalUp);
  });
  function ghostLoop() {                                                     // the carried tile follows the pointer on a spring, and is drawn to a room's edge when close
    if (!pd || !pd.ghost) return;
    var g = pd.ghost, dx = pd.tx - pd.gx, dy = pd.ty - pd.gy;
    pd.vx = ((pd.vx || 0) + dx * .22) * .6; pd.vy = ((pd.vy || 0) + dy * .22) * .6;
    pd.gx += pd.vx; pd.gy += pd.vy; g.style.left = pd.gx + 'px'; g.style.top = pd.gy + 'px';
    requestAnimationFrame(ghostLoop);
  }
  function onPalMove(e) {
    if (!pd) return;
    if (!pd.moved && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 7) {
      pd.moved = true;
      var t = typeOf(pd.k), ppf = svg.getBoundingClientRect().width / CW, gh = document.createElement('div');
      gh.className = 'bm-ghost'; gh.textContent = t.n; gh.style.width = t.w * ppf + 'px'; gh.style.height = Math.max(t.comp ? 16 : 0, t.d * ppf) + 'px'; gh.style.background = t.c;
      document.body.appendChild(gh); pd.ghost = gh; pd.gx = e.clientX; pd.gy = e.clientY; pd.tx = pd.gx; pd.ty = pd.gy; pd.vx = pd.vy = 0;
      if (G && !RM) requestAnimationFrame(ghostLoop);
    }
    if (pd.ghost) {
      pd.tx = e.clientX; pd.ty = e.clientY; pd.attached = false; magG.innerHTML = '';
      var tt = typeOf(pd.k), br = svg.getBoundingClientRect();
      if (!(G && !RM)) { pd.ghost.style.left = e.clientX + 'px'; pd.ghost.style.top = e.clientY + 'px'; }
      if (tt && !tt.comp && !tt.stair && e.clientX >= br.left && e.clientX <= br.right && e.clientY >= br.top && e.clientY <= br.bottom) {
        var q = pt(e), s = magnet({ x: q.x - tt.w / 2, y: q.y - tt.d / 2, w: tt.w, d: tt.d }, 0);
        showMag({ id: 0, w: tt.w, d: tt.d }, s);
        if (s.attached) {                                                    // the tile jumps onto the edge it is pulled to
          var m = svg.getScreenCTM(); pd.tx = m.a * (s.x + tt.w / 2) + m.e; pd.ty = m.d * (s.y + tt.d / 2) + m.f; pd.attached = true;
          if (!(G && !RM)) { pd.ghost.style.left = pd.tx + 'px'; pd.ghost.style.top = pd.ty + 'px'; }
        }
      }
    }
  }
  function onPalUp(e) {
    document.removeEventListener('pointermove', onPalMove); document.removeEventListener('pointerup', onPalUp); document.removeEventListener('pointercancel', onPalUp);
    if (!pd) return;
    var d = pd; pd = null; magG.innerHTML = '';
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    if (!d.moved) return;
    suppressClick = true; setTimeout(function () { suppressClick = false; }, 60);
    var r = svg.getBoundingClientRect();
    if (e.type === 'pointerup' && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) addType(d.k, pt(e), d.attached);
  }

  /* ---------- floors ---------- */
  function rm(n) { if (n && n.parentNode) n.parentNode.removeChild(n); }
  function wipe() {                                                          // take the current floor off the canvas
    rooms.forEach(function (r) { var e = els[r.id]; if (e) { rm(e.g); rm(e.h); } });
    ops.forEach(function (q) { var e = opEls[q.id]; if (e) { rm(e.g); rm(e.h); } });
    stairs.forEach(function (s) { var e = stEls[s.id]; if (e) { rm(e.g); rm(e.h); } }); stEls = {}; selSt = null;
    els = {}; opEls = {}; seams.innerHTML = ''; sel = null; selOp = null;
  }
  function build(i) {                                                        // put floor i on the canvas
    P.cur = i; rooms = P.floors[i].rooms; ops = P.floors[i].ops; if (!P.floors[i].stairs) P.floors[i].stairs = []; stairs = P.floors[i].stairs; els = {}; opEls = {}; stEls = {};
    rooms.forEach(function (r) { mk(r); paint(r); });
    ops.forEach(function (q) { mkOp(q); var rr = get(q.rid); if (rr) paintOp(q, rr); });
    stairs.forEach(function (s) { mkSt(s); paintSt(s); });
    drawUnder(); select(null);
  }
  function switchFloor(i) {
    if (i === P.cur || !P.floors[i]) return;
    loading = true; select(null); P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops; P.floors[P.cur].stairs = stairs; wipe(); build(i); totals(); loading = false;
    if (G && !RM) G.from(stage, { opacity: .55, duration: .35, ease: 'power2.out' });
  }
  function addFloor(copy) {
    if (P.floors.length >= P.maxFloors) { msg('Up to ' + P.maxFloors + (P.maxFloors === 1 ? ' floor' : ' floors') + (P.limit ? ' here. The Showroom allows more.' : '.')); return; }
    if (copy) { var ca = 0; rooms.forEach(function (r) { ca += r.w * r.d; }); if (limitHit(ca)) return; }
    P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops; P.floors[P.cur].stairs = stairs;
    var nf = { rooms: [], ops: [], stairs: [] };
    if (copy) {
      var map = {}; rooms.forEach(function (r) { var c = {}; for (var k in r) c[k] = r[k]; c.id = nextId++; map[r.id] = c.id; nf.rooms.push(c); });
      ops.forEach(function (q) { var c = {}; for (var k in q) c[k] = q[k]; c.id = nextOp++; c.rid = map[q.rid]; nf.ops.push(c); });
    }
    P.floors.push(nf); P.edited = true; switchFloor(P.floors.length - 1);
  }
  function removeFloor() {
    if (P.floors.length < 2) return;
    loading = true; select(null); wipe(); P.floors.splice(P.cur, 1); build(Math.min(P.cur, P.floors.length - 1)); P.edited = true; totals(); loading = false;
  }
  function renderFloors() {
    var h = '';
    for (var i = P.floors.length - 1; i >= 0; i--) {
      var f = flr(i), a = 0; f.rooms.forEach(function (r) { a += r.w * r.d; });
      h += '<button type="button" role="tab" class="bm-f' + (i === P.cur ? ' on' : '') + '" data-f="' + i + '" aria-selected="' + (i === P.cur) + '"><b>Floor ' + (i + 1) + '</b><small>' + (f.rooms.length ? f.rooms.length + (f.rooms.length > 1 ? ' rooms · ' : ' room · ') + Math.round(a) + ' sq ft' : 'Empty') + '</small></button>';
    }
    floorsEl.innerHTML = h;
    btnFAdd.disabled = P.floors.length >= P.maxFloors; btnFCopy.disabled = P.floors.length >= P.maxFloors || !rooms.length; btnFDel.disabled = P.floors.length < 2;
  }
  floorsEl.addEventListener('click', function (e) { var b = e.target.closest('.bm-f'); if (b) switchFloor(+b.getAttribute('data-f')); });
  btnFAdd.addEventListener('click', function () { addFloor(false); });
  btnFCopy.addEventListener('click', function () { addFloor(true); });
  btnFDel.addEventListener('click', removeFloor);

  /* load a whole plan: floors of rooms (in feet) with doors and windows given as points that snap to the nearest wall */
  function loadPlan(plan) {
    loading = true; select(null); wipe(); nextId = 1; nextOp = 1; nextSt = 1;
    var fl = [], skipped = 0, kept = 0;
    (plan.floors || []).forEach(function (f) {
      var fr = { rooms: [], ops: [], stairs: [] };
      (f.rooms || []).slice().sort(function (a, b) { return b.w * b.d - a.w * a.d; }).forEach(function (q) {
        var w = Math.round(q.w * 2) / 2, d = Math.round(q.d * 2) / 2, x = Math.round(q.x * 2) / 2, y = Math.round(q.y * 2) / 2, c = { x: x, y: y, w: w, d: d };
        if (w < MIN || d < MIN || w > MAX || d > MAX || x < 0 || y < 0 || x + w > CW + EPS || y + d > CH + EPS || fr.rooms.some(function (o) { return hit(c, o); })) { skipped++; return; }
        fr.rooms.push({ id: nextId++, k: q.k || 'custom', n: q.n || 'Room', c: '#ffffff', x: x, y: y, w: w, d: d }); kept++;
      });
      (f.openings || []).forEach(function (o) {
        var c = compOf(o.k); if (!c) return;
        var w = o.w ? Math.max(2, Math.min(8, Math.round(o.w * 2) / 2)) : c.w, tg = nearestWall({ x: o.x, y: o.y }, w, fr.rooms, 2.5);
        if (!tg || clash(tg, w, null, fr.ops)) return;
        fr.ops.push({ id: nextOp++, k: o.k, rid: tg.rid, edge: tg.edge, o: tg.o, w: w });
      });
      (f.stairs || []).forEach(function (s) { var c = { x: s.x, y: s.y, w: s.w || 3.5, d: s.d || 10 }; if (c.x >= 0 && c.y >= 0 && c.x + c.w <= CW && c.y + c.d <= CH && !fr.stairs.some(function (q) { return stHit(c, q); })) fr.stairs.push({ id: nextSt++, x: c.x, y: c.y, w: c.w, d: c.d, dir: s.dir || 'n' }); });
      fl.push(fr);
    });
    if (!fl.length) fl = [{ rooms: [], ops: [], stairs: [] }];
    P.floors = fl; P.origin = plan.origin || 'plan'; P.originName = plan.name || '';
    build(0); totals(); P.edited = false; loading = false;
    if (G && !RM) G.from(layer, { opacity: 0, duration: .5, ease: 'power2.out' });
    return { rooms: kept, skipped: skipped };
  }
  function summary() {
    var fl = allFloors().map(function (f, i) {
      var a = 0, nd = 0; f.rooms.forEach(function (r) { a += r.w * r.d; }); f.ops.forEach(function (q) { if (q.k === 'door') nd++; });
      return { name: 'Floor ' + (i + 1), rooms: f.rooms.length, area: Math.round(a), doors: nd, windows: f.ops.length - nd, stairs: (f.stairs || []).length, names: f.rooms.map(function (r) { return r.n; }) };
    });
    var every = []; allFloors().forEach(function (f) { every = every.concat(f.rooms); }); var bb = bbox(every), tot = 0; fl.forEach(function (f) { tot += f.area; });
    var g = P.floors.length ? flr(0).rooms : [], ga = 0; g.forEach(function (r) { ga += r.w * r.d; });
    return { floors: fl, area: tot, ground: Math.round(ga), foot: bb ? { w: bb.x1 - bb.x0, d: bb.y1 - bb.y0 } : null, rooms: every.length };
  }

  function serialize() {
    P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops; P.floors[P.cur].stairs = stairs;
    return { v: 1, cfg: P.cfg, cfgSpec: P.cfgSpec, floors: P.floors, site: P.site, roof: P.roof, facade: P.facade, origin: P.origin, originName: P.originName, edited: P.edited };
  }
  function restore(d) {                                                      // put a saved project back on the canvas
    if (!d || !d.floors || !d.floors.length) return false;
    loading = true; select(null); wipe();
    var mr = 0, mo = 0; d.floors.forEach(function (f) { (f.rooms || []).forEach(function (r) { mr = Math.max(mr, r.id); }); (f.ops || []).forEach(function (q) { mo = Math.max(mo, q.id); }); });
    nextId = mr + 1; nextOp = mo + 1;
    P.floors = d.floors.map(function (f) { return { rooms: f.rooms || [], ops: f.ops || [], stairs: f.stairs || [] }; });
    var ms = 0; P.floors.forEach(function (f) { f.stairs.forEach(function (s) { ms = Math.max(ms, s.id); }); }); nextSt = ms + 1;
    P.roof = d.roof || P.roof; P.facade = d.facade || P.facade;
    if (d.cfg) { for (var ck2 in P.cfg0) P.cfg[ck2] = d.cfg[ck2] > 0 ? d.cfg[ck2] : P.cfg0[ck2]; P.cfgSpec = d.cfgSpec || {}; applyCfg(); } P.origin = d.origin || 'scratch'; P.originName = d.originName || '';
    build(0); totals(); P.edited = !!d.edited; loading = false; return true;
  }

  function floorsData() { return allFloors().map(function (f) { return { rooms: f.rooms, ops: f.ops || [], stairs: f.stairs || [] }; }); }
  function setCfg(k, v) {
    v = parseFloat(v); if (!(k in P.cfg0) || !(v > 0)) return;
    P.cfg[k] = v; P.cfgSpec[k] = true; applyCfg(); markEdited();
    if (V.on) { build3(); render3(); } root.dispatchEvent(new CustomEvent('bmchange'));
  }
  function resetCfg() { for (var k in P.cfg0) P.cfg[k] = P.cfg0[k]; P.cfgSpec = {}; applyCfg(); if (V.on) { build3(); render3(); } root.dispatchEvent(new CustomEvent('bmchange')); }
  function assumptions() {                                                  // what the plan does not say, so we assumed it, versus what you set
    var c = P.cfg, s = P.cfgSpec, L = [], fl = floorsData(), nr = 0, ns = 0;
    [['wall', 'Ceiling height', c.wall + ' ft'], ['slab', 'Floor slab thickness', c.slab + ' ft'], ['thick', 'Wall thickness', Math.round(c.thick * 12) + ' in'], ['pitch', 'Roof pitch', c.pitch + ':12'], ['overhang', 'Roof overhang', c.overhang + ' ft'], ['sill', 'Window sill height', c.sill + ' ft'], ['winH', 'Window height', c.winH + ' ft'], ['doorH', 'Door height', c.doorH + ' ft']].forEach(function (r) { L.push({ key: r[0], label: r[1], value: r[2], spec: !!s[r[0]] }); });
    fl.forEach(function (f) { f.rooms.forEach(function (r) { nr++; if (r.spec) ns++; }); });
    L.push({ key: 'rooms', label: 'Room sizes', value: ns + ' of ' + nr + ' set by you; the rest are preset or estimated', spec: nr > 0 && ns === nr });
    return L;
  }
  function verifyModel() {
    var fd = floorsData(), g = window.UBCGeom, rp = g ? g.roofPlan(fd, P.cfg, P.roof.type) : null, v = g ? g.verify(fd, P.cfg, P.site, rp) : { errors: [], warnings: [], notes: ['The model checker did not load.'] };
    v.assumed = assumptions(); v.roof = rp ? rp.masses : []; return v;
  }

  select(null); renderFloors(); totals();
  window.UBCBuilder = {
    setLimit: function (sqft, floors, label) { P.limit = sqft || 0; P.maxFloors = floors || 4; P.limitLabel = label || ''; renderFloors(); root.dispatchEvent(new CustomEvent('bmchange')); }, area: areaAll,
    lib: { wallSegs: wallSegs, opsOn: opsOn, geo: geo, compOf: compOf },
    data: function () { return JSON.parse(JSON.stringify({ floors: floorsData(), cfg: P.cfg, roof: P.roof, site: P.site, mode: P.originName })); },
    cfg: function () { return P.cfg; }, setCfg: setCfg, resetCfg: resetCfg, verify: verifyModel, assumptions: assumptions,
    serialize: serialize, restore: restore,                                                      // read-only view, used for testing, plus the hooks the project steps use
    load: loadPlan, summary: summary, setExt: setExt, view: view, redraw: function () { if (V.on) { build3(); render3(); } }, envelope: envelope, canvas: { w: CW, d: CH },
    floors: function () { return P.floors.length; }, floor: function () { return P.cur; }, switchFloor: switchFloor,                                                      // read-only view, used for testing
    rooms: function () { return rooms.map(function (r) { return { id: r.id, k: r.k, n: r.n, x: r.x, y: r.y, w: r.w, d: r.d }; }); },
    openings: function () { return ops.map(function (q) { return { id: q.id, k: q.k, rid: q.rid, edge: q.edge, o: q.o, w: q.w }; }); },
    size: { w: CW, d: CH }
  };
})();
