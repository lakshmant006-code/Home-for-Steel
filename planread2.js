/* Plan reader, second method: starts from the room names printed on the plan (the words are the most reliable thing on a drawing),
   grows each name outward over its own colour fill (yellow heated space, blue porch, white garage) until it meets a wall or a neighbour,
   so open living, dining and kitchen areas split at the right place instead of merging into one room.
   window.UBCReadPlanSeeded(img, spots) -> { rooms: [{ n, b, rects, share, name, dim, print }] } or null; spots come from UBCPlanOCR.spots(words) */
(function () {
  'use strict';

  function dilate(m, w, h, r) {
    if (r <= 0) return m.slice();
    var tmp = new Uint8Array(w * h), out = new Uint8Array(w * h), ps = new Int32Array(Math.max(w, h) + 1), x, y;
    for (y = 0; y < h; y++) {
      ps[0] = 0; for (x = 0; x < w; x++) ps[x + 1] = ps[x] + m[y * w + x];
      for (x = 0; x < w; x++) { var a = Math.max(0, x - r), b = Math.min(w, x + r + 1); tmp[y * w + x] = ps[b] - ps[a] > 0 ? 1 : 0; }
    }
    for (x = 0; x < w; x++) {
      ps[0] = 0; for (y = 0; y < h; y++) ps[y + 1] = ps[y] + tmp[y * w + x];
      for (y = 0; y < h; y++) { var c = Math.max(0, y - r), d = Math.min(h, y + r + 1); out[y * w + x] = ps[d] - ps[c] > 0 ? 1 : 0; }
    }
    return out;
  }
  function invert(m) { var o = new Uint8Array(m.length); for (var i = 0; i < m.length; i++) o[i] = m[i] ? 0 : 1; return o; }
  function erode(m, w, h, r) { return invert(dilate(invert(m), w, h, r)); }

  function strokes(dark, w, h, minExtent) {                          // keep dark strokes that run a long way (walls); small blobs are letters and symbols
    var lab = new Int32Array(w * h), keep = new Uint8Array(w * h), stack = [], i0, i, x, y, n, list;
    for (i0 = 0; i0 < w * h; i0++) {
      if (!dark[i0] || lab[i0]) continue;
      list = []; stack.push(i0); lab[i0] = 1; var x0 = w, x1 = 0, y0 = h, y1 = 0;
      while (stack.length) {
        i = stack.pop(); list.push(i); x = i % w; y = (i / w) | 0;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          n = ny * w + nx; if (dark[n] && !lab[n]) { lab[n] = 1; stack.push(n); }
        }
      }
      if (Math.max(x1 - x0, y1 - y0) >= minExtent) for (var k = 0; k < list.length; k++) keep[list[k]] = 1;
    }
    return keep;
  }

  function shapeRects(lab, id, c, w, h, cell) {
    var rects = [], prev = {}, y, x;
    for (y = c.y0; y <= c.y1; y += cell) {
      var cur = {}, yy = Math.min(h - 1, y + (cell >> 1)), x0 = -1;
      for (x = c.x0; x <= c.x1 + cell; x += cell) {
        var on = x <= c.x1 && lab[yy * w + Math.min(w - 1, x + (cell >> 1))] === id;
        if (on && x0 < 0) x0 = x;
        if (!on && x0 >= 0) {
          var key = x0 + '-' + x, r = prev[key];
          if (r) r.y1 = y + cell; else { r = { x0: x0, x1: x, y0: y, y1: y + cell }; rects.push(r); }
          cur[key] = r; x0 = -1;
        }
      }
      prev = cur;
    }
    return rects;
  }

  var BLUE = 1, WARM = 2, PALE = 3, INK = 4;                          // what a pixel is: blue fill, yellow/orange fill, white or grey paper, black ink

  function seeded(img, spots) {
    var W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    if (!W || !H || !spots) return null;
    var big0 = Math.max(W, H), s = Math.min(1.5, 960 / big0), w = Math.max(8, Math.round(W * s)), h = Math.max(8, Math.round(H * s)), big = Math.max(w, h);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, w, h);
    var px = cx.getImageData(0, 0, w, h).data, cls = new Uint8Array(w * h), dark = new Uint8Array(w * h), i;
    for (i = 0; i < w * h; i++) {
      var r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], lum = r * .299 + g * .587 + b * .114;
      if (lum < 150 && Math.max(r, g, b) - Math.min(r, g, b) < 60) { cls[i] = INK; dark[i] = 1; }
      else if (b - r > 30 && b >= g - 10) cls[i] = BLUE;
      else if (r - b > 22) cls[i] = WARM;
      else cls[i] = PALE;
    }
    var wall = strokes(dark, w, h, Math.max(8, big * 0.035));
    wall = dilate(wall, w, h, 1);
    var seal = Math.max(1, Math.round(big * 0.008));                  // close the small gaps left by doors
    var sealed = erode(dilate(wall, w, h, seal), w, h, seal);

    var heavyR = Math.max(2, Math.round(big * 0.03)), heavy = erode(dilate(wall, w, h, heavyR), w, h, heavyR), outside = new Uint8Array(w * h), st = [], q0, x, y;   // the paper around the building: reached from the edge of the picture over bare paper only
    function pushO(q) { if (!outside[q] && !heavy[q] && cls[q] === PALE) { outside[q] = 1; st.push(q); } }
    for (x = 0; x < w; x++) { pushO(x); pushO((h - 1) * w + x); }
    for (y = 0; y < h; y++) { pushO(y * w); pushO(y * w + w - 1); }
    while (st.length) { q0 = st.pop(); x = q0 % w; y = (q0 / w) | 0; if (x > 0) pushO(q0 - 1); if (x < w - 1) pushO(q0 + 1); if (y > 0) pushO(q0 - w); if (y < h - 1) pushO(q0 + w); }
    for (i = 0; i < w * h; i++) if (outside[i] && !wall[i]) sealed[i] = 1;   // rooms may not grow out there

    var names = spots.filter(function (p) { return p.name && (p.known ? p.c >= 40 : p.c >= 75 && /[AEIOUY]/.test(p.name) && p.name.length >= 4); });
    var dims = spots.filter(function (p) { return p.dim; });
    if (names.length < 2) return null;
    var seeds = [];
    names.forEach(function (p) {
      var x0 = Math.max(0, Math.round(p.b[0] * s)), x1 = Math.min(w - 1, Math.round(p.b[2] * s)), y0 = Math.max(0, Math.round(p.b[1] * s)), y1 = Math.min(h - 1, Math.round(p.b[3] * s));
      var tally = [0, 0, 0, 0, 0], pad = Math.max(2, Math.round((y1 - y0) * 0.6)), xx, yy;
      for (yy = Math.max(0, y0 - pad); yy <= Math.min(h - 1, y1 + pad); yy++) for (xx = Math.max(0, x0 - pad); xx <= Math.min(w - 1, x1 + pad); xx++) tally[cls[yy * w + xx]]++;
      var kind = tally[BLUE] > tally[WARM] && tally[BLUE] > tally[PALE] * 0.7 ? BLUE : tally[WARM] > tally[PALE] * 0.35 ? WARM : PALE;
      var d = null, nh = p.b[3] - p.b[1];
      dims.forEach(function (q) {                                      // the printed size sits just under the name
        var dy = q.y - p.y, dx = Math.abs(q.x - p.x), lim = Math.max(p.b[2] - p.b[0], q.b[2] - q.b[0]) * 0.9;
        if (dy > -nh * 0.3 && dy < nh * 4.5 + 12 && dx < lim && (!d || dy < d.dy)) d = { q: q, dy: dy };
      });
      seeds.push({ p: p, kind: kind, box: [x0, y0, x1, y1], dim: d ? d.q : null });
    });
    // one name per spot, a name seen twice in the same place is one room
    seeds = seeds.filter(function (a, i) { return !seeds.some(function (b, j) { return j < i && Math.abs(a.p.x - b.p.x) < 12 && Math.abs(a.p.y - b.p.y) < 12; }); });

    var heavy2 = null;                                                // a garage is often open to the paper outside: it may claim only what a heavy seal still encloses around its own name
    seeds.forEach(function (sd) {
      if (sd.kind !== PALE) return;
      var q = -1, yy, xx;
      for (yy = Math.max(0, sd.box[1] - 4); yy <= Math.min(h - 1, sd.box[3] + 4) && q < 0; yy++) for (xx = Math.max(0, sd.box[0] - 4); xx <= Math.min(w - 1, sd.box[2] + 4); xx++) if (outside[yy * w + xx]) { q = yy * w + xx; break; }
      if (q < 0) return;
      if (!heavy2) { var r2 = Math.max(3, Math.round(big * 0.06)); heavy2 = erode(dilate(wall, w, h, r2), w, h, r2); }
      var loc = new Uint8Array(w * h), stk = [q];
      if (heavy2[q]) return;
      loc[q] = 1;
      while (stk.length) { var c0 = stk.pop(), cx0 = c0 % w, cy0 = (c0 / w) | 0, nn = [cx0 > 0 ? c0 - 1 : -1, cx0 < w - 1 ? c0 + 1 : -1, cy0 > 0 ? c0 - w : -1, cy0 < h - 1 ? c0 + w : -1]; for (var t0 = 0; t0 < 4; t0++) { var m0 = nn[t0]; if (m0 >= 0 && !loc[m0] && !heavy2[m0] && cls[m0] === PALE) { loc[m0] = 1; stk.push(m0); } } }
      sd.loc = loc;
    });

    // areas of the building that hold no printed name (an open living area whose label was not read) become rooms of their own, so a neighbouring name cannot swallow them
    var comp = new Int32Array(w * h), cid = 0, seedIn = {}, cst = [], j;
    function freeAt(q) { return !sealed[q] && !wall[q] && cls[q] !== BLUE; }
    seeds.forEach(function (sd) { var q = Math.min(h - 1, ((sd.box[1] + sd.box[3]) >> 1)) * w + Math.min(w - 1, ((sd.box[0] + sd.box[2]) >> 1)); sd.cq = q; });
    for (i = 0; i < w * h; i++) {
      if (comp[i] || !freeAt(i)) continue;
      cid++; var cnt = 0, sx = 0, sy = 0; comp[i] = cid; cst.push(i); var cells = [];
      while (cst.length) {
        j = cst.pop(); cells.push(j); cnt++; var jx = j % w, jy = (j / w) | 0; sx += jx; sy += jy;
        if (jx > 0 && !comp[j - 1] && freeAt(j - 1)) { comp[j - 1] = cid; cst.push(j - 1); }
        if (jx < w - 1 && !comp[j + 1] && freeAt(j + 1)) { comp[j + 1] = cid; cst.push(j + 1); }
        if (jy > 0 && !comp[j - w] && freeAt(j - w)) { comp[j - w] = cid; cst.push(j - w); }
        if (jy < h - 1 && !comp[j + w] && freeAt(j + w)) { comp[j + w] = cid; cst.push(j + w); }
      }
      var hasSeed = seeds.some(function (sd) { for (var yy = sd.box[1]; yy <= sd.box[3]; yy++) for (var xx = sd.box[0]; xx <= sd.box[2]; xx++) if (comp[yy * w + xx] === cid) return true; return false; });
      if (hasSeed || cnt < w * h * 0.006) continue;
      var mx = sx / cnt, my = sy / cnt, bestQ = cells[0], bestD = 1e18;       // the cell nearest the middle of the area
      cells.forEach(function (q) { var dd = Math.pow(q % w - mx, 2) + Math.pow((q / w | 0) - my, 2); if (dd < bestD) { bestD = dd; bestQ = q; } });
      var bx = bestQ % w, by = (bestQ / w) | 0;
      seeds.push({ p: { name: 'Room', x: bx / s, y: by / s, b: [bx / s, by / s, bx / s, by / s], c: 0 }, kind: WARM, box: [bx, by, bx, by], dim: null, synthetic: true });
    }

    // most rooms are rectangles: each name starts as a small box around its label and every side pushes outward, a pixel at a time,
    // until it meets a wall, leaves its fill colour, or touches a neighbour's box, so open areas split halfway between their names
    function ok(kind, c) { return kind === BLUE ? (c === BLUE || c === INK) : kind === WARM ? (c === WARM || c === PALE || c === INK) : (c === PALE || c === INK); }
    var claim = new Int32Array(w * h), cap = Math.round(big * 0.34), boxes = seeds.map(function (sd, k) {
      var q = { x0: Math.max(0, sd.box[0] - 1), y0: Math.max(0, sd.box[1] - 1), x1: Math.min(w - 1, sd.box[2] + 1), y1: Math.min(h - 1, sd.box[3] + 1), live: [true, true, true, true], k: k, ox: 0, oy: 0 };
      for (var yy = q.y0; yy <= q.y1; yy++) for (var xx = q.x0; xx <= q.x1; xx++) if (claim[yy * w + xx] === 0) claim[yy * w + xx] = k + 1;
      return q;
    });
    function blocked(sd, q, side) {                                   // is the next strip of pixels on this side a wall, the wrong colour, or already someone's?
      var x0 = q.x0, x1 = q.x1, y0 = q.y0, y1 = q.y1, hor = side < 2, n = 0, wl = 0, bad = 0, taken = 0, a, b, pos;
      if (side === 0) { pos = x0 - 1; if (pos < 1) return true; } else if (side === 1) { pos = x1 + 1; if (pos > w - 2) return true; } else if (side === 2) { pos = y0 - 1; if (pos < 1) return true; } else { pos = y1 + 1; if (pos > h - 2) return true; }
      for (a = hor ? y0 : x0; a <= (hor ? y1 : x1); a++) {
        b = hor ? a * w + pos : pos * w + a; n++;
        if (wall[b]) wl++;
        if (claim[b] && claim[b] !== q.k + 1) taken++;
        if ((outside[b] && !(sd.loc && sd.loc[b])) || !ok(sd.kind, cls[b])) bad++;
      }
      return wl >= n * 0.3 || taken > 0 || bad >= n * 0.45;
    }
    var steps = 0, moving = true;
    while (moving && steps++ < cap) {
      moving = false;
      boxes.forEach(function (q) {
        var sd = seeds[q.k], side;
        for (side = 0; side < 4; side++) {
          if (!q.live[side]) continue;
          if ((side < 2 ? q.x1 - q.x0 : q.y1 - q.y0) >= cap * 1.2 || blocked(sd, q, side)) { q.live[side] = false; continue; }
          var a, pos = side === 0 ? --q.x0 : side === 1 ? ++q.x1 : side === 2 ? --q.y0 : ++q.y1;
          for (a = side < 2 ? q.y0 : q.x0; a <= (side < 2 ? q.y1 : q.x1); a++) { var b = side < 2 ? a * w + pos : pos * w + a; if (!claim[b]) claim[b] = q.k + 1; }
          moving = true;
        }
      });
    }
    // coloured room fill that no name reached (an open living area whose label was not read) becomes a box of its own, to be named from a closer look
    var seen = new Uint8Array(w * h), st2 = [], c2, ux, uy;
    function loose(q) { return !seen[q] && cls[q] !== BLUE && !claim[q] && !outside[q] && !wall[q]; }
    function biggest(m, bw, bh) {                                      // the largest rectangle that is all set, by the histogram method
      var hist = new Int32Array(bw), best = null, x, y, stack, top, k;
      for (y = 0; y < bh; y++) {
        for (x = 0; x < bw; x++) hist[x] = m[y * bw + x] ? hist[x] + 1 : 0;
        stack = [];
        for (x = 0; x <= bw; x++) {
          var cur = x === bw ? 0 : hist[x], start = x;
          while (stack.length && stack[stack.length - 1][1] >= cur) {
            top = stack.pop(); start = top[0];
            var area = (x - top[0]) * top[1];
            if (!best || area > best.area) best = { area: area, x0: top[0], x1: x, y0: y - top[1] + 1, y1: y + 1 };
          }
          stack.push([start, cur]);
        }
      }
      return best;
    }
    for (i = 0; i < w * h; i++) {
      if (!loose(i)) continue;
      var bx0 = w, by0 = h, bx1 = 0, by1 = 0, ar = 0, wm = 0, cells = []; seen[i] = 1; st2.push(i);
      while (st2.length) {
        c2 = st2.pop(); ux = c2 % w; uy = (c2 / w) | 0; ar++; cells.push(c2); if (cls[c2] === WARM) wm++;
        if (ux < bx0) bx0 = ux; if (ux > bx1) bx1 = ux; if (uy < by0) by0 = uy; if (uy > by1) by1 = uy;
        if (ux > 0 && loose(c2 - 1)) { seen[c2 - 1] = 1; st2.push(c2 - 1); }
        if (ux < w - 1 && loose(c2 + 1)) { seen[c2 + 1] = 1; st2.push(c2 + 1); }
        if (uy > 0 && loose(c2 - w)) { seen[c2 - w] = 1; st2.push(c2 - w); }
        if (uy < h - 1 && loose(c2 + w)) { seen[c2 + w] = 1; st2.push(c2 + w); }
      }
      var bw2 = bx1 - bx0 + 1, bh2 = by1 - by0 + 1;
      if (ar < w * h * 0.008 || wm < ar * 0.5) continue;               // mostly the coloured room fill, not blank paper
      var m = new Uint8Array(bw2 * bh2), rep;
      cells.forEach(function (q) { m[((q / w | 0) - by0) * bw2 + (q % w - bx0)] = 1; });
      for (rep = 0; rep < 3; rep++) {                                  // an L-shaped leftover gives its biggest rectangle, then the next
        var bg = biggest(m, bw2, bh2);
        if (!bg || bg.area < w * h * 0.006 || bg.x1 - bg.x0 < big * 0.04 || bg.y1 - bg.y0 < big * 0.04) break;
        var rx0 = bg.x0 + bx0, ry0 = bg.y0 + by0, rx1 = bg.x1 + bx0 - 1, ry1 = bg.y1 + by0 - 1, yy, xx;
        for (yy = bg.y0; yy < bg.y1; yy++) for (xx = bg.x0; xx < bg.x1; xx++) { m[yy * bw2 + xx] = 0; claim[(yy + by0) * w + xx + bx0] = 9999; }
        seeds.push({ p: { name: 'Room', x: (rx0 + rx1) / 2 / s, y: (ry0 + ry1) / 2 / s, b: [rx0 / s, ry0 / s, rx1 / s, ry1 / s], c: 0 }, kind: WARM, box: [rx0, ry0, rx1, ry1], dim: null, synthetic: true });
        boxes.push({ x0: rx0, y0: ry0, x1: rx1, y1: ry1, k: seeds.length - 1 });
      }
    }
    var rooms = [], total = 0, pad = 0;
    boxes.forEach(function (q) { total += (q.x1 - q.x0) * (q.y1 - q.y0); });
    boxes.forEach(function (q, k) {
      var sd = seeds[k], area = (q.x1 - q.x0) * (q.y1 - q.y0);
      if (!sd.synthetic ? (q.x1 - q.x0 < big * 0.03 || q.y1 - q.y0 < big * 0.03) : (area < big * big * 0.004)) return;
      if (sd.synthetic) {                                              // an unnamed box only counts if it is mostly a coloured room fill, not blank paper or a margin
        var warm = 0, tot = 0, yy, xx;
        for (yy = q.y0; yy <= q.y1; yy++) for (xx = q.x0; xx <= q.x1; xx++) { tot++; if (cls[yy * w + xx] === WARM) warm++; }
        if (warm < tot * 0.4) return;
      }
      var b = [Math.max(0, Math.round(q.x0 / s)), Math.max(0, Math.round(q.y0 / s)), Math.min(W, Math.round(q.x1 / s)), Math.min(H, Math.round(q.y1 / s))];
      rooms.push({ n: sd.p.name, name: sd.p.name, tx: sd.p.c ? sd.p.x : 0, ty: sd.p.y, known: !!sd.p.known, synthetic: !!sd.synthetic, dim: sd.dim ? sd.dim.dim : null, print: sd.dim ? sd.dim.print : '', kind: sd.kind === BLUE ? 'porch' : sd.kind === WARM ? 'room' : 'open', b: b, rects: [b.slice()], share: area / Math.max(1, total) });
    });
    return rooms.length >= 2 ? { rooms: rooms } : null;
  }

  window.UBCReadPlanSeeded = function (img, spots) { return seeded(img, spots); };
})();
