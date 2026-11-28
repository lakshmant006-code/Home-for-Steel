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
  P.origin = 'scratch'; P.originName = ''; P.edited = false; P.floors = [{ rooms: [], ops: [] }]; P.cur = 0;
  var loading = false;
  function markEdited() { if (!loading) P.edited = true; }
  var ops = [], opEls = {}, selOp = null, nextOp = 1, opDrag = null;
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
  function typeOf(k) { return TYPES.concat(COMP).filter(function (t) { return t.k === k; })[0]; }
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
    }).join('') + '</div></aside><div class="bm-main" id="bmMain">' +
    '<div class="bm-views" role="tablist" aria-label="Plan view"><button type="button" role="tab" class="on" id="bmV2" aria-selected="true">2D plan</button><button type="button" role="tab" id="bmView" aria-selected="false" disabled>3D view</button></div>' +
    '<div class="bm-stage" id="bmStage"><svg id="bmSvg" viewBox="0 0 ' + CW + ' ' + CH + '" role="group" aria-label="Your plan. Drag rooms to attach them to each other.">' +
    '<defs><pattern id="bmG" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="rgba(46,106,142,.13)" stroke-width=".04"/></pattern>' +
    '<pattern id="bmG5" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="rgba(46,106,142,.26)" stroke-width=".06"/></pattern></defs>' +
    '<rect width="' + CW + '" height="' + CH + '" fill="#fff"/><rect width="' + CW + '" height="' + CH + '" fill="url(#bmG)"/><rect width="' + CW + '" height="' + CH + '" fill="url(#bmG5)"/><g id="bmRooms"></g></svg>' +
    '<svg id="bm3" class="bm-3" viewBox="0 0 70 42" hidden role="img" aria-label="Your plan in 3D. Drag to turn it."></svg><p class="bm-empty" id="bmEmpty">Pick a room above to start.<br>Rooms snap together when they touch.</p></div>' +
    '<div class="bm-edit"><div class="bm-sel" id="bmSelName">No room selected</div>' +
    '<label>Width <input id="bmW" type="number" min="' + MIN + '" max="' + MAX + '" step="0.5" disabled> ft</label>' +
    '<label>Depth <input id="bmD" type="number" min="' + MIN + '" max="' + MAX + '" step="0.5" disabled> ft</label>' +
    '<button type="button" class="skb" id="bmRot" disabled>Rotate</button><button type="button" class="skb" id="bmDel" disabled>Remove</button></div>' +
    '<div class="bm-foot"><span class="bm-tot" id="bmTot">No rooms yet</span><span class="bm-msg" id="bmMsg" role="status"></span>' +
    '<span class="bm-act"><button type="button" class="skb" id="bmClear" disabled>Clear</button><button type="button" class="btn" id="bmReq" disabled>Request this plan</button></span></div></div></div>';

  function $(s) { return root.querySelector(s); }
  var svg = $('#bmSvg'), layer = $('#bmRooms'), stage = $('#bmStage'), pal = $('#bmPal'), empty = $('#bmEmpty'),
    inW = $('#bmW'), inD = $('#bmD'), btnRot = $('#bmRot'), btnDel = $('#bmDel'), btnClr = $('#bmClear'), btnReq = $('#bmReq'), selName = $('#bmSelName'), tot = $('#bmTot'), msgEl = $('#bmMsg'), s3 = $('#bm3'), btnView = $('#bmView'), btn2d = $('#bmV2'), floorsEl = $('#bmFloors'), btnFAdd = $('#bmFAdd'), btnFCopy = $('#bmFCopy'), btnFDel = $('#bmFDel');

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
  function drawUnder() {                                                     // the floor below, as a faint dashed outline to line things up
    if (P.cur < 1) { underG.innerHTML = ''; return; }
    underG.innerHTML = P.floors[P.cur - 1].rooms.map(function (r) { return '<rect class="bm-under" x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.d + '"/>'; }).join('');
  }
  function envelope(w, d) {                                                  // buildable area on the lot, drawn when it fits the canvas
    if (!(w > 0 && d > 0) || w > CW || d > CH) { envG.innerHTML = ''; return; }
    envG.innerHTML = '<rect class="bm-env" x="' + (CW - w) / 2 + '" y="' + (CH - d) / 2 + '" width="' + w + '" height="' + d + '"/>';
  }
  var gliding = false, magG = document.createElementNS(NS, 'g'); magG.setAttribute('pointer-events', 'none'); svg.appendChild(magG);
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
        x.vx = (x.vx + dx * .16) * .6; x.vy = (x.vy + dy * .16) * .6;           // pulled toward the target, with some give, like a magnet
        x.v.x += x.vx; x.v.y += x.vy; busy = true; paint(q, { x: x.v.x, y: x.v.y, w: q.w, d: q.d });
      });
      if (busy) requestAnimationFrame(step); else gliding = false;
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
    sm.forEach(function (s) {
      var l = document.createElementNS(NS, 'line'); l.setAttribute('class', 'bm-seam');
      l.setAttribute('x1', s[0]); l.setAttribute('y1', s[1]); l.setAttribute('x2', s[2]); l.setAttribute('y2', s[3]); seams.appendChild(l);
      G.fromTo(l, { opacity: 1, strokeWidth: 7 }, { opacity: 0, strokeWidth: 2, duration: .6, ease: 'power2.out', onComplete: function () { if (l.parentNode) l.parentNode.removeChild(l); } });
    });
  }

  /* ---------- 3D view: the same rooms, raised into a cut-away model you can turn ---------- */
  var V = { on: false, yaw: .62, pitch: 90, mode: 'cut', elev: null }, WALL = 9, LOW = 1.2, FH = 9, raf3 = 0;
  var LINES = { lap: ['h', .75], batten: ['v', 1.2], brick: ['h', .5], metal: ['v', 1.6] };
  var ROOFC = { shingle: '#4b4f55', metal: '#8f98a1', tile: '#b4603f' };
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); }); return 'rgb(' + c.join(',') + ')'; }
  function sched3() { if (!V.on || raf3) return; raf3 = requestAnimationFrame(function () { raf3 = 0; draw3(); }); }
  function flr(i) { return i === P.cur ? { rooms: rooms, ops: ops } : P.floors[i]; }
  function allFloors() { var o = []; for (var i = 0; i < P.floors.length; i++) o.push(flr(i)); return o; }
  function bbox(list) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; list.forEach(function (r) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.d); }); return list.length ? { x0: x0, y0: y0, x1: x1, y1: y1 } : null; }
  function exposed(e, rs, self) {                                            // the parts of a wall that no neighbouring room shares: those are the outside of the house
    var A = e[0], B = e[1], horiz = A[1] === B[1], lo = horiz ? Math.min(A[0], B[0]) : Math.min(A[1], B[1]), hi = horiz ? Math.max(A[0], B[0]) : Math.max(A[1], B[1]), fixed = horiz ? A[1] : A[0], cov = [];
    rs.forEach(function (o) {
      if (o === self) return;
      var on = horiz ? (e[3] < 0 ? Math.abs(o.y + o.d - fixed) < .01 : Math.abs(o.y - fixed) < .01) : (e[2] < 0 ? Math.abs(o.x + o.w - fixed) < .01 : Math.abs(o.x - fixed) < .01);
      if (!on) return;
      var s = Math.max(lo, horiz ? o.x : o.y), f = Math.min(hi, horiz ? o.x + o.w : o.y + o.d); if (f - s > .01) cov.push([s, f]);
    });
    cov.sort(function (p, q) { return p[0] - q[0]; });
    var segs = [], cur = lo; cov.forEach(function (c) { if (c[0] > cur + .01) segs.push([cur, c[0]]); cur = Math.max(cur, c[1]); }); if (hi > cur + .01) segs.push([cur, hi]);
    return segs.map(function (s) { return horiz ? [[s[0], fixed], [s[1], fixed]] : [[fixed, s[0]], [fixed, s[1]]]; });
  }
  function roofFaces(bb, type, zt) {                                         // the roof as flat faces: [[x, y, z], ...]
    var o = type === 'flat' ? .4 : .9, X0 = bb.x0 - o, X1 = bb.x1 + o, Y0 = bb.y0 - o, Y1 = bb.y1 + o, W = X1 - X0, D = Y1 - Y0, F = [];
    if (type === 'flat') {
      var th = .8; F.push([[X0, Y0, zt + th], [X1, Y0, zt + th], [X1, Y1, zt + th], [X0, Y1, zt + th]], [[X0, Y1, zt], [X1, Y1, zt], [X1, Y1, zt + th], [X0, Y1, zt + th]], [[X1, Y0, zt], [X1, Y1, zt], [X1, Y1, zt + th], [X1, Y0, zt + th]], [[X0, Y0, zt], [X1, Y0, zt], [X1, Y0, zt + th], [X0, Y0, zt + th]], [[X0, Y0, zt], [X0, Y1, zt], [X0, Y1, zt + th], [X0, Y0, zt + th]]);
      return F;
    }
    var alongX = type === 'shed' ? true : W >= D, U0 = alongX ? X0 : Y0, U1 = alongX ? X1 : Y1, V0 = alongX ? Y0 : X0, V1 = alongX ? Y1 : X1, cv = (V0 + V1) / 2;
    function m(u, v, z) { return alongX ? [u, v, z] : [v, u, z]; }
    if (type === 'gable') {
      var rz = zt + (V1 - V0) / 2 * .5;
      F.push([m(U0, V0, zt), m(U1, V0, zt), m(U1, cv, rz), m(U0, cv, rz)], [m(U0, V1, zt), m(U1, V1, zt), m(U1, cv, rz), m(U0, cv, rz)], [m(U0, V0, zt), m(U0, V1, zt), m(U0, cv, rz)], [m(U1, V0, zt), m(U1, V1, zt), m(U1, cv, rz)]);
    } else if (type === 'hip') {
      var ins = Math.min((V1 - V0) / 2, (U1 - U0) / 2), hz = zt + ins * .55;
      F.push([m(U0, V0, zt), m(U1, V0, zt), m(U1 - ins, cv, hz), m(U0 + ins, cv, hz)], [m(U0, V1, zt), m(U1, V1, zt), m(U1 - ins, cv, hz), m(U0 + ins, cv, hz)], [m(U0, V0, zt), m(U0, V1, zt), m(U0 + ins, cv, hz)], [m(U1, V0, zt), m(U1, V1, zt), m(U1 - ins, cv, hz)]);
    } else {
      var zh = zt + (V1 - V0) * .22;
      F.push([m(U0, V0, zh), m(U1, V0, zh), m(U1, V1, zt), m(U0, V1, zt)], [m(U0, V0, zt), m(U1, V0, zt), m(U1, V0, zh), m(U0, V0, zh)], [m(U0, V0, zt), m(U0, V1, zt), m(U0, V0, zh)], [m(U1, V0, zt), m(U1, V1, zt), m(U1, V0, zh)]);
    }
    return F;
  }
  function draw3() {
    var ext = V.mode === 'ext', fls = allFloors(), nf = fls.length;
    var cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), ph = V.pitch * Math.PI / 180, sp = Math.sin(ph), cp = Math.cos(ph);
    var lift = Math.min(1, (90 - V.pitch) / (ext ? 25 : 35));                // walls rise while the view tilts
    var every = []; fls.forEach(function (f) { every = every.concat(f.rooms); });
    var bb = bbox(every), cxm = CW / 2, cym = CH / 2, mx = 0;
    if (bb) { cxm = (bb.x0 + bb.x1) / 2; cym = (bb.y0 + bb.y1) / 2; mx = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 2; }
    var rad = Math.max(14, mx + 4), topH = nf * FH + (ext ? 7 : 0);
    function rot(x, y) { var dx = x - cxm, dy = y - cym; return [dx * cy - dy * sy, dx * sy + dy * cy]; }
    function pr(x, y, z) { var q = rot(x, y); return [q[0], q[1] * sp - z * cp, q[1]]; }
    var vbh = 2 * rad * .78 + topH * cp * .85, vbw = vbh * (CW / CH);
    s3.setAttribute('viewBox', (-vbw / 2) + ' ' + (-vbh / 2 - 1.5 - topH * cp * .45) + ' ' + vbw + ' ' + vbh);
    function P2(a) { return a.map(function (q) { return q[0].toFixed(2) + ',' + q[1].toFixed(2); }).join(' '); }
    var out = '';
    if (ext && bb) out += '<polygon points="' + P2([pr(bb.x0 - 6, bb.y0 - 6, 0), pr(bb.x1 + 6, bb.y0 - 6, 0), pr(bb.x1 + 6, bb.y1 + 6, 0), pr(bb.x0 - 6, bb.y1 + 6, 0)]) + '" fill="#e6ebee"/>';
    var topIdx = -1; fls.forEach(function (f, i) { if (f.rooms.length) topIdx = i; });
    fls.forEach(function (fl, f) {
      var zo = f * FH * lift, rs = fl.rooms, os = fl.ops, floorsS = [], walls = [], labels = [];
      rs.forEach(function (r) {
        var A = [r.x, r.y], B = [r.x + r.w, r.y], C = [r.x + r.w, r.y + r.d], D = [r.x, r.y + r.d];
        if (!ext) floorsS.push('<polygon points="' + P2([A, B, C, D].map(function (q) { return pr(q[0], q[1], zo); })) + '" fill="' + r.c + '" stroke="#000" stroke-width=".14"/>');
        [[A, B, 0, -1], [B, C, 1, 0], [C, D, 0, 1], [D, A, -1, 0]].forEach(function (e) {   // outward normal (nx, ny) in plan space
          var nx = e[2], ny = e[3], front = nx * sy + ny * cy > .001, h = ((front && !ext) ? LOW : WALL) * lift;
          var segs = ext ? exposed(e, rs, r) : [[e[0], e[1]]];
          segs.forEach(function (sg) {
            var a = pr(sg[0][0], sg[0][1], zo), b = pr(sg[1][0], sg[1][1], zo), b2 = pr(sg[1][0], sg[1][1], zo + h), a2 = pr(sg[0][0], sg[0][1], zo + h);
            var horiz = sg[0][1] === sg[1][1], cut = '';                     // doors and windows that sit in this stretch of wall
            os.forEach(function (op) {
              var orr = null; rs.forEach(function (q) { if (q.id === op.rid) orr = q; }); if (!orr) return;
              var q = geo(orr, op); if ((q.tx !== 0) !== horiz) return;
              var onLine = horiz ? Math.abs(q.cy - sg[0][1]) < .05 && q.cx >= Math.min(sg[0][0], sg[1][0]) - .05 && q.cx <= Math.max(sg[0][0], sg[1][0]) + .05 : Math.abs(q.cx - sg[0][0]) < .05 && q.cy >= Math.min(sg[0][1], sg[1][1]) - .05 && q.cy <= Math.max(sg[0][1], sg[1][1]) + .05;
              if (!onLine) return;
              var c = compOf(op.k), z0 = c.sill * lift, z1 = Math.min((c.sill + c.h) * lift, h); if (z1 - z0 < .05) return;
              var h2 = op.w / 2, p1 = pr(q.cx - q.tx * h2, q.cy - q.ty * h2, zo + z0), p2 = pr(q.cx + q.tx * h2, q.cy + q.ty * h2, zo + z0), p3 = pr(q.cx + q.tx * h2, q.cy + q.ty * h2, zo + z1), p4 = pr(q.cx - q.tx * h2, q.cy - q.ty * h2, zo + z1);
              cut += '<polygon points="' + P2([p1, p2, p3, p4]) + '" fill="' + (op.k === 'door' ? (ext ? '#6b4f3a' : '#d9d9d9') : (ext ? '#cfe3ee' : '#fff')) + '" stroke="#000" stroke-width=".12"/>' + (op.k === 'window' && z1 - z0 > .5 ? '<polyline points="' + P2([pr(q.cx, q.cy, zo + z0), pr(q.cx, q.cy, zo + z1)]) + '" stroke="#000" stroke-width=".06" fill="none"/>' : '');
            });
            var fill = ext ? shade(P.facade.color, front ? .97 : (nx ? .82 : .91)) : shade(r.c, front ? .97 : (nx ? .82 : .91)), lines = '';
            var st = ext ? LINES[P.facade.style] : null;
            if (st && h > 1) {                                               // siding, board and batten, brick or panel lines on the outside
              var d = '', L = Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]), z, i, n, tt, pa, pb;
              if (st[0] === 'h') { for (z = st[1]; z < h - .05; z += st[1]) { pa = pr(sg[0][0], sg[0][1], zo + z); pb = pr(sg[1][0], sg[1][1], zo + z); d += 'M' + pa[0].toFixed(2) + ',' + pa[1].toFixed(2) + 'L' + pb[0].toFixed(2) + ',' + pb[1].toFixed(2); } }
              else { n = Math.floor(L / st[1]); for (i = 1; i < n; i++) { tt = i / n; var xx = sg[0][0] + (sg[1][0] - sg[0][0]) * tt, yy = sg[0][1] + (sg[1][1] - sg[0][1]) * tt; pa = pr(xx, yy, zo); pb = pr(xx, yy, zo + h); d += 'M' + pa[0].toFixed(2) + ',' + pa[1].toFixed(2) + 'L' + pb[0].toFixed(2) + ',' + pb[1].toFixed(2); } }
              if (d) lines = '<path d="' + d + '" stroke="rgba(0,0,0,.2)" stroke-width=".05" fill="none"/>';
            }
            walls.push({ d: rot((sg[0][0] + sg[1][0]) / 2, (sg[0][1] + sg[1][1]) / 2)[1], s: '<polygon points="' + P2([a, b, b2, a2]) + '" fill="' + fill + '" stroke="#000" stroke-width=".14" stroke-linejoin="round"/>' + lines + cut });
          });
        });
        if (!ext) {
          var c0 = pr(r.x + r.w / 2, r.y + r.d / 2, zo), fs = Math.max(.9, Math.min(1.5, Math.min(r.w, r.d) / 5.2));
          if (r.w >= 3.5) labels.push('<text x="' + c0[0].toFixed(2) + '" y="' + (c0[1] + fs * .3).toFixed(2) + '" text-anchor="middle" style="font:600 ' + fs + 'px Inter,sans-serif;fill:#0B2233;paint-order:stroke;stroke:rgba(255,255,255,.85);stroke-width:.25px">' + r.n + '</text>');
        }
      });
      walls.sort(function (p, q) { return p.d - q.d; });
      out += floorsS.join('') + walls.map(function (w) { return w.s; }).join('') + labels.join('');
      if (ext && f < topIdx) out += rs.map(function (r) {                    // a flat top over the rooms of a lower floor that nothing stands on
        var zt = zo + WALL * lift; return '<polygon points="' + P2([[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.d], [r.x, r.y + r.d]].map(function (q) { return pr(q[0], q[1], zt); })) + '" fill="#cfd3d6" stroke="#000" stroke-width=".12"/>';
      }).join('');
    });
    if (ext && topIdx > -1) {                                                // roof over the top floor
      var rb = bbox(fls[topIdx].rooms), zt = (topIdx + 1) * FH * Math.max(lift, 0), base = ROOFC[P.roof.mat] || ROOFC.shingle, L0 = [-.35, -.5, .8], ll = Math.hypot(L0[0], L0[1], L0[2]);
      var faces = roofFaces(rb, P.roof.type, (topIdx + 1) * FH * lift).map(function (fc) {
        var pa = fc[0], pb = fc[1], pc = fc[2], ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2], vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1, dot = Math.abs((nx * L0[0] + ny * L0[1] + nz * L0[2]) / (nl * ll));
        var dep = 0; fc.forEach(function (q) { dep += rot(q[0], q[1])[1] * cp + q[2] * sp; });
        return { d: dep / fc.length, s: '<polygon points="' + P2(fc.map(function (q) { return pr(q[0], q[1], q[2]); })) + '" fill="' + shade(base, .6 + .5 * dot) + '" stroke="#000" stroke-width=".12" stroke-linejoin="round"/>' };
      });
      faces.sort(function (p, q) { return p.d - q.d; });
      out += faces.map(function (q) { return q.s; }).join('');
    }
    s3.innerHTML = out;
  }
  function tweenView(pitch, yaw, dur) {
    if (G && !RM) { G.killTweensOf(V); G.to(V, { pitch: pitch, yaw: yaw, duration: dur || .9, ease: 'power3.inOut', onUpdate: draw3, onComplete: draw3 }); }
    else { V.pitch = pitch; V.yaw = yaw; draw3(); }
  }
  function set3(on) {
    if (on === V.on) return; V.on = on; btnView.classList.toggle('on', on); btn2d.classList.toggle('on', !on); btnView.setAttribute('aria-selected', on ? 'true' : 'false'); btn2d.setAttribute('aria-selected', on ? 'false' : 'true');
    stage.classList.toggle('is3', on);
    if (on) { select(null); s3.removeAttribute('hidden'); V.pitch = 90; V.yaw = 0; empty.hidden = true; draw3(); }
    else { empty.hidden = rooms.length > 0; }
    var to = on ? (V.mode === 'ext' ? { pitch: 40, yaw: .62 } : { pitch: 52, yaw: .62 }) : { pitch: 90, yaw: 0 };
    if (G && !RM) { G.killTweensOf(V); G.to(V, { pitch: to.pitch, yaw: to.yaw, duration: 1.1, ease: 'power3.inOut', onUpdate: draw3, onComplete: function () { if (!on) s3.setAttribute('hidden', ''); else draw3(); } }); }
    else { V.pitch = to.pitch; V.yaw = to.yaw; if (!on) s3.setAttribute('hidden', ''); else draw3(); }
  }
  function setExt(on) {                                                      // exterior mode: full walls, roof and wall style, with the elevation views
    V.elev = null;
    if (on) { V.mode = 'ext'; if (!V.on) set3(true); else tweenView(40, .62, .9); }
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
    tot.textContent = rooms.length ? rooms.length + (rooms.length > 1 ? ' rooms' : ' room') + ' · ' + area.toLocaleString() + ' sq ft' + (nd ? ' · ' + nd + (nd > 1 ? ' doors' : ' door') : '') + (nw ? ' · ' + nw + (nw > 1 ? ' windows' : ' window') : '') : 'No rooms yet';
    var any = allFloors().some(function (f) { return f.rooms.length; });
    empty.hidden = rooms.length > 0 || V.on; btnView.disabled = !any; if (!any && V.on) set3(false); sched3(); markEdited(); renderFloors(); root.dispatchEvent(new CustomEvent('bmchange')); btnClr.disabled = !rooms.length; btnReq.disabled = !rooms.length;
  }
  function select(id) {
    sel = id; if (selOp) { selOp = null; Object.keys(opEls).forEach(function (k) { opEls[k].g.classList.remove('sel'); }); }
    rooms.forEach(function (r) { els[r.id].g.classList.toggle('sel', r.id === id); });
    var r = id ? get(id) : null;
    selName.textContent = r ? r.n : 'No room selected';
    [inW, inD, btnRot, btnDel].forEach(function (x) { x.disabled = !r; });
    inW.value = r ? fmt(r.w) : ''; inD.value = r ? fmt(r.d) : '';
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
    var t = typeOf(k); if (!t) return null;
    if (V.on) set3(false);
    var spot;
    var from = null;
    if (at) { var c = { x: at.x - t.w / 2, y: at.y - t.d / 2, w: t.w, d: t.d }, s = magnet(c, 0); from = { x: c.x, y: c.y }; c.x = s.x; c.y = s.y; spot = free(c, 0) ? c : findSpot(t.w, t.d, at, 0); }
    else spot = findSpot(t.w, t.d, null, 0);
    if (!spot) { msg('No space left on the canvas. Remove or shrink a room first.'); return null; }
    var r = { id: nextId++, k: k, n: uniqueName(t), c: t.c, x: spot.x, y: spot.y, w: t.w, d: t.d };
    rooms.push(r); mk(r);
    if (from && !nofly && G && !RM) { els[r.id].v.x = from.x; els[r.id].v.y = from.y; glide(r); } else paint(r);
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
    var x = center ? r.x + (r.w - w) / 2 : r.x, y = center ? r.y + (r.d - d) / 2 : r.y;
    x = Math.max(0, Math.min(CW - w, Math.round(x * 2) / 2)); y = Math.max(0, Math.min(CH - d, Math.round(y * 2) / 2));
    var c = { x: x, y: y, w: w, d: d };
    if (!free(c, r.id)) {
      var s = findSpot(w, d, { x: r.x + r.w / 2, y: r.y + r.d / 2 }, r.id);
      if (!s) { msg('There is no room for that size here. Move or shrink another room.'); inW.value = fmt(r.w); inD.value = fmt(r.d); return false; }
      c.x = s.x; c.y = s.y;
    }
    var from = { x: r.x, y: r.y, w: r.w, d: r.d };
    r.x = c.x; r.y = c.y; r.w = w; r.d = d;
    if (G && !RM) { G.killTweensOf(from); G.to(from, { x: r.x, y: r.y, w: r.w, d: r.d, duration: .35, ease: 'power3.out', onUpdate: function () { paint(r, from); }, onComplete: function () { paint(r); } }); }
    else paint(r);
    totals(); return true;
  }

  /* ---------- the size boxes ---------- */
  function onSize() {
    var r = sel && get(sel); if (!r) return;
    var w = parseFloat(inW.value), d = parseFloat(inD.value);
    if (!(w >= MIN && w <= MAX && d >= MIN && d <= MAX)) return;             // wait until the typed number is valid
    if (Math.abs(w - r.w) < EPS && Math.abs(d - r.d) < EPS) return;
    resizeTo(r, w, d, false);
  }
  function clampBox(inp) { var v = parseFloat(inp.value); if (isNaN(v)) { var r = sel && get(sel); if (r) inp.value = fmt(inp === inW ? r.w : r.d); return; } inp.value = fmt(Math.max(MIN, Math.min(MAX, v))); onSize(); }
  inW.addEventListener('input', onSize); inD.addEventListener('input', onSize);
  inW.addEventListener('change', function () { clampBox(inW); }); inD.addEventListener('change', function () { clampBox(inD); });
  btnRot.addEventListener('click', function () { var r = sel && get(sel); if (r && resizeTo(r, r.d, r.w, true)) { inW.value = fmt(r.w); inD.value = fmt(r.d); } });
  btnDel.addEventListener('click', function () { if (selOp) removeOp(selOp); else if (sel) removeRoom(sel); });
  btnClr.addEventListener('click', function () { select(null); wipe(); rooms = []; ops = []; P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops; totals(); msg('Cleared this floor.'); });
  btnReq.addEventListener('click', function () {
    if (!rooms.length) return;
    var area = Math.round(rooms.reduce(function (s, r) { return s + r.w * r.d; }, 0));
    var line = 'My layout from the home page builder (' + rooms.length + ' room' + (rooms.length > 1 ? 's' : '') + ', about ' + area + ' sq ft): ' + rooms.map(function (r) { return r.n + " " + fmt(r.w) + "' x " + fmt(r.d) + "'"; }).join('; ') + '.' + (ops.length ? ' With ' + ops.filter(function (q) { return q.k === 'door'; }).length + ' door(s) and ' + ops.filter(function (q) { return q.k === 'window'; }).length + ' window(s).' : '');
    var m = document.getElementById('m'); if (m) m.value = (m.value ? m.value + '\n\n' : '') + line;
    location.hash = '#contact';
  });

  /* ---------- dragging a placed room ---------- */
  stage.addEventListener('pointerdown', function (e) {
    var oh = e.target.closest && e.target.closest('.bm-op');
    if (oh) { var op = getOp(+oh.getAttribute('data-op')); if (!op || e.button > 0) return; selectOp(op.id); opDrag = { op: op, moved: false }; try { oh.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
    var g = e.target.closest && e.target.closest('.bm-hit');
    if (!g) { if (sel || selOp) select(null); return; }
    if (e.button > 0) return;
    var id = +g.getAttribute('data-id'), r = get(id); if (!r) return;
    select(id);
    var p = pt(e); els[id].g.classList.add('lift'); drag = { touch: contact(r, id) > 0, id: id, ox: p.x - r.x, oy: p.y - r.y, sx: r.x, sy: r.y, moved: false, g: g };
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  });
  stage.addEventListener('pointermove', function (e) {
    if (opDrag) { moveOp(e); return; }
    if (!drag) return;
    var r = get(drag.id); if (!r) return;
    var p = pt(e), s = magnet({ x: p.x - drag.ox, y: p.y - drag.oy, w: r.w, d: r.d }, r.id);
    if (Math.abs(s.x - r.x) > 0 || Math.abs(s.y - r.y) > 0) drag.moved = true;
    showMag(r, s);
    var had = drag.touch; r.x = s.x; r.y = s.y; glide(r);
    var now = free(r, r.id) && contact(r, r.id) > 0; if (now && !had) stick(r); drag.touch = now;
    els[r.id].g.classList.toggle('bad', !free(r, r.id));
  });
  function endDrag() {
    if (opDrag) { if (opDrag.moved) markEdited(); opDrag = null; return; }
    if (!drag) return;
    magG.innerHTML = '';
    if (drag.moved) { markEdited(); root.dispatchEvent(new CustomEvent('bmchange')); }
    var r = get(drag.id);
    if (r) {
      els[r.id].g.classList.remove('bad'); els[r.id].g.classList.remove('lift');
      if (!free(r, r.id)) { r.x = drag.sx; r.y = drag.sy; glide(r); msg('Rooms cannot overlap. Drag it next to the other room instead.'); }
    }
    drag = null;
  }
  stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('keydown', function (e) {                           // keyboard: arrows move the focused room, Delete removes it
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
    if (free(c, r.id)) { r.x = c.x; r.y = c.y; paint(r); } else msg('Rooms cannot overlap.');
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
      if (tt && !tt.comp && e.clientX >= br.left && e.clientX <= br.right && e.clientY >= br.top && e.clientY <= br.bottom) {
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
    els = {}; opEls = {}; seams.innerHTML = ''; sel = null; selOp = null;
  }
  function build(i) {                                                        // put floor i on the canvas
    P.cur = i; rooms = P.floors[i].rooms; ops = P.floors[i].ops; els = {}; opEls = {};
    rooms.forEach(function (r) { mk(r); paint(r); });
    ops.forEach(function (q) { mkOp(q); var rr = get(q.rid); if (rr) paintOp(q, rr); });
    drawUnder(); select(null);
  }
  function switchFloor(i) {
    if (i === P.cur || !P.floors[i]) return;
    loading = true; select(null); P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops; wipe(); build(i); totals(); loading = false;
    if (G && !RM) G.from(stage, { opacity: .55, duration: .35, ease: 'power2.out' });
  }
  function addFloor(copy) {
    if (P.floors.length >= 4) { msg('Up to 4 floors.'); return; }
    P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops;
    var nf = { rooms: [], ops: [] };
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
    btnFAdd.disabled = P.floors.length >= 4; btnFCopy.disabled = P.floors.length >= 4 || !rooms.length; btnFDel.disabled = P.floors.length < 2;
  }
  floorsEl.addEventListener('click', function (e) { var b = e.target.closest('.bm-f'); if (b) switchFloor(+b.getAttribute('data-f')); });
  btnFAdd.addEventListener('click', function () { addFloor(false); });
  btnFCopy.addEventListener('click', function () { addFloor(true); });
  btnFDel.addEventListener('click', removeFloor);

  /* load a whole plan: floors of rooms (in feet) with doors and windows given as points that snap to the nearest wall */
  function loadPlan(plan) {
    loading = true; select(null); wipe(); nextId = 1; nextOp = 1;
    var fl = [], skipped = 0, kept = 0;
    (plan.floors || []).forEach(function (f) {
      var fr = { rooms: [], ops: [] };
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
      fl.push(fr);
    });
    if (!fl.length) fl = [{ rooms: [], ops: [] }];
    P.floors = fl; P.origin = plan.origin || 'plan'; P.originName = plan.name || '';
    build(0); totals(); P.edited = false; loading = false;
    if (G && !RM) G.from(layer, { opacity: 0, duration: .5, ease: 'power2.out' });
    return { rooms: kept, skipped: skipped };
  }
  function summary() {
    var fl = allFloors().map(function (f, i) {
      var a = 0, nd = 0; f.rooms.forEach(function (r) { a += r.w * r.d; }); f.ops.forEach(function (q) { if (q.k === 'door') nd++; });
      return { name: 'Floor ' + (i + 1), rooms: f.rooms.length, area: Math.round(a), doors: nd, windows: f.ops.length - nd, names: f.rooms.map(function (r) { return r.n; }) };
    });
    var every = []; allFloors().forEach(function (f) { every = every.concat(f.rooms); }); var bb = bbox(every), tot = 0; fl.forEach(function (f) { tot += f.area; });
    var g = P.floors.length ? flr(0).rooms : [], ga = 0; g.forEach(function (r) { ga += r.w * r.d; });
    return { floors: fl, area: tot, ground: Math.round(ga), foot: bb ? { w: bb.x1 - bb.x0, d: bb.y1 - bb.y0 } : null, rooms: every.length };
  }

  function serialize() {
    P.floors[P.cur].rooms = rooms; P.floors[P.cur].ops = ops;
    return { v: 1, floors: P.floors, site: P.site, roof: P.roof, facade: P.facade, origin: P.origin, originName: P.originName, edited: P.edited };
  }
  function restore(d) {                                                      // put a saved project back on the canvas
    if (!d || !d.floors || !d.floors.length) return false;
    loading = true; select(null); wipe();
    var mr = 0, mo = 0; d.floors.forEach(function (f) { (f.rooms || []).forEach(function (r) { mr = Math.max(mr, r.id); }); (f.ops || []).forEach(function (q) { mo = Math.max(mo, q.id); }); });
    nextId = mr + 1; nextOp = mo + 1;
    P.floors = d.floors.map(function (f) { return { rooms: f.rooms || [], ops: f.ops || [] }; });
    P.roof = d.roof || P.roof; P.facade = d.facade || P.facade; P.origin = d.origin || 'scratch'; P.originName = d.originName || '';
    build(0); totals(); P.edited = !!d.edited; loading = false; return true;
  }

  select(null); renderFloors(); totals();
  window.UBCBuilder = {
    serialize: serialize, restore: restore,                                                      // read-only view, used for testing, plus the hooks the project steps use
    load: loadPlan, summary: summary, setExt: setExt, view: view, redraw: function () { if (V.on) draw3(); }, envelope: envelope, canvas: { w: CW, d: CH },
    floors: function () { return P.floors.length; }, floor: function () { return P.cur; }, switchFloor: switchFloor,                                                      // read-only view, used for testing
    rooms: function () { return rooms.map(function (r) { return { id: r.id, k: r.k, n: r.n, x: r.x, y: r.y, w: r.w, d: r.d }; }); },
    openings: function () { return ops.map(function (q) { return { id: q.id, k: q.k, rid: q.rid, edge: q.edge, o: q.o, w: q.w }; }); },
    size: { w: CW, d: CH }
  };
})();
