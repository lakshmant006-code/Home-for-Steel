/* Deterministic building geometry for the builder: roofs from the building's masses, and the model checks.
   No drawing code here, only plain numbers in feet, so it can be tested on its own.

   Roofs: every building mass (a rectangle of rooms) gets a roof solid made of planes (gable, hip, shed or flat). The roof surface of the whole building is
   the upper envelope of those solids, worked out by exact convex-polygon clipping, so hips, ridges and valleys fall out of the maths and no two faces overlap.
   This is the same idea as a straight-skeleton roof for rectilinear plans (see CGAL's straight skeleton), done for rectangles only.

   Checks: rules of thumb from the International Residential Code (IRC) are used where the plan gives no information. They are assumptions, not a code review. */
(function (root) {
  'use strict';
  var EPS = 1e-6;

  /* ---------- polygon clipping ---------- */
  function clipHalf(poly, f) {                                               // keep the part of a convex polygon where f(p) >= 0
    var out = [], n = poly.length, i;
    for (i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n], fa = f(a), fb = f(b);
      if (fa >= -1e-9) out.push(a);
      if ((fa >= -1e-9) !== (fb >= -1e-9)) { var t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  function area(poly) { var s = 0, n = poly.length, i; for (i = 0; i < n; i++) { var a = poly[i], b = poly[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
  function subtractConvex(F, hps) {                                          // F minus a convex region (the intersection of half-planes hps), as convex pieces
    var pieces = [], cur = F;
    for (var i = 0; i < hps.length && cur.length >= 3; i++) {
      var h = hps[i], inside = clipHalf(cur, h), outside = clipHalf(cur, function (p) { return -h(p); });
      if (outside.length >= 3 && area(outside) > 1e-5) pieces.push(outside);
      cur = inside;
    }
    return pieces;
  }
  function rectPoly(r) { return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; }
  function inRect(r, x, y, e) { e = e || 0; return x > r[0] + e && x < r[2] - e && y > r[1] + e && y < r[3] - e; }

  /* ---------- masses: rectangles of rooms, merged where they line up ---------- */
  function mergeRects(rects) {
    var rs = rects.map(function (r) { return r.slice(); }), changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < rs.length && !changed; i++) for (var j = i + 1; j < rs.length && !changed; j++) {
        var a = rs[i], b = rs[j];
        if (Math.abs(a[1] - b[1]) < EPS && Math.abs(a[3] - b[3]) < EPS && (Math.abs(a[2] - b[0]) < EPS || Math.abs(b[2] - a[0]) < EPS)) { rs[i] = [Math.min(a[0], b[0]), a[1], Math.max(a[2], b[2]), a[3]]; rs.splice(j, 1); changed = true; }
        else if (Math.abs(a[0] - b[0]) < EPS && Math.abs(a[2] - b[2]) < EPS && (Math.abs(a[3] - b[1]) < EPS || Math.abs(b[3] - a[1]) < EPS)) { rs[i] = [a[0], Math.min(a[1], b[1]), a[2], Math.max(a[3], b[3])]; rs.splice(j, 1); changed = true; }
      }
    }
    return rs;
  }
  function subRect(r, holes) {                                               // rectangle [x0,y0,x1,y1] minus rectangles
    var out = [r];
    holes.forEach(function (h) {
      var next = [];
      out.forEach(function (q) {
        var ix0 = Math.max(q[0], h[0]), ix1 = Math.min(q[2], h[2]), iy0 = Math.max(q[1], h[1]), iy1 = Math.min(q[3], h[3]);
        if (ix1 <= ix0 + EPS || iy1 <= iy0 + EPS) { next.push(q); return; }
        if (iy0 > q[1] + EPS) next.push([q[0], q[1], q[2], iy0]);
        if (iy1 < q[3] - EPS) next.push([q[0], iy1, q[2], q[3]]);
        if (ix0 > q[0] + EPS) next.push([q[0], iy0, ix0, iy1]);
        if (ix1 < q[2] - EPS) next.push([ix1, iy0, q[2], iy1]);
      });
      out = next;
    });
    return out;
  }
  function roomRect(r) { return [r.x, r.y, r.x + r.w, r.y + r.d]; }
  function roofRooms(f) { return (f.rooms || []).filter(function (r) { return r.kind !== 'courtyard' && r.kind !== 'balcony'; }); }

  /* ---------- one roof solid ---------- */
  function plane(a, b, c) { return { a: a, b: b, c: c }; }
  function zAt(p, x, y) { return p.a * x + p.b * y + p.c; }
  function solid(m, cfg) {
    var r = m.rect, p = cfg.pitch / 12, zt = m.zt, o = cfg.overhang, ov = m.ov, type = m.style, pl = [];
    if (type === 'hip') pl = [plane(p, 0, zt - p * r[0]), plane(-p, 0, zt + p * r[2]), plane(0, p, zt - p * r[1]), plane(0, -p, zt + p * r[3])];
    else if (type === 'gable') pl = m.alongX ? [plane(0, p, zt - p * r[1]), plane(0, -p, zt + p * r[3])] : [plane(p, 0, zt - p * r[0]), plane(-p, 0, zt + p * r[2])];
    else if (type === 'shed') { var ps = Math.max(.2, p / 2); pl = [m.high === 'n' ? plane(0, -ps, zt + ps * r[3]) : m.high === 's' ? plane(0, ps, zt - ps * r[1]) : m.high === 'w' ? plane(-ps, 0, zt + ps * r[2]) : plane(ps, 0, zt - ps * r[0])]; }
    else pl = [plane(0, 0, zt + .35)];
    return { rect: r, R: [r[0] - ov[0], r[1] - ov[1], r[2] + ov[2], r[3] + ov[3]], planes: pl, m: m, type: type };
  }
  function planeFaces(S) {                                                   // the region of the footprint where each plane is the lowest one
    var out = [];
    S.planes.forEach(function (pk, k) {
      var poly = rectPoly(S.R);
      S.planes.forEach(function (pj, j) { if (j === k || poly.length < 3) return; poly = clipHalf(poly, function (q) { return (pj.a - pk.a) * q[0] + (pj.b - pk.b) * q[1] + (pj.c - pk.c); }); });
      if (poly.length >= 3 && area(poly) > 1e-5) out.push({ poly: poly, pl: pk });
    });
    return out;
  }
  function dominators(N, fp, bias) {                                         // half-planes of the region where solid N is above plane fp
    var R = N.R, h = [function (q) { return q[0] - R[0]; }, function (q) { return R[2] - q[0]; }, function (q) { return q[1] - R[1]; }, function (q) { return R[3] - q[1]; }];
    N.planes.forEach(function (pn) { h.push(function (q) { return (pn.a - fp.a) * q[0] + (pn.b - fp.b) * q[1] + (pn.c - fp.c) - bias; }); });
    return h;
  }

  /* ---------- the roof of a whole building ---------- */
  var STYLES = ['gable', 'cross', 'hip', 'shed', 'flat', 'combo'];
  function roofPlan(floors, cfg, style) {
    var fh = cfg.wall + cfg.slab, topIdx = -1, masses = [], notes = [];
    floors.forEach(function (f, i) { if (roofRooms(f).length) topIdx = i; });
    if (topIdx < 0) return { faces: [], masses: [], notes: ['There are no rooms to roof.'], H: function () { return null; } };
    floors.forEach(function (f, i) {
      if (i > topIdx) return;
      var rects = mergeRects(roofRooms(f).map(roomRect)), upper = i < topIdx ? roofRooms(floors[i + 1]).map(roomRect) : [];
      if (i < topIdx) { var ex = []; rects.forEach(function (r) { subRect(r, upper).forEach(function (q) { if (q[2] - q[0] >= 3 - EPS && q[3] - q[1] >= 3 - EPS) ex.push(q); else if ((q[2] - q[0]) * (q[3] - q[1]) > .5) notes.push('A small exposed strip on floor ' + (i + 1) + ' has no roof.'); }); }); rects = mergeRects(ex); }
      rects.forEach(function (r) { masses.push({ f: i, rect: r, zt: i * fh + cfg.wall, top: i === topIdx, upper: upper }); });
    });
    var maxTop = 0; masses.forEach(function (m) { if (m.top) maxTop = Math.max(maxTop, (m.rect[2] - m.rect[0]) * (m.rect[3] - m.rect[1])); });
    masses.forEach(function (m) {
      var r = m.rect, W = r[2] - r[0], D = r[3] - r[1], a = W * D;
      m.alongX = W >= D; m.main = m.top && a >= maxTop - EPS;
      if (m.top) m.style = style === 'cross' || style === 'gable' ? 'gable' : style === 'combo' ? (m.main ? 'gable' : 'hip') : style;
      else {                                                                  // a lower roof leans against the wall above it, or follows the main style
        var side = null;
        m.upper.forEach(function (u) {
          var ox = Math.min(r[2], u[2]) - Math.max(r[0], u[0]), oy = Math.min(r[3], u[3]) - Math.max(r[1], u[1]);
          if (Math.abs(r[3] - u[1]) < EPS && ox > 2) side = 's'; else if (Math.abs(r[1] - u[3]) < EPS && ox > 2) side = 'n'; else if (Math.abs(r[2] - u[0]) < EPS && oy > 2) side = 'e'; else if (Math.abs(r[0] - u[2]) < EPS && oy > 2) side = 'w';
        });
        if (side) { m.style = 'shed'; m.high = side; } else m.style = style === 'flat' ? 'flat' : style === 'shed' ? 'shed' : style === 'hip' || style === 'combo' ? 'hip' : 'gable';
        if (m.style === 'shed' && !m.high) m.high = 'n';
      }
    });
    var orig = masses.map(function (m) { return m.rect.slice(); });
    if (style === 'cross' || style === 'hip' || style === 'combo') {          // wings run into the main roof so the ridges meet in valleys
      masses.forEach(function (m, i) {
        if (m.main || m.style === 'flat' || m.style === 'shed') return;
        masses.forEach(function (n, j) {
          if (i === j || n.f !== m.f) return; var r = m.rect, q = orig[j], nAlongX = (q[2] - q[0]) >= (q[3] - q[1]);
          if (m.alongX && !nAlongX && Math.abs(r[2] - q[0]) < EPS && r[1] >= q[1] - EPS && r[3] <= q[3] + EPS) m.rect[2] = r[2] + (q[2] - q[0]) / 2;
          else if (m.alongX && !nAlongX && Math.abs(r[0] - q[2]) < EPS && r[1] >= q[1] - EPS && r[3] <= q[3] + EPS) m.rect[0] = r[0] - (q[2] - q[0]) / 2;
          else if (!m.alongX && nAlongX && Math.abs(r[3] - q[1]) < EPS && r[0] >= q[0] - EPS && r[2] <= q[2] + EPS) m.rect[3] = r[3] + (q[3] - q[1]) / 2;
          else if (!m.alongX && nAlongX && Math.abs(r[1] - q[3]) < EPS && r[0] >= q[0] - EPS && r[2] <= q[2] + EPS) m.rect[1] = r[1] - (q[3] - q[1]) / 2;
        });
      });
    }
    masses.forEach(function (m, i) {                                          // eaves stick out on free sides only
      var r = orig[i], o = cfg.overhang, mid = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], probes = [[r[0] - .06, mid[1]], [mid[0], r[1] - .06], [r[2] + .06, mid[1]], [mid[0], r[3] + .06]];
      m.ov = probes.map(function (pt) {
        var hit = false; orig.forEach(function (q, j) { if (j !== i && masses[j].f === m.f && inRect(q, pt[0], pt[1])) hit = true; });
        m.upper.forEach(function (u) { if (inRect(u, pt[0], pt[1])) hit = true; });
        return hit ? 0 : o;
      });
      if (m.style === 'shed') { /* the high side meets the wall */ }
    });
    var solids = masses.map(function (m) { return solid(m, cfg); }), faces = [];
    solids.forEach(function (S, i) {
      planeFaces(S).forEach(function (F) {
        var pieces = [F.poly];
        solids.forEach(function (N, j) {
          if (j === i || !pieces.length) return;
          var hps = dominators(N, F.pl, j < i ? -1e-4 : 1e-4), nx = [];
          pieces.forEach(function (pc) { subtractConvex(pc, hps).forEach(function (q) { nx.push(q); }); });
          pieces = nx;
        });
        pieces.forEach(function (pc) { faces.push({ kind: 'roof', mass: i, pts: pc.map(function (q) { return [q[0], q[1], zAt(F.pl, q[0], q[1])]; }) }); });
      });
      var r = S.rect, p = cfg.pitch / 12, zt = S.m.zt, o = S.m;               // vertical gable ends and the high wall of a shed
      function free(x, y) { var ok = true; solids.forEach(function (N, j) { if (j !== i && inRect(N.R, x, y) && N.m.f >= S.m.f) ok = false; }); return ok; }
      if (S.type === 'gable') {
        var ym = (r[1] + r[3]) / 2, xm = (r[0] + r[2]) / 2;
        if (S.m.alongX) { var rz = zt + p * (r[3] - r[1]) / 2; if (free(r[0] - .1, ym)) faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[0], r[3], zt], [r[0], ym, rz]] }); if (free(r[2] + .1, ym)) faces.push({ kind: 'gable', mass: i, pts: [[r[2], r[1], zt], [r[2], r[3], zt], [r[2], ym, rz]] }); }
        else { var rz2 = zt + p * (r[2] - r[0]) / 2; if (free(xm, r[1] - .1)) faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[2], r[1], zt], [xm, r[1], rz2]] }); if (free(xm, r[3] + .1)) faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[3], zt], [r[2], r[3], zt], [xm, r[3], rz2]] }); }
      } else if (S.type === 'shed' && S.m.top) {
        var pl = S.planes[0], hz = function (x, y) { return zAt(pl, x, y); };
        if (S.m.high === 'n') { faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[2], r[1], zt], [r[2], r[1], hz(r[2], r[1])], [r[0], r[1], hz(r[0], r[1])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[0], r[3], zt], [r[0], r[1], hz(r[0], r[1])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[2], r[1], zt], [r[2], r[3], zt], [r[2], r[1], hz(r[2], r[1])]] }); }
        else if (S.m.high === 's') { faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[3], zt], [r[2], r[3], zt], [r[2], r[3], hz(r[2], r[3])], [r[0], r[3], hz(r[0], r[3])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[0], r[3], zt], [r[0], r[3], hz(r[0], r[3])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[2], r[1], zt], [r[2], r[3], zt], [r[2], r[3], hz(r[2], r[3])]] }); }
        else if (S.m.high === 'w') { faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[0], r[3], zt], [r[0], r[3], hz(r[0], r[3])], [r[0], r[1], hz(r[0], r[1])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[2], r[1], zt], [r[0], r[1], hz(r[0], r[1])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[3], zt], [r[2], r[3], zt], [r[0], r[3], hz(r[0], r[3])]] }); }
        else { faces.push({ kind: 'gable', mass: i, pts: [[r[2], r[1], zt], [r[2], r[3], zt], [r[2], r[3], hz(r[2], r[3])], [r[2], r[1], hz(r[2], r[1])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[1], zt], [r[2], r[1], zt], [r[2], r[1], hz(r[2], r[1])]] }); faces.push({ kind: 'gable', mass: i, pts: [[r[0], r[3], zt], [r[2], r[3], zt], [r[2], r[3], hz(r[2], r[3])]] }); }
      } else if (S.type === 'flat') {                                          // a thin fascia around a flat roof
        var zf = zt + .35, e = [[S.R[0], S.R[1], S.R[2], S.R[1]], [S.R[2], S.R[1], S.R[2], S.R[3]], [S.R[2], S.R[3], S.R[0], S.R[3]], [S.R[0], S.R[3], S.R[0], S.R[1]]];
        e.forEach(function (s) { faces.push({ kind: 'gable', mass: i, pts: [[s[0], s[1], zt], [s[2], s[3], zt], [s[2], s[3], zf], [s[0], s[1], zf]] }); });
      }
    });
    function H(x, y) { var best = null; solids.forEach(function (S) { if (inRect(S.R, x, y, 1e-9)) { var h = 1e9; S.planes.forEach(function (p) { h = Math.min(h, zAt(p, x, y)); }); if (best === null || h > best) best = h; } }); return best; }
    return { faces: faces, masses: masses.map(function (m, i) { return { f: m.f, rect: m.rect, style: m.style, top: m.top, main: m.main, ov: m.ov }; }), notes: notes, H: H, solids: solids };
  }

  /* ---------- model checks ---------- */
  var LABEL = { bed: /bed/i, wash: /wash|bath|toilet|wc/i, kit: /kitchen/i, hab: /bed|living|dining|kitchen|great|family|room/i };
  function edgeLen(r, e) { return e % 2 ? r.d : r.w; }
  function opCentre(r, op) { var len = edgeLen(r, op.edge), p = Math.max(op.w / 2 + .4, Math.min(len - op.w / 2 - .4, op.o)); return op.edge === 0 ? [r.x + p, r.y] : op.edge === 1 ? [r.x + r.w, r.y + p] : op.edge === 2 ? [r.x + p, r.y + r.d] : [r.x, r.y + p]; }
  function overlapArea(a, b) { var w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; }
  function verify(floors, cfg, site, roofRes) {
    var errors = [], warnings = [], notes = [], F = function (i) { return 'Floor ' + (i + 1); };
    var fh = cfg.wall + cfg.slab, rise = fh * 12, risers = Math.ceil(rise / 7.75), runNeeded = (risers - 1) * 10 / 12;   // IRC R311.7: risers 7 3/4 in max, treads 10 in min
    if (!floors.some(function (f) { return (f.rooms || []).length; })) { errors.push('There are no rooms yet.'); return { errors: errors, warnings: warnings, notes: notes }; }
    floors.forEach(function (f, fi) {
      var rs = f.rooms || [], os = f.ops || [], st = f.stairs || [];
      rs.forEach(function (r, i) {
        var hab = LABEL.hab.test(r.n) && !LABEL.wash.test(r.n) && r.kind !== 'courtyard' && r.kind !== 'balcony' && r.kind !== 'void', ar = r.w * r.d;
        if (hab && ar < 70 - EPS) warnings.push(F(fi) + ' ' + r.n + ' is ' + Math.round(ar) + ' sq ft. A habitable room needs at least 70 sq ft (IRC R304.1).');
        if (hab && Math.min(r.w, r.d) < 7 - EPS && !LABEL.kit.test(r.n)) warnings.push(F(fi) + ' ' + r.n + ' is narrower than 7 ft (IRC R304.2).');
        if (r.kind === 'void' && fi === 0) warnings.push(F(fi) + ' ' + r.n + ' is open to below, but there is nothing below the ground floor. Use courtyard or shaft instead.');
        for (var j = i + 1; j < rs.length; j++) {
          var q = rs[j]; if (overlapArea(roomRect(r), roomRect(q)) > EPS) errors.push(F(fi) + ': ' + r.n + ' overlaps ' + q.n + '.');
          [[r, q], [q, r]].forEach(function (pr) {                            // walls that nearly meet but do not
            var a = pr[0], b = pr[1], gx = b.x - (a.x + a.w), gy = b.y - (a.y + a.d);
            if (gx > EPS && gx < 1 && Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y) > 1) warnings.push(F(fi) + ': a ' + Math.round(gx * 12) + ' in gap between ' + a.n + ' and ' + b.n + ' means their walls do not connect.');
            if (gy > EPS && gy < 1 && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1) warnings.push(F(fi) + ': a ' + Math.round(gy * 12) + ' in gap between ' + a.n + ' and ' + b.n + ' means their walls do not connect.');
          });
        }
        if (fi > 0 && r.kind !== 'balcony') {                                  // an upper room should stand on the floor below
          var cov = 0; (floors[fi - 1].rooms || []).forEach(function (u) { if (u.kind !== 'courtyard') cov += overlapArea(roomRect(r), roomRect(u)); });
          if (cov < r.w * r.d * .9 - EPS) warnings.push(F(fi) + ' ' + r.n + ' is ' + Math.round((1 - cov / (r.w * r.d)) * 100) + '% unsupported by the floor below. It needs a cantilever or a post design.');
        }
        var gl = 0, ext = 0; os.forEach(function (op) { if (op.rid === r.id) { if (op.k === 'window') gl += op.w * (op.h || cfg.winH); ext++; } });
        if (hab && gl < .08 * ar - EPS && r.kind !== 'void') warnings.push(F(fi) + ' ' + r.n + ' has ' + Math.round(gl) + ' sq ft of glazing. Habitable rooms need about 8% of the floor area (' + Math.round(.08 * ar) + ' sq ft, IRC R303.1).');
        if (LABEL.bed.test(r.n) && !os.some(function (op) { return op.rid === r.id && op.k === 'window' && cfg.sill <= 3.67 + EPS; })) warnings.push(F(fi) + ' ' + r.n + ' has no window with a sill at or below 44 in for emergency escape (IRC R310).');
      });
      os.forEach(function (op) {
        var r = null; rs.forEach(function (q) { if (q.id === op.rid) r = q; }); if (!r) { errors.push(F(fi) + ': an opening has lost its room.'); return; }
        var len = edgeLen(r, op.edge), top = (op.sill || (op.k === 'window' ? cfg.sill : 0)) + (op.h || (op.k === 'window' ? cfg.winH : cfg.doorH));
        if (op.w > len - .8 + EPS) errors.push(F(fi) + ' ' + r.n + ': a ' + (op.k === 'door' ? 'door' : 'window') + ' is wider than its wall allows.');
        if (top > cfg.wall + EPS) errors.push(F(fi) + ' ' + r.n + ': a ' + op.k + ' reaches ' + top.toFixed(1) + ' ft, above the ' + cfg.wall + ' ft ceiling.');
        if (op.k === 'door' && op.w < 2.5 - EPS) warnings.push(F(fi) + ' ' + r.n + ': a door only ' + Math.round(op.w * 12) + ' in wide is too narrow for most rooms (IRC R311.2 asks 36 in for the main entry).');
        os.forEach(function (o2) {
          if (o2 === op || o2.rid !== op.rid || o2.edge !== op.edge || o2.id < op.id) return;
          if (Math.abs(o2.o - op.o) < (o2.w + op.w) / 2 - EPS) errors.push(F(fi) + ' ' + r.n + ': two openings overlap on the same wall.');
        });
        if (op.k === 'door') {                                                // door swings must not run into stairs or other swings
          var c = opCentre(r, op), sw = [c[0] - op.w, c[1] - op.w, c[0] + op.w, c[1] + op.w];
          st.forEach(function (s) { if (overlapArea(sw, [s.x, s.y, s.x + s.w, s.y + s.d]) > .5) warnings.push(F(fi) + ' ' + r.n + ': a door swing runs into a staircase.'); });
        }
      });
      st.forEach(function (s, si) {
        var sr = [s.x, s.y, s.x + s.w, s.y + s.d], inside = 0; rs.forEach(function (r) { inside += overlapArea(sr, roomRect(r)); });
        var run = (s.dir === 'n' || s.dir === 's') ? s.d : s.w, wid = (s.dir === 'n' || s.dir === 's') ? s.w : s.d, nm = 'The staircase on ' + F(fi).toLowerCase();
        if (inside < s.w * s.d - .05) errors.push(nm + ' is not inside the rooms of its floor.');
        rs.forEach(function (r) {                                              // a wall running through the stair
          var rr = roomRect(r), edges = [[rr[0], rr[1], rr[2], rr[1]], [rr[2], rr[1], rr[2], rr[3]], [rr[0], rr[3], rr[2], rr[3]], [rr[0], rr[1], rr[0], rr[3]]];
          edges.forEach(function (e) { if (e[1] === e[3] ? (e[1] > sr[1] + .1 && e[1] < sr[3] - .1 && Math.min(e[2], sr[2]) - Math.max(e[0], sr[0]) > .1) : (e[0] > sr[0] + .1 && e[0] < sr[2] - .1 && Math.min(e[3], sr[3]) - Math.max(e[1], sr[1]) > .1)) { if (!s._w) { s._w = 1; errors.push(nm + ' crosses a wall of ' + r.n + '.'); } } });
        });
        delete s._w;
        if (wid < 3 - EPS) warnings.push(nm + ' is ' + Math.round(wid * 12) + ' in wide. The minimum clear width is 36 in (IRC R311.7.1).');
        if (run < runNeeded - .05) warnings.push(nm + ' has a ' + run.toFixed(1) + ' ft run, but ' + risers + ' risers at 10 in treads need about ' + runNeeded.toFixed(1) + ' ft. It would be steeper than code allows (IRC R311.7.5).');
        if (fi + 1 >= floors.length) warnings.push(nm + ' leads to no floor above.');
        else {
          var up = floors[fi + 1].rooms || [], cover = 0; up.forEach(function (r) { cover += overlapArea(sr, roomRect(r)); });
          if (cover < s.w * s.d - .05) warnings.push('The opening above the staircase on ' + F(fi).toLowerCase() + ' is not fully inside the rooms of ' + F(fi + 1).toLowerCase() + '.');
          var land = s.dir === 'n' ? [s.x, s.y - 3, s.x + s.w, s.y] : s.dir === 's' ? [s.x, s.y + s.d, s.x + s.w, s.y + s.d + 3] : s.dir === 'e' ? [s.x + s.w, s.y, s.x + s.w + 3, s.y + s.d] : [s.x - 3, s.y, s.x, s.y + s.d], lc = 0;
          up.forEach(function (r) { lc += overlapArea(land, roomRect(r)); });
          if (lc < (land[2] - land[0]) * (land[3] - land[1]) - .05) warnings.push('The top of the staircase on ' + F(fi).toLowerCase() + ' has no 3 ft landing inside ' + F(fi + 1).toLowerCase() + ' (IRC R311.7.6).');
        }
        var lowL = s.dir === 'n' ? [s.x, s.y + s.d, s.x + s.w, s.y + s.d + 3] : s.dir === 's' ? [s.x, s.y - 3, s.x + s.w, s.y] : s.dir === 'e' ? [s.x - 3, s.y, s.x, s.y + s.d] : [s.x + s.w, s.y, s.x + s.w + 3, s.y + s.d], lcc = 0;
        rs.forEach(function (r) { lcc += overlapArea(lowL, roomRect(r)); }); st.forEach(function (o) { if (o !== s) lcc += overlapArea(lowL, [o.x, o.y, o.x + o.w, o.y + o.d]) * 0; });
        if (lcc < (lowL[2] - lowL[0]) * (lowL[3] - lowL[1]) - .05) notes.push('The foot of the staircase on ' + F(fi).toLowerCase() + ' has less than 3 ft of floor in front of it.');
        for (var sj = si + 1; sj < st.length; sj++) if (overlapArea(sr, [st[sj].x, st[sj].y, st[sj].x + st[sj].w, st[sj].y + st[sj].d]) > EPS) errors.push('Two staircases overlap on ' + F(fi).toLowerCase() + '.');
      });
    });
    if (cfg.wall < 7 - EPS) errors.push('A ceiling height of ' + cfg.wall + ' ft is below the 7 ft minimum (IRC R305.1).');
    if (roofRes) {
      var top = -1; floors.forEach(function (f, i) { if (roofRooms(f).length) top = i; });
      (floors[top] ? roofRooms(floors[top]) : []).forEach(function (r) {
        var pts = [[r.x + .1, r.y + .1], [r.x + r.w - .1, r.y + .1], [r.x + r.w / 2, r.y + r.d / 2], [r.x + .1, r.y + r.d - .1], [r.x + r.w - .1, r.y + r.d - .1]];
        if (pts.some(function (q) { return roofRes.H(q[0], q[1]) === null; })) errors.push('The roof does not cover ' + r.n + '.');
      });
      roofRes.notes.forEach(function (n) { notes.push(n); });
      var fhm = cfg.wall + cfg.slab;                                          // a lower roof must stay under the windows of the wall it leans on
      roofRes.masses.forEach(function (m) {
        if (m.top || m.style !== 'shed') return;
        var f = floors[m.f + 1]; if (!f) return; var sp = Math.max(.2, cfg.pitch / 24), rise2 = sp * Math.max(m.rect[2] - m.rect[0], m.rect[3] - m.rect[1]);
        if (rise2 > cfg.sill + cfg.slab + 1) warnings.push('A lower roof on ' + F(m.f) + ' rises about ' + rise2.toFixed(1) + ' ft against the wall above, which may reach window sills on ' + F(m.f + 1) + '.');
      });
      if (site && site.setback && cfg.overhang > site.setback) warnings.push('The roof overhang is larger than the setback.');
    }
    return { errors: errors, warnings: warnings, notes: notes };
  }

  var api = { clipHalf: clipHalf, subtractConvex: subtractConvex, area: area, mergeRects: mergeRects, roofPlan: roofPlan, verify: verify, STYLES: STYLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UBCGeom = api;
})(typeof window !== 'undefined' ? window : this);
