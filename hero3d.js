/* Home hero background in three.js: the facade photo with a slow light sweep, panels that slide a little with the pointer,
   a soft spotlight that follows it, and drifting cloud that carries the dark top into white. Falls back to the plain CSS
   picture (hero:before) when WebGL or the photo is not available. Stops when off screen; still for reduced motion. */
(function () {
  'use strict';
  var hero = document.querySelector('#home .hero'), cv = document.getElementById('heroGl'); if (!hero || !cv) return;
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function boot() {
    var T = window.THREE, renderer; if (!T) return;
    try { renderer = new T.WebGLRenderer({ canvas: cv, alpha: false, antialias: false, powerPreference: 'low-power' }); } catch (e) { return; }
    var scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var U = { uTex: { value: null }, uRes: { value: new T.Vector2(1, 1) }, uAsp: { value: 1 }, uMouse: { value: new T.Vector2(.5, .4) }, uTime: { value: 0 }, uMotion: { value: RM ? 0 : 1 }, uCloud: { value: .5 } };
    var mat = new T.ShaderMaterial({
      uniforms: U, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: [
        'precision highp float;varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uRes,uMouse;uniform float uAsp,uTime,uMotion,uCloud;',
        'float hash(float n){return fract(sin(n)*43758.5453);}',
        'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
        'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}',
        'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.02;a*=.5;}return v;}',
        'void main(){',
        ' vec2 uv=vUv;float ca=uRes.x/uRes.y;vec2 s=ca>uAsp?vec2(1.,uAsp/ca):vec2(ca/uAsp,1.);',
        ' vec2 m=(uMouse-.5)*uMotion;',
        ' float cols=15.;float id=floor(uv.x*cols);float r=hash(id);',
        ' vec2 q=vec2((uv.x-.5)*s.x+.5,1.-(1.-uv.y)*s.y);',
        ' q+=vec2(m.x*.012,-m.y*.006);',
        ' q.y+=(sin(uTime*.35+id*1.9)*.0035+m.x*(r-.5)*.03)*uMotion;',
        ' vec3 c=texture2D(uTex,q).rgb;',
        ' float y=1.-uv.y;',
        ' float d=uv.x-uv.y*.45-(fract(uTime*.05)*2.6-.8);c+=vec3(.2)*exp(-d*d*26.)*(1.-y*.6)*uMotion;',
        ' vec2 mp=vec2(uMouse.x*ca,1.-uMouse.y);float md=distance(vec2(uv.x*ca,uv.y),mp);c+=vec3(.16)*smoothstep(.42,0.,md)*uMotion;',
        ' float veil=mix(.88,.18,smoothstep(0.,.95,y));c=mix(c,vec3(.02,.04,.06),veil);',
        ' float cy=(y-(1.-uCloud))/uCloud;',
        ' vec2 np=vec2(uv.x*ca*2.2+uTime*.02*uMotion+m.x*.2,y*3.2);',
        ' float n=fbm(np+fbm(np*1.6+uTime*.03*uMotion)*1.2);',
        ' float haze=smoothstep(-.3,.7,cy+(n-.5)*.5)*.38;',
        ' float fog=smoothstep(.12,.92,cy+(n-.5)*1.05);fog=max(fog,smoothstep(.8,1.,cy));',
        ' c=mix(c,vec3(.984,.988,.992),max(haze,fog));',
        ' gl_FragColor=vec4(c,1.);}'
      ].join('\n')
    });
    scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
    var tx = new T.TextureLoader().load('assets/hero/facade.webp', function (t) {
      U.uAsp.value = t.image.width / t.image.height; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; ready = true; size(); draw(0); hero.classList.add('gl');
    }, undefined, function () { /* keep the CSS picture */ });
    U.uTex.value = tx;
    var ready = false, vis = true, raf = 0, t0 = performance.now(), mx = .5, my = .4, tx_ = .5, ty_ = .4;
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); U.uRes.value.set(w, h);
      var cs = parseFloat(getComputedStyle(hero).getPropertyValue('--cloud')) || 320; U.uCloud.value = Math.min(.95, cs / Math.max(1, r.height));
    }
    function draw(now) { U.uTime.value = RM ? 4.2 : (now - t0) / 1000; mx += (tx_ - mx) * .06; my += (ty_ - my) * .06; U.uMouse.value.set(mx, my); renderer.render(scene, cam); }
    function loop(now) { raf = 0; if (!vis || document.hidden) return; draw(now); if (!RM) raf = requestAnimationFrame(loop); }
    function run() { if (!raf && vis && ready && !RM) raf = requestAnimationFrame(loop); }
    hero.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); tx_ = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); ty_ = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) run(); }, { threshold: 0 }).observe(hero);
    document.addEventListener('visibilitychange', run);
    addEventListener('resize', function () { if (ready) { size(); draw(performance.now()); } });
    var wait = setInterval(function () { if (ready) { clearInterval(wait); run(); } }, 120);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); hero.classList.remove('gl'); }, false);
  }
  if (window.THREE) boot(); else { var s = document.createElement('script'); s.src = 'assets/vendor/three.min.js'; s.onload = boot; document.head.appendChild(s); }
})();
