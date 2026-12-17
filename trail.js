/* Card trail: cards ride a 3D curve and turn along it like pages, so they face you at the bend and thin to slats at the ends.
   They flow on their own. Scrolling the page speeds the flow (and reverses it when you scroll up), hovering a card slows it and lifts that card,
   dragging or the arrow keys turn it by hand. It stops when off screen and stays still for people who prefer reduced motion.
   Tuning lives in CFG. Path points are [x, y, z] as fractions of the stage width, near end first. */
(function () {
  'use strict';
  var root = document.getElementById('trail'); if (!root) return;
  var CFG = {
    points: [[.5, .06, .5], [.02, .03, .2], [-.4, 0, -.24], [-.2, -.03, -.72], [.28, -.06, -1.22], [.78, -.09, -1.85]],
    minCards: 30,        // a short set is repeated so the ribbon stays dense
    size: .125,          // card width as a fraction of the stage width, before perspective
    aspect: 1.4,         // card height / width
    persp: 1.15,         // perspective distance as a fraction of the stage width
    pitch: -12,          // degrees the world is tipped, so the far end rises
    top: .56, left: .46, // where the path's origin sits in the stage
    turn: 6,             // extra degrees each card turns away from the path direction
    speed: .5,           // cards per second
    boost: .012, maxBoost: 9, ease: 2.6,   // page-scroll boost: speed per scrolled pixel, its cap, and how fast it settles
    hoverSlow: .2, hoverLift: .05, damp: 10,
    edge: .07, haze: .4, drag: .35, fling: 1.1
  };
  var stage = root.querySelector('.tr-stage'), nameEl = root.querySelector('.tr-name'), numEl = root.querySelector('.tr-num');
  var orig = [].slice.call(stage.querySelectorAll('.tr-c')), ON = orig.length;
  var world = document.createElement('div'); world.className = 'tr-world'; stage.insertBefore(world, stage.firstChild);
  orig.forEach(function (c) { world.appendChild(c); });
  for (var k = 1; ON * k < CFG.minCards; k++) orig.forEach(function (c) { var d = c.cloneNode(true); d.setAttribute('aria-hidden', 'true'); world.appendChild(d); });
  var cards = [].slice.call(world.querySelectorAll('.tr-c')), N = cards.length, lift = cards.map(function () { return 0; });
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches, AUTO = RM ? 0 : CFG.speed;
  var t = 0, v = AUTO, slow = 1, hov = -1, W = 0, H = 0, cw = 0, ch = 0, vis = false, last = 0, drag = null, shown = '', raf = 0, tab = [], tabLen = 0, lastY = window.pageYOffset;

  function cr(a, b, c, d, s, i) { var s2 = s * s, s3 = s2 * s; return .5 * (2 * b[i] + (-a[i] + c[i]) * s + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * s2 + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * s3); }
  function build() {                                          // arc-length table so cards keep an even spacing along the curve
    var P = CFG.points, n = P.length, i, j, q, prev = null; tab = []; tabLen = 0;
    for (i = 0; i < n - 1; i++) {
      var a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)];
      for (j = 0; j < 40; j++) { q = { x: cr(a, b, c, d, j / 40, 0) * W, y: cr(a, b, c, d, j / 40, 1) * W, z: cr(a, b, c, d, j / 40, 2) * W }; if (prev) tabLen += Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z); q.l = tabLen; tab.push(q); prev = q; }
    }
    q = { x: P[n - 1][0] * W, y: P[n - 1][1] * W, z: P[n - 1][2] * W }; tabLen += Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z); q.l = tabLen; tab.push(q);
  }
  function at(s) {                                            // s: 0 at the near end, 1 at the far end
    var f = s * tabLen, lo = 0, hi = tab.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (tab[m].l < f) lo = m; else hi = m; }
    var A = tab[lo], B = tab[hi], r = (f - A.l) / ((B.l - A.l) || 1);
    return { x: A.x + (B.x - A.x) * r, y: A.y + (B.y - A.y) * r, z: A.z + (B.z - A.z) * r, tx: B.x - A.x, tz: B.z - A.z };
  }
  function sm(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function size() {
    var r = stage.getBoundingClientRect(); W = r.width; H = r.height; cw = W * CFG.size; ch = cw * CFG.aspect;
    if (W < 560) { cw = W * CFG.size * 1.7; ch = cw * CFG.aspect; }
    stage.style.perspective = (W * CFG.persp).toFixed(0) + 'px';
    world.style.left = (CFG.left * 100) + '%'; world.style.top = (CFG.top * 100) + '%'; world.style.transform = 'rotateX(' + CFG.pitch + 'deg)';
    cards.forEach(function (c) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; });
    build(); place();
  }
  function place() {
    var i, best = -1, bz = -1e9;
    for (i = 0; i < N; i++) {
      var s = (((i - t) / N) % 1 + 1) % 1, p = at(s), c = cards[i], st = c.style;
      var th = Math.atan2(-p.tx, -p.tz) * 180 / Math.PI + CFG.turn;
      var ed = Math.min(sm(s / CFG.edge), sm((1 - s) / CFG.edge)), op = ed * (1 - CFG.haze * s), bl = (1 - ed) * 5;
      lift[i] += ((i === hov ? 1 : 0) - lift[i]) * (RM ? 1 : .16);
      st.transform = 'translate3d(' + (p.x - cw / 2).toFixed(1) + 'px,' + (p.y - ch / 2 - lift[i] * ch * CFG.hoverLift * 4).toFixed(1) + 'px,' + (p.z + lift[i] * cw * .25).toFixed(1) + 'px) rotateY(' + th.toFixed(2) + 'deg)';
      st.opacity = op.toFixed(3); st.filter = bl > .08 ? 'blur(' + bl.toFixed(2) + 'px)' : 'none'; st.visibility = op <= .01 ? 'hidden' : 'visible';
      if (p.z > bz && s > .02 && s < .98) { bz = p.z; best = i; }
    }
    var f = hov >= 0 ? hov : best, key = f + ':' + hov;
    if (key !== shown && f >= 0) { shown = key; var o = f % ON; if (nameEl) nameEl.textContent = cards[f].getAttribute('data-name') || ''; if (numEl) numEl.textContent = (o + 1 < 10 ? '0' : '') + (o + 1) + ' / ' + (ON < 10 ? '0' : '') + ON; }
  }
  function frame(now) {
    raf = 0; if (!vis) return;
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    slow += ((hov >= 0 ? CFG.hoverSlow : 1) - slow) * (1 - Math.exp(-dt * CFG.damp));
    if (!drag) { t += v * dt * slow; v += (AUTO - v) * (1 - Math.exp(-dt * CFG.ease)); }
    place();
    var busy = !RM || Math.abs(v - AUTO) > .001 || drag || hov >= 0 || lift.some(function (x) { return x > .002; });
    if (busy) raf = requestAnimationFrame(frame);
  }
  function run() { if (!raf && vis) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  stage.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, t0: t, lx: e.clientX, lt: performance.now() }; v = 0; stage.classList.add('drag'); try { stage.setPointerCapture(e.pointerId); } catch (x) {} run(); });
  stage.addEventListener('pointermove', function (e) {
    if (drag) { var k = Math.max(160, W * CFG.drag); t = drag.t0 - (e.clientX - drag.x) / k; var now = performance.now(), dtm = Math.max(1, now - drag.lt); v = -(e.clientX - drag.lx) / k / (dtm / 1000) * CFG.fling; drag.lx = e.clientX; drag.lt = now; v = Math.max(-6, Math.min(6, v)); place(); return; }
    if (e.pointerType === 'touch') return;
    var el = e.target.closest ? e.target.closest('.tr-c') : null, h = el ? cards.indexOf(el) : -1; if (h !== hov) { hov = h; run(); }
  });
  stage.addEventListener('pointerleave', function () { if (hov !== -1) { hov = -1; run(); } });
  function up() { if (!drag) return; drag = null; stage.classList.remove('drag'); run(); }
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); v = 4; run(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); v = -4; run(); } });
  addEventListener('scroll', function () {                    // page scroll speeds the flow, and flips it when you scroll back up
    var y = window.pageYOffset, d = y - lastY; lastY = y;
    if (RM || !vis || drag) return;
    v = Math.max(-CFG.maxBoost, Math.min(CFG.maxBoost, v + d * CFG.boost)); run();
  }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) run(); }, { threshold: .05 }).observe(stage); else { vis = true; run(); }
  addEventListener('resize', size); size(); if (!vis) { vis = true; place(); vis = false; }
  window.UBCTrail = { set: function (n) { t = n; place(); }, get: function () { return t; } };
})();
