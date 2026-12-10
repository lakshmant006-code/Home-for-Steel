/* Spiral trail: portrait cards on a spiral path that curls away into the distance and turns slowly toward the front.
   Drag or use the arrow keys to spin it. It stops when off screen, and stays still for people who prefer reduced motion. */
(function () {
  'use strict';
  var root = document.getElementById('trail'); if (!root) return;
  var stage = root.querySelector('.tr-stage'), cards = [].slice.call(stage.querySelectorAll('.tr-c')), N = cards.length, nameEl = root.querySelector('.tr-name'), numEl = root.querySelector('.tr-num');
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches, AUTO = RM ? 0 : .3;
  var t = 0, v = AUTO, W = 0, H = 0, cw = 0, ch = 0, vis = false, last = 0, drag = null, shown = -1, raf = 0;

  function size() {
    var r = stage.getBoundingClientRect(); W = r.width; H = r.height; cw = Math.min(W * .3, H * .4); ch = cw * 4 / 3;
    cards.forEach(function (c) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; });
    place();
  }
  function place() {
    var i, PI = Math.PI, cx = W * .5, cy = H * .47;
    for (i = 0; i < N; i++) {
      var u = (((i - t + 1.6) % N) + N) % N - 1.6;                           // distance along the trail: 0 is the front card
      var a = (135 - 30 * u) * PI / 180, R = Math.min(W, H * 1.15) * .3 * Math.exp(-.045 * u);
      var x = cx + R * Math.cos(a), y = cy + R * Math.sin(a), s = Math.exp(-.19 * u), rot = -8 - 2.2 * u;
      var op = u < -.2 ? Math.max(0, 1 + (u + .2) / 1.2) : u > N - 2.6 ? Math.max(0, (N - 1.6 - u) / 1.0) : 1;
      var c = cards[i], st = c.style;
      st.transform = 'translate3d(' + (x - cw / 2).toFixed(1) + 'px,' + (y - ch / 2).toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg) rotateY(-14deg) rotateX(8deg) scale(' + s.toFixed(4) + ')';
      st.opacity = op.toFixed(3); st.zIndex = Math.round(1000 - u * 10); st.visibility = op <= 0 ? 'hidden' : 'visible';
    }
    var f = ((Math.round(t) % N) + N) % N;
    if (f !== shown) { shown = f; if (nameEl) nameEl.textContent = cards[f].getAttribute('data-name') || ''; if (numEl) numEl.textContent = (f + 1 < 10 ? '0' : '') + (f + 1) + ' / ' + (N < 10 ? '0' : '') + N; }
  }
  function frame(now) {
    raf = 0; if (!vis) return;
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!drag) { t += v * dt; v += (AUTO - v) * (1 - Math.exp(-dt * 2.2)); }
    place(); if (!RM || Math.abs(v - AUTO) > .001 || drag) raf = requestAnimationFrame(frame);
  }
  function run() { if (!raf && vis) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  stage.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, t0: t, lx: e.clientX, lt: performance.now() }; v = 0; stage.classList.add('drag'); try { stage.setPointerCapture(e.pointerId); } catch (x) {} run(); });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) return; var k = Math.max(160, W * .22);
    t = drag.t0 - (e.clientX - drag.x) / k; var now = performance.now(), dtm = Math.max(1, now - drag.lt); v = -(e.clientX - drag.lx) / k / (dtm / 1000); drag.lx = e.clientX; drag.lt = now; v = Math.max(-6, Math.min(6, v)); place();
  });
  function up() { if (!drag) return; drag = null; stage.classList.remove('drag'); run(); }
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); v = 4; run(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); v = -4; run(); } });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) run(); }, { threshold: .05 }).observe(stage); else { vis = true; run(); }
  addEventListener('resize', size); size(); if (!vis) { vis = true; place(); vis = false; }
  window.UBCTrail = { set: function (n) { t = n; place(); }, get: function () { return t; } };
})();
