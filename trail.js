/* Spiral trail: portrait cards ride a curved path and turn slowly toward the front.
   Drag or use the arrow keys to spin it. It stops when off screen, and stays still for people who prefer reduced motion.
   All the tuning lives in CFG below (values came from the dial kit). Path points are fractions of the stage. */
(function () {
  'use strict';
  var root = document.getElementById('trail'); if (!root) return;
  var CFG = {
    shape: 'custom', cx: .5, cy: .525, radius: .3, squash: 1, start: 131, turn: 30, shrink: .045,   // 'spiral' uses these; 'custom' uses points
    gap: 1, frontTop: true, size: .31, aspect: 1.46, sdecay: .115, shadow: .52,
    tilt: -17, tiltStep: 5.1, rx: .5, ry: -8.5, persp: 2740, fadeOut: 2.1, fadeFar: 1.8,
    bright: 1.1, contrast: 1, sat: 1, dim: .1, blur: .9,
    speed: .49, ease: 5.4, drag: .35, fling: 1.1,
    points: [[.102, .468], [.372, .729], [.721, .435], [.817, .385], [.868, .104], [.984, .01]]
  };
  var stage = root.querySelector('.tr-stage'), cards = [].slice.call(stage.querySelectorAll('.tr-c')), N = cards.length, nameEl = root.querySelector('.tr-name'), numEl = root.querySelector('.tr-num');
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches, AUTO = RM ? 0 : CFG.speed;
  var t = 0, v = AUTO, W = 0, H = 0, cw = 0, ch = 0, vis = false, last = 0, drag = null, shown = -1, raf = 0, tab = [], tabLen = 0;
  stage.style.perspective = CFG.persp + 'px';

  function catmull(p0, p1, p2, p3, s) {
    var s2 = s * s, s3 = s2 * s;
    return [0, 1].map(function (i) { return .5 * (2 * p1[i] + (-p0[i] + p2[i]) * s + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * s2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * s3); });
  }
  function buildCurve() {                                   // arc-length table so cards keep an even spacing along the curve
    var pts = CFG.points, n = pts.length, i, k, prev = null, q, pt; tab = []; tabLen = 0;
    for (i = 0; i < n - 1; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
      for (k = 0; k < 40; k++) { q = catmull(a, b, c, d, k / 40); pt = { x: q[0] * W, y: q[1] * H }; if (prev) tabLen += Math.hypot(pt.x - prev.x, pt.y - prev.y); pt.l = tabLen; tab.push(pt); prev = pt; }
    }
    pt = { x: pts[n - 1][0] * W, y: pts[n - 1][1] * H }; tabLen += Math.hypot(pt.x - prev.x, pt.y - prev.y); pt.l = tabLen; tab.push(pt);
  }
  function pos(u) {
    u *= CFG.gap;
    if (CFG.shape === 'custom') {
      var f = Math.max(0, Math.min(1, (u + 1.6) / N)) * tabLen, lo = 0, hi = tab.length - 1;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (tab[m].l < f) lo = m; else hi = m; }
      var A = tab[lo], B = tab[hi], r = (f - A.l) / ((B.l - A.l) || 1);
      return { x: A.x + (B.x - A.x) * r, y: A.y + (B.y - A.y) * r };
    }
    var an = (CFG.start - CFG.turn * u) * Math.PI / 180, R = Math.min(W, H * 1.15) * CFG.radius * Math.exp(-CFG.shrink * u);
    return { x: CFG.cx * W + R * Math.cos(an), y: CFG.cy * H + R * CFG.squash * Math.sin(an) };
  }
  function size() {
    var r = stage.getBoundingClientRect(); W = r.width; H = r.height; cw = Math.min(W * CFG.size, H * CFG.size * 1.3333); ch = cw * CFG.aspect;
    cards.forEach(function (c) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; });
    buildCurve(); place();
  }
  function place() {
    var i, sh = CFG.shadow;
    for (i = 0; i < N; i++) {
      var u = (((i - t + 1.6) % N) + N) % N - 1.6;           // distance along the trail: 0 is the front card
      var p = pos(u), s = Math.exp(-CFG.sdecay * u), rot = CFG.tilt + CFG.tiltStep * u, far = Math.max(0, u);
      var op = u < -.2 ? Math.max(0, 1 + (u + .2) / CFG.fadeOut) : u > N - 1.6 - CFG.fadeFar ? Math.max(0, (N - 1.6 - u) / CFG.fadeFar) : 1;
      var br = CFG.bright * (1 - CFG.dim * (1 - Math.exp(-.25 * far))), bl = CFG.blur * far * .25;
      var c = cards[i], st = c.style;
      st.transform = 'translate3d(' + (p.x - cw / 2).toFixed(1) + 'px,' + (p.y - ch / 2).toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg) rotateY(' + CFG.ry + 'deg) rotateX(' + CFG.rx + 'deg) scale(' + s.toFixed(4) + ')';
      st.filter = 'brightness(' + br.toFixed(3) + ') contrast(' + CFG.contrast + ') saturate(' + CFG.sat + ')' + (bl > .05 ? ' blur(' + bl.toFixed(2) + 'px)' : '');
      st.opacity = op.toFixed(3); st.zIndex = Math.round(1000 + (CFG.frontTop ? -u : u) * 10); st.visibility = op <= 0 ? 'hidden' : 'visible';
    }
    var f = ((Math.round(t) % N) + N) % N;
    if (f !== shown) { shown = f; if (nameEl) nameEl.textContent = cards[f].getAttribute('data-name') || ''; if (numEl) numEl.textContent = (f + 1 < 10 ? '0' : '') + (f + 1) + ' / ' + (N < 10 ? '0' : '') + N; }
  }
  function frame(now) {
    raf = 0; if (!vis) return;
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!drag) { t += v * dt; v += (AUTO - v) * (1 - Math.exp(-dt * CFG.ease)); }
    place(); if (!RM || Math.abs(v - AUTO) > .001 || drag) raf = requestAnimationFrame(frame);
  }
  function run() { if (!raf && vis) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  stage.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, t0: t, lx: e.clientX, lt: performance.now() }; v = 0; stage.classList.add('drag'); try { stage.setPointerCapture(e.pointerId); } catch (x) {} run(); });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) return; var k = Math.max(160, W * CFG.drag);
    t = drag.t0 - (e.clientX - drag.x) / k; var now = performance.now(), dtm = Math.max(1, now - drag.lt); v = -(e.clientX - drag.lx) / k / (dtm / 1000) * CFG.fling; drag.lx = e.clientX; drag.lt = now; v = Math.max(-6, Math.min(6, v)); place();
  });
  function up() { if (!drag) return; drag = null; stage.classList.remove('drag'); run(); }
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); v = 4; run(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); v = -4; run(); } });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) run(); }, { threshold: .05 }).observe(stage); else { vis = true; run(); }
  addEventListener('resize', size); size(); if (!vis) { vis = true; place(); vis = false; }
  window.UBCTrail = { set: function (n) { t = n; place(); }, get: function () { return t; } };
})();
