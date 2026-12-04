/* Furnished 3D walkthrough of the plan: first-person walking, dollhouse view, three interior styles, time of day, guided tour, and a shareable client view.
   Geometry comes from the same plan data as the builder (walls, openings, floors, stairs, roof). Furniture models: vinish.dev (CC BY 4.0) and KayKit Furniture Bits (CC0).
   Materials are drawn procedurally (wood, stone, plaster, tile), so no texture files are needed. */
(function () {
  'use strict';
  var T = null, loader = null, CACHE = {}, FT = 3.28084;

  /* ---------- furniture catalogue: file, and the size it should have in feet (omitted sizes keep the model's proportions) ---------- */
  var CAT = {
    sofa: { u: 'assets/tour/vinish/sofa.glb', m: 1 }, arm: { u: 'assets/tour/vinish/armchair.glb', m: 1 }, coffee: { u: 'assets/tour/vinish/coffee-table.glb', m: 1 },
    dtable: { u: 'assets/tour/vinish/dining-table.glb', m: 1 }, dchair: { u: 'assets/tour/vinish/dining-chair.glb', m: 1 }, bed: { u: 'assets/tour/vinish/double-bed.glb', m: 1 },
    ward: { u: 'assets/tour/vinish/wardrobe.glb', m: 1 }, shelf: { u: 'assets/tour/vinish/bookshelf.glb', m: 1 }, flamp: { u: 'assets/tour/vinish/floor-lamp.glb', m: 1 },
    desk: { u: 'assets/tour/vinish/office-desk.glb', m: 1 }, ochair: { u: 'assets/tour/vinish/office-chair.glb', m: 1 },
    rug: { u: 'assets/tour/furniture/rug_rectangle_A.gltf', w: 8, d: 5.5, rugc: 1 }, rugO: { u: 'assets/tour/furniture/rug_oval_A.gltf', w: 7, d: 5, rugc: 1 }, rugS: { u: 'assets/tour/furniture/rug_rectangle_stripes_A.gltf', w: 8, d: 5.5, rugc: 1 },
    plant: { u: 'assets/tour/furniture/cactus_medium_A.gltf', h: 2.6 }, plantS: { u: 'assets/tour/furniture/cactus_small_A.gltf', h: 1.4 },
    pic: { u: 'assets/tour/furniture/pictureframe_large_A.gltf', w: 2.4, h: 3 }, picM: { u: 'assets/tour/furniture/pictureframe_medium.gltf', w: 1.6, h: 2 },
    nstand: { u: 'assets/tour/furniture/cabinet_small.gltf', w: 1.8, d: 1.4, h: 2 }, tv: { u: 'assets/tour/furniture/cabinet_medium.gltf', w: 5, d: 1.5, h: 2.1 },
    tlamp: { u: 'assets/tour/furniture/lamp_table.gltf', h: 1.6 }, books: { u: 'assets/tour/furniture/book_set.gltf', w: 1 }
  };
  var CREDITS = 'Furniture: vinish.dev (CC BY 4.0) and KayKit Furniture Bits (CC0)';

  /* ---------- three looks ---------- */
  var STYLES = {
    modern: { name: 'Modern', floor: ['#bdb6aa', '#8d867b'], wall: '#eeeeec', ceil: '#fafafa', stone: ['#2c2d31', '#8e9099'], cab: '#59606a', accent: '#3a4650', tint: 0xdfe6ee, rug: 'rug', rugc: 0x5d6672, glass: 0xbfd4e4 },
    scandi: { name: 'Scandinavian', floor: ['#ddc7a2', '#bfa47a'], wall: '#f7f5f0', ceil: '#ffffff', stone: ['#f1f1ef', '#b9bcc2'], cab: '#efe9df', accent: '#8ea3a7', tint: 0xfff6e8, rug: 'rugS', rugc: 0xd9d1c3, glass: 0xcfe0ea },
    luxury: { name: 'Warm luxury', floor: ['#6d4a30', '#4a301e'], wall: '#e7dbc8', ceil: '#f5eee2', stone: ['#34302a', '#c8a86a'], cab: '#3a2b20', accent: '#b08d57', tint: 0xffd9b0, rug: 'rugO', rugc: 0x7b3a34, glass: 0xd7cdb8 }
  };

  /* ---------- procedural textures ---------- */
  function ctex(size, draw) { var c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function woodTex(base, dark) {
    return ctex(512, function (g, S) {
      var r = rnd(7), n = 8, w = S / n, i, j; g.fillStyle = base; g.fillRect(0, 0, S, S);
      for (i = 0; i < n; i++) {
        g.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0' : '255,255,255') + ',' + (.04 + r() * .08) + ')'; g.fillRect(i * w, 0, w, S);
        for (j = 0; j < 40; j++) { var x = i * w + r() * w, y0 = r() * S; g.strokeStyle = dark; g.globalAlpha = .12 + r() * .18; g.lineWidth = .6 + r(); g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + (r() - .5) * 6, y0 + S * .2, x + (r() - .5) * 6, y0 + S * .5, x + (r() - .5) * 4, y0 + S * .8); g.stroke(); }
        g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * w, 0, 1.5, S);
      }
      for (j = 0; j < 4; j++) g.fillRect(0, r() * S, S, 1.2);
    });
  }
  function stoneTex(base, vein) {
    return ctex(512, function (g, S) {
      var r = rnd(11), i; g.fillStyle = base; g.fillRect(0, 0, S, S);
      for (i = 0; i < 2500; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * .05) + ')'; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
      for (i = 0; i < 9; i++) { var x = r() * S, y = r() * S; g.strokeStyle = vein; g.globalAlpha = .18 + r() * .3; g.lineWidth = .6 + r() * 1.8; g.beginPath(); g.moveTo(x, y); for (var k = 0; k < 14; k++) { x += (r() - .35) * 70; y += (r() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
      g.globalAlpha = 1;
    });
  }
  function plasterTex(base) { return ctex(256, function (g, S) { var r = rnd(5), i; g.fillStyle = base; g.fillRect(0, 0, S, S); for (i = 0; i < 3500; i++) { g.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0' : '255,255,255') + ',' + (r() * .035) + ')'; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); } }); }
  function tileTex(base) { return ctex(256, function (g, S) { g.fillStyle = base; g.fillRect(0, 0, S, S); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; var n = 2, i; for (i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * S / n, 0); g.lineTo(i * S / n, S); g.moveTo(0, i * S / n); g.lineTo(S, i * S / n); g.stroke(); } }); }
  function scaleUV(geo, su, sv) { var uv = geo.attributes.uv, i; for (i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); uv.needsUpdate = true; }

  /* ---------- models ---------- */
  var CUSTOM = null;                                                          // optional: assets/tour/custom/manifest.json maps a catalogue key to your own GLB, e.g. { "sofa": { "u": "my-sofa.glb", "m": 1 } }
  function loadModel(key) {
    var c = (CUSTOM && CUSTOM[key] && Object.assign({}, CAT[key], CUSTOM[key], { u: 'assets/tour/custom/' + CUSTOM[key].u })) || CAT[key]; if (CACHE[key]) return CACHE[key];
    CACHE[key] = new Promise(function (res) {
      loader.load(c.u, function (g) {
        var s = g.scene, box = new T.Box3().setFromObject(s), sz = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
        s.position.set(-ctr.x, -box.min.y, -ctr.z);                          // base centre at the origin
        var wrap = new T.Group(); wrap.add(s);
        var k = c.m ? FT : 1, w = (c.w || 0), d = (c.d || 0), h = (c.h || 0), sx = k, sy = k, sz2 = k;
        if (!c.m) { var base = w ? w / sz.x : d ? d / sz.z : h ? h / sz.y : 1; sx = sy = sz2 = base; if (w && d) { sx = w / sz.x; sz2 = d / sz.z; } if (h && (w || d)) sy = h / sz.y; }
        wrap.scale.set(sx, sy, sz2); wrap.userData.size = { w: sz.x * sx, d: sz.z * sz2, h: sz.y * sy };
        s.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        res(wrap);
      }, undefined, function () { res(null); });
    });
    return CACHE[key];
  }
  function cloneModel(w) { var c = w.clone(true); c.userData.size = w.userData.size; return c; }

  /* ---------- the scene ---------- */
  function Tour(host, data, opts) {
    this.host = host; this.data = data; this.opts = opts || {}; this.cfg = data.cfg; this.FH = this.cfg.wall + this.cfg.slab; this.TH = this.cfg.thick;
    this.style = 'modern'; this.hour = 15; this.mode = 'dollhouse'; this.level = 0; this.keys = {}; this.yaw = 0; this.pitch = 0; this.pos = { x: 0, z: 0, y: 5.5 };
    this.orbit = { yaw: .7, pitch: .95, dist: 80, tx: 0, ty: 0, tz: 0 }; this.colliders = []; this.walls = []; this.lights = []; this.lamps = []; this.issues = [];
    this.placed = []; this.tourState = null; this.disposed = false; this.music = null;
  }
  var P = Tour.prototype;

  P.init = function () {
    var self = this, host = this.host, data = this.data;
    this.canvasHost = document.createElement('div'); this.canvasHost.className = 'tr-view'; host.appendChild(this.canvasHost);
    var r = new T.WebGLRenderer({ antialias: true, alpha: false }); r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.r = r; this.canvasHost.appendChild(r.domElement); r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(72, 1, .2, 2000);
    this.hemi = new T.HemisphereLight(0xdfeaf5, 0x8a8f86, .6); this.scene.add(this.hemi); this.amb = new T.AmbientLight(0xffffff, .3); this.scene.add(this.amb);
    this.sun = new T.DirectionalLight(0xffffff, .9); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.scene.add(this.sun, this.sun.target);
    this.mat = {};
    this.buildMaterials(); this.bbox = this.footprint();
    this.ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({ color: 0xaeb8a4 })); this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = -.82; this.ground.receiveShadow = true; this.scene.add(this.ground);
    this.model = new T.Group(); this.scene.add(this.model);
    this.buildHouse();
    this.ui(); this.bind(); this.resize(); this.setStyle(this.opts.style || 'modern', true); this.setHour(this.opts.hour || 15, true); this.setMode('dollhouse', true);
    var items = this.furnish(); this.loadFurniture(items).then(function () { if (!self.disposed) { self.setStyle(self.style, true); self.render(); self.ready = true; if (self.opts.onReady) self.opts.onReady(self); } });
    this.loop();
  };

  P.footprint = function () { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; this.data.floors.forEach(function (f) { f.rooms.forEach(function (r) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.d); }); }); return { x0: x0, y0: y0, x1: x1, y1: y1, cx: (x0 + x1) / 2, cz: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2 }; };

  P.buildMaterials = function () {
    var m = this.mat;
    m.floor = new T.MeshPhongMaterial({ shininess: 38, specular: 0x333333 }); m.wall = new T.MeshLambertMaterial(); m.ceil = new T.MeshLambertMaterial(); m.stone = new T.MeshPhongMaterial({ shininess: 70, specular: 0x555555 });
    m.tile = new T.MeshPhongMaterial({ shininess: 60, specular: 0x444444 }); m.cab = new T.MeshLambertMaterial(); m.metal = new T.MeshPhongMaterial({ color: 0xb8bcc2, shininess: 80, specular: 0x666666 }); m.dark = new T.MeshLambertMaterial({ color: 0x1b1c1f });
    m.white = new T.MeshPhongMaterial({ color: 0xf4f4f2, shininess: 90, specular: 0x555555 }); m.glass = new T.MeshPhongMaterial({ color: 0xbfd4e4, transparent: true, opacity: .26, shininess: 120, specular: 0xffffff, depthWrite: false }); m.frame = new T.MeshLambertMaterial({ color: 0x2a2b2e });
    m.accent = new T.MeshLambertMaterial(); m.lampG = new T.MeshBasicMaterial({ color: 0xfff1cf }); m.stair = new T.MeshPhongMaterial({ shininess: 30 });
  };

  /* walls with real openings, floors, ceilings, stairs, roof */
  P.buildHouse = function () {
    var self = this, lib = window.UBCBuilder.lib, FH = this.FH, TH = this.TH, WALL = this.cfg.wall, nf = this.data.floors.length;
    this.holes = []; this.colliders = []; this.walls = []; this.ceilGroups = []; this.floorMeshes = [];
    function box(g, x0, x1, y0, y1, z0, z1, mat, cast) { var w = x1 - x0, d = y1 - y0, h = z1 - z0; if (w < .005 || d < .005 || h < .005) return null; var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2); m.castShadow = cast !== false; m.receiveShadow = true; g.add(m); return m; }
    this.box = box;
    function subs(rc, holes) { var out = [rc]; holes.forEach(function (h) { var nx = []; out.forEach(function (q) { var ix0 = Math.max(q[0], h.x), ix1 = Math.min(q[2], h.x + h.w), iy0 = Math.max(q[1], h.y), iy1 = Math.min(q[3], h.y + h.d); if (ix1 <= ix0 + 1e-6 || iy1 <= iy0 + 1e-6) { nx.push(q); return; } if (iy0 > q[1]) nx.push([q[0], q[1], q[2], iy0]); if (iy1 < q[3]) nx.push([q[0], iy1, q[2], q[3]]); if (ix0 > q[0]) nx.push([q[0], iy0, ix0, iy1]); if (ix1 < q[2]) nx.push([ix1, iy0, q[2], iy1]); }); out = nx; }); return out; }
    this.data.floors.forEach(function (fl, f) {
      var zo = f * FH, fg = new T.Group(); fg.position.y = zo; self.model.add(fg); fl.group = fg; var rs = fl.rooms, os = fl.ops || [], st = fl.stairs || [], below = f > 0 ? (self.data.floors[f - 1].stairs || []) : [], cg = new T.Group(); fg.add(cg); self.ceilGroups.push(cg);
      rs.forEach(function (r) {
        if (r.kind === 'void' || r.kind === 'courtyard') return;
        var floorMat = /wash|bath|toilet|wc/i.test(r.n) ? self.mat.tile : self.mat.floor, tm = floorMat === self.mat.tile;
        subs([r.x, r.y, r.x + r.w, r.y + r.d], below).forEach(function (q) {
          var geo = new T.PlaneGeometry(q[2] - q[0], q[3] - q[1]); scaleUV(geo, (q[2] - q[0]) / (tm ? 2 : 4), (q[3] - q[1]) / (tm ? 2 : 4));
          var m = new T.Mesh(geo, floorMat); m.rotation.x = -Math.PI / 2; m.position.set((q[0] + q[2]) / 2, .01, (q[1] + q[3]) / 2); m.receiveShadow = true; fg.add(m); self.floorMeshes.push(m);
          box(fg, q[0], q[2], q[1], q[3], -(FH - WALL), 0, self.mat.ceil);                       // the slab under this floor
        });
        var cgm = new T.Mesh(new T.PlaneGeometry(r.w, r.d), self.mat.ceil); cgm.rotation.x = Math.PI / 2; cgm.position.set(r.x + r.w / 2, WALL, r.y + r.d / 2); cg.add(cgm);   // ceiling
        var A = [r.x, r.y], B = [r.x + r.w, r.y], C = [r.x + r.w, r.y + r.d], D = [r.x, r.y + r.d];
        [[A, B, 0, -1], [B, C, 1, 0], [C, D, 0, 1], [D, A, -1, 0]].forEach(function (e) {
          lib.wallSegs(r, e, rs, false).forEach(function (sg) {
            var cuts = lib.opsOn(os, rs, sg), full = new T.Group(), low = new T.Group(), Hh = r.kind === 'balcony' ? 3.5 : WALL;
            function build(g, H) {
              var c = sg.c, horiz = sg.horiz, e0 = horiz ? TH / 2 : 0;
              function part(u0, u1, z0, z1, mat, col, cast) { if (u1 - u0 < .005 || z1 - z0 < .005) return; var m = horiz ? box(g, u0, u1, c - TH / 2, c + TH / 2, z0, z1, mat, cast) : box(g, c - TH / 2, c + TH / 2, u0, u1, z0, z1, mat, cast); if (col && g === full && z0 < 5.5 && m) self.colliders.push({ f: f, x0: horiz ? u0 : c - TH / 2, x1: horiz ? u1 : c + TH / 2, z0: horiz ? c - TH / 2 : u0, z1: horiz ? c + TH / 2 : u1 }); }
              var cur = sg.u0 - e0; cuts.sort(function (p, q) { return p.lo - q.lo; });
              cuts.forEach(function (o) {
                var lo = Math.max(sg.u0, o.lo), hi = Math.min(sg.u1, o.hi), z0 = o.sill, z1 = Math.min(o.sill + o.h, H);
                part(cur, lo, 0, H, self.mat.wall, true); if (z0 > .01) part(lo, hi, 0, Math.min(z0, H), self.mat.wall, true); if (z1 < H - .01) part(lo, hi, z1, H, self.mat.wall, false);
                if (z1 > z0 + .05) {
                  var fw = .12, add = function (a0, a1, b0, b1, y0, y1, mat) { if (horiz) box(g, a0, a1, c - b1, c + b1, y0, y1, mat, false); else box(g, c - b1, c + b1, a0, a1, y0, y1, mat, false); };
                  if (o.k === 'window') { add(lo, hi, 0, .02, z0, z1, self.mat.glass); add(lo, lo + fw, 0, .1, z0, z1, self.mat.frame); add(hi - fw, hi, 0, .1, z0, z1, self.mat.frame); add(lo, hi, 0, .1, z0, z0 + fw, self.mat.frame); add(lo, hi, 0, .1, z1 - fw, z1, self.mat.frame); add((lo + hi) / 2 - .04, (lo + hi) / 2 + .04, 0, .08, z0, z1, self.mat.frame); }
                  else { add(lo, lo + fw, 0, .12, z0, z1, self.mat.frame); add(hi - fw, hi, 0, .12, z0, z1, self.mat.frame); add(lo, hi, 0, .12, z1 - fw, z1, self.mat.frame); }
                }
                cur = Math.max(cur, hi);
              });
              part(cur, sg.u1 + e0, 0, H, self.mat.wall, true);
            }
            build(full, Hh); build(low, Math.min(1.2, Hh)); fg.add(full); fg.add(low); low.visible = false;
            self.walls.push({ full: full, low: low, nx: sg.nx, ny: sg.ny, f: f });
          });
        });
      });
      st.forEach(function (s) {                                                                   // steps
        var vert = s.dir === 'n' || s.dir === 's', run = vert ? s.d : s.w, n = Math.max(3, Math.round(run / .9)), tr = run / n, rise = FH / n;
        for (var i = 1; i <= n; i++) { var a0 = (i - 1) * tr, a1 = i * tr, x0, x1, y0, y1; if (s.dir === 'n') { x0 = s.x; x1 = s.x + s.w; y0 = s.y + s.d - a1; y1 = s.y + s.d - a0; } else if (s.dir === 's') { x0 = s.x; x1 = s.x + s.w; y0 = s.y + a0; y1 = s.y + a1; } else if (s.dir === 'e') { y0 = s.y; y1 = s.y + s.d; x0 = s.x + a0; x1 = s.x + a1; } else { y0 = s.y; y1 = s.y + s.d; x0 = s.x + s.w - a1; x1 = s.x + s.w - a0; } box(fg, x0, x1, y0, y1, 0, i * rise, self.mat.stair); }
      });
    });
    this.roofG = new T.Group(); this.model.add(this.roofG);
    if (window.UBCGeom) {                                                                             // roof from the same exact solver as the builder
      var rp = window.UBCGeom.roofPlan(this.data.floors, this.cfg, (this.data.roof && this.data.roof.type) || 'gable'), rm = new T.MeshLambertMaterial({ color: 0x55575c, side: T.DoubleSide });
      rp.faces.forEach(function (fc) { var pos = [], i; for (i = 1; i < fc.pts.length - 1; i++) [fc.pts[0], fc.pts[i], fc.pts[i + 1]].forEach(function (q) { pos.push(q[0], q[2], q[1]); }); var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); var m = new T.Mesh(g, fc.kind === 'gable' ? self.mat.wall : rm); m.castShadow = true; m.receiveShadow = true; self.roofG.add(m); });
    }
  };

  /* ---------- furniture layout: rules by room type, with clearance from doors, windows and stairs ---------- */
  P.furnish = function () {
    var self = this, lib = window.UBCBuilder.lib, items = [], TH = this.TH, tt = TH / 2 + .05;
    this.data.floors.forEach(function (fl, f) {
      var rs = fl.rooms, os = fl.ops || [], st = fl.stairs || [], hard = [], tall = [];
      function R(x0, z0, x1, z1) { return [x0, z0, x1, z1]; }
      function hit(a, b, m) { m = m || 0; return a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m; }
      os.forEach(function (op) {
        var room = null; rs.forEach(function (q) { if (q.id === op.rid) room = q; }); if (!room) return; var g = lib.geo(room, op), horiz = g.tx !== 0, h = op.w / 2 + .4;
        if (op.k === 'door') hard.push(horiz ? R(g.cx - h, g.cy - 3.6, g.cx + h, g.cy + 3.6) : R(g.cx - 3.6, g.cy - h, g.cx + 3.6, g.cy + h));
        else { var dep = 1.8, inx = g.ix * dep / 2, iny = g.iy * dep / 2; tall.push(horiz ? R(g.cx - h, g.cy + (g.iy > 0 ? 0 : -dep), g.cx + h, g.cy + (g.iy > 0 ? dep : 0)) : R(g.cx + (g.ix > 0 ? 0 : -dep), g.cy - h, g.cx + (g.ix > 0 ? dep : 0), g.cy + h)); }
      });
      st.forEach(function (s) { hard.push(R(s.x - 1, s.y - 1, s.x + s.w + 1, s.y + s.d + 1)); });
      if (f > 0) (self.data.floors[f - 1].stairs || []).forEach(function (s) { hard.push(R(s.x - 1, s.y - 1, s.x + s.w + 1, s.y + s.d + 1)); });
      rs.forEach(function (r) {
        if (r.kind === 'void' || r.kind === 'courtyard' || r.kind === 'balcony') return;
        var inner = R(r.x + tt, r.y + tt, r.x + r.w - tt, r.y + r.d - tt), placed = [];
        function ok(rect, isTall, m) { if (rect[0] < inner[0] - .01 || rect[1] < inner[1] - .01 || rect[2] > inner[2] + .01 || rect[3] > inner[3] + .01) return false; for (var i = 0; i < hard.length; i++) if (hit(rect, hard[i])) return false; if (isTall) for (i = 0; i < tall.length; i++) if (hit(rect, tall[i])) return false; for (i = 0; i < placed.length; i++) if (hit(rect, placed[i], m == null ? .25 : m)) return false; return true; }
        function add(key, cx, cz, rot, w, d, o) { o = o || {}; var q = Math.abs(Math.sin(rot)) > .5; var fw = q ? d : w, fd = q ? w : d; items.push({ key: key, f: f, x: cx, z: cz, rot: rot, y: o.y || 0, room: r, w: w, d: d, h: o.h || 0, glow: o.glow }); if (!o.soft) placed.push(R(cx - fw / 2, cz - fd / 2, cx + fw / 2, cz + fd / 2)); }
        var SIDES = [['N', r.w, 0], ['S', r.w, Math.PI], ['W', r.d, Math.PI / 2], ['E', r.d, -Math.PI / 2]];
        function wallSpots(side, w, d) {                                                                // positions along one wall, middle first
          var len = side === 'N' || side === 'S' ? r.w : r.d, out = [], k, c = len / 2, rot = side === 'N' ? 0 : side === 'S' ? Math.PI : side === 'W' ? Math.PI / 2 : -Math.PI / 2;
          for (k = 0; k * .5 <= len / 2; k++) [c - k * .5, c + k * .5].forEach(function (u) {
            if (u - w / 2 < tt - .01 || u + w / 2 > len - tt + .01) return;
            var x, z; if (side === 'N') { x = r.x + u; z = r.y + tt + d / 2; } else if (side === 'S') { x = r.x + u; z = r.y + r.d - tt - d / 2; } else if (side === 'W') { x = r.x + tt + d / 2; z = r.y + u; } else { x = r.x + r.w - tt - d / 2; z = r.y + u; }
            out.push({ x: x, z: z, rot: rot, side: side });
          });
          return out;
        }
        function foot(p, w, d) { var q = Math.abs(Math.sin(p.rot)) > .5; return q ? R(p.x - d / 2, p.z - w / 2, p.x + d / 2, p.z + w / 2) : R(p.x - w / 2, p.z - d / 2, p.x + w / 2, p.z + d / 2); }
        function onWall(key, w, d, sides, isTall, o) { for (var i = 0; i < sides.length; i++) { var sp = wallSpots(sides[i], w, d); for (var j = 0; j < sp.length; j++) if (ok(foot(sp[j], w, d), isTall)) { add(key, sp[j].x, sp[j].z, sp[j].rot, w, d, o); return sp[j]; } } return null; }
        function inward(p, dist) { var v = p.side === 'N' ? [0, 1] : p.side === 'S' ? [0, -1] : p.side === 'W' ? [1, 0] : [-1, 0]; return { x: p.x + v[0] * dist, z: p.z + v[1] * dist, v: v }; }
        var longSides = SIDES.slice().sort(function (a, b) { return b[1] - a[1]; }).map(function (s) { return s[0]; }), nm = r.n, area = r.w * r.d;
        function wallY(key, side, along, y, w, h, base) { var rot = side === 'N' ? 0 : side === 'S' ? Math.PI : side === 'W' ? Math.PI / 2 : -Math.PI / 2, x, z; if (side === 'N') { x = r.x + along; z = r.y + tt + .05; } else if (side === 'S') { x = r.x + along; z = r.y + r.d - tt - .05; } else if (side === 'W') { x = r.x + tt + .05; z = r.y + along; } else { x = r.x + r.w - tt - .05; z = r.y + along; } items.push({ key: key, f: f, x: x, z: z, rot: rot, y: y, room: r, w: w, d: .1, h: h, wall: true }); }
        if (/bed|master|guest/i.test(nm)) {
          var bw = 6, bd = 7.1; if (r.w < 9 || r.d < 9) { /* a small room still gets a bed */ }
          var b = onWall('bed', bw, bd, longSides, false);
          if (b) {
            var inn = inward(b, 0), lat = b.side === 'N' || b.side === 'S' ? [1, 0] : [0, 1];
            [-1, 1].forEach(function (sg) { var nx = b.x + lat[0] * sg * (bw / 2 + 1.1), nz = b.z + lat[1] * sg * (bw / 2 + 1.1), pos = { x: b.side === 'N' || b.side === 'S' ? nx : b.x - (b.side === 'W' ? 0 : 0), z: nz, rot: b.rot, side: b.side };
              var cxx = b.side === 'N' || b.side === 'S' ? nx : (b.side === 'W' ? r.x + tt + .7 : r.x + r.w - tt - .7), czz = b.side === 'N' || b.side === 'S' ? (b.side === 'N' ? r.y + tt + .7 : r.y + r.d - tt - .7) : nz;
              var rc = foot({ x: cxx, z: czz, rot: b.rot }, 1.8, 1.4); if (ok(rc, false, 0)) { add('nstand', cxx, czz, b.rot, 1.8, 1.4, { h: 2 }); items.push({ key: 'tlamp', f: f, x: cxx, z: czz, rot: b.rot, y: 2, room: r, w: 1, d: 1, h: 1.6, lamp: true }); } });
            if (r.w >= 10 && r.d >= 10) { var ru = inward(b, bd / 2 + 1.4); items.push({ key: 'rugX', f: f, x: ru.x, z: ru.z, rot: b.rot, y: .02, room: r, w: 8, d: 5.5, h: .1, rug: true }); }
            wallY('pic', b.side, b.side === 'N' || b.side === 'S' ? b.x - r.x : b.z - r.y, 4.4, 3, 3.8);
          }
          onWall('ward', 3.5, 2.1, longSides, true);
          if (area > 120) onWall('plant', 1.2, 1.2, ['N', 'S', 'E', 'W'], false);
        } else if (/living|great|family|lounge/i.test(nm)) {
          var sf = onWall('sofa', 7.3, 3.1, longSides, false);
          if (sf) {
            var cp = inward(sf, 3.1 / 2 + 2.9), rg = inward(sf, 3.1 / 2 + 2.6);
            items.push({ key: 'rugX', f: f, x: rg.x, z: rg.z, rot: sf.rot, y: .02, room: r, w: 8.5, d: 6, h: .1, rug: true });
            if (ok(foot({ x: cp.x, z: cp.z, rot: sf.rot }, 3.8, 2), false, 0)) add('coffee', cp.x, cp.z, sf.rot, 3.8, 2, { soft: true });
            var op = { N: 'S', S: 'N', W: 'E', E: 'W' }[sf.side], tv = onWall('tv', 5, 1.5, [op], false);
            if (tv) wallY('picM', op, op === 'N' || op === 'S' ? tv.x - r.x : tv.z - r.y, 4.6, 2, 2.4);
            var ar = inward(sf, 3.1 / 2 + 6.6), side2 = sf.side === 'N' || sf.side === 'S' ? [1, 0] : [0, 1], armPos = { x: ar.x + side2[0] * 4.6, z: ar.z + side2[1] * 4.6, rot: sf.rot + Math.PI };
            if (ok(foot(armPos, 2.6, 2.9), false)) add('arm', armPos.x, armPos.z, armPos.rot, 2.6, 2.9);
            wallY('pic', sf.side, sf.side === 'N' || sf.side === 'S' ? sf.x - r.x : sf.z - r.y, 4.6, 3, 3.8);
          }
          onWall('flamp', 1.5, 1.5, ['N', 'S', 'W', 'E'], true, { lamp: true }); onWall('shelf', 3, 1, ['N', 'S', 'W', 'E'], true); onWall('plant', 1.2, 1.2, ['N', 'S', 'W', 'E'], false);
        } else if (/dining/i.test(nm)) {
          var alongX = r.w >= r.d, tw = alongX ? 6 : 3, td = alongX ? 3 : 6, cx = r.x + r.w / 2, cz = r.y + r.d / 2;
          if (ok(R(cx - tw / 2 - 1.7, cz - td / 2 - 1.7, cx + tw / 2 + 1.7, cz + td / 2 + 1.7), false, 0) || area > 60) {
            items.push({ key: 'rugX', f: f, x: cx, z: cz, rot: alongX ? 0 : Math.PI / 2, y: .02, room: r, w: 8.5, d: 6, h: .1, rug: true });
            add('dtable', cx, cz, alongX ? 0 : Math.PI / 2, 6, 3);
            var offs = [-1.7, 0, 1.7]; offs.forEach(function (o) { if (alongX) { add('dchair', cx + o, cz - 2.2, 0, 1.5, 1.8, { soft: true }); add('dchair', cx + o, cz + 2.2, Math.PI, 1.5, 1.8, { soft: true }); } else { add('dchair', cx - 2.2, cz + o, Math.PI / 2, 1.5, 1.8, { soft: true }); add('dchair', cx + 2.2, cz + o, -Math.PI / 2, 1.5, 1.8, { soft: true }); } });
          }
          onWall('shelf', 3, 1, longSides, true); onWall('plant', 1.2, 1.2, ['N', 'S', 'W', 'E'], false);
        } else if (/kitchen/i.test(nm)) {
          self.kitchen(items, f, r, ok, add, hard, tall, placed, tt, wallY);
        } else if (/wash|bath|toilet|wc/i.test(nm)) {
          self.bath(items, f, r, ok, add, tt);
        } else if (/office|study|desk/i.test(nm)) {
          var dk = onWall('desk', 4.6, 2.8, longSides, false); if (dk) { var cc = inward(dk, 3.6); add('ochair', cc.x, cc.z, dk.rot + Math.PI, 2, 2, { soft: true }); } onWall('shelf', 3, 1, longSides, true); onWall('plant', 1.2, 1.2, ['N', 'S', 'W', 'E'], false);
        } else if (/closet|pantry|utility|laundry/i.test(nm)) {
          onWall('shelf', 3, 1, longSides, false); if (area > 36) onWall('ward', 3.5, 2.1, longSides, false);
        } else if (/garage/i.test(nm)) {
          onWall('shelf', 3, 1, longSides, false);
        } else {                                                                                       // hall, entry, and anything else
          onWall('nstand', 3.2, 1.4, longSides, false); onWall('plant', 1.2, 1.2, ['N', 'S', 'W', 'E'], false); if (area > 70) { onWall('arm', 2.6, 2.9, longSides, false); onWall('shelf', 3, 1, longSides, true); }
        }
      });
    });
    return items;
  };

  P.kitchen = function (items, f, r, ok, add, hard, tall, placed, tt, wallY) {
    var self = this, runs = [], sides = [['N', r.w], ['S', r.w], ['W', r.d], ['E', r.d]].sort(function (a, b) { return b[1] - a[1]; }), used = 0, FHt = 0;
    function freeSegs(side) {                                                                         // stretches of the wall with no door in front
      var len = side === 'N' || side === 'S' ? r.w : r.d, segs = [], u0 = tt, step = .5, u, run = null;
      for (u = tt; u <= len - tt + .01; u += step) {
        var rect = side === 'N' ? [r.x + u, r.y + tt, r.x + u + step, r.y + tt + 2] : side === 'S' ? [r.x + u, r.y + r.d - tt - 2, r.x + u + step, r.y + r.d - tt] : side === 'W' ? [r.x + tt, r.y + u, r.x + tt + 2, r.y + u + step] : [r.x + r.w - tt - 2, r.y + u, r.x + r.w - tt, r.y + u + step];
        var blocked = hard.some(function (h) { return rect[0] < h[2] && rect[2] > h[0] && rect[1] < h[3] && rect[3] > h[1]; }) || placed.some(function (h) { return rect[0] < h[2] && rect[2] > h[0] && rect[1] < h[3] && rect[3] > h[1]; });
        if (!blocked) { if (!run) run = [u, u]; run[1] = u + step; } else if (run) { segs.push(run); run = null; }
      }
      if (run) segs.push(run); return segs.filter(function (s) { return s[1] - s[0] >= 3; });
    }
    sides.slice(0, 3).forEach(function (s, idx) {
      if (used >= 2) return; var segs = freeSegs(s[0]).sort(function (a, b) { return (b[1] - b[0]) - (a[1] - a[0]); }); if (!segs.length) return;
      var sg = segs[0], u0 = sg[0], u1 = Math.min(sg[1], u0 + 14); used++;
      var cabs = { side: s[0], u0: u0, u1: u1 }; runs.push(cabs);
      var side = s[0], rot = side === 'N' ? 0 : side === 'S' ? Math.PI : side === 'W' ? Math.PI / 2 : -Math.PI / 2;
      var wins = []; tall.forEach(function (w) { var a = side === 'N' || side === 'S' ? [w[0] - r.x, w[2] - r.x, w[1], w[3], r.y, r.y + r.d] : [w[1] - r.y, w[3] - r.y, w[0], w[2], r.x, r.x + r.w]; var near = side === 'N' ? Math.abs(w[1] - (r.y)) < 2.2 : side === 'S' ? Math.abs(w[3] - (r.y + r.d)) < 2.2 : side === 'W' ? Math.abs(w[0] - r.x) < 2.2 : Math.abs(w[2] - (r.x + r.w)) < 2.2; if (near && a[1] > u0 && a[0] < u1) wins.push([a[0] - .3, a[1] + .3]); });
      items.push({ key: 'kcab', f: f, room: r, side: side, u0: u0, u1: u1, rot: rot, proc: true, wins: wins });
      var rect = side === 'N' ? [r.x + u0, r.y + tt, r.x + u1, r.y + tt + 2.1] : side === 'S' ? [r.x + u0, r.y + r.d - tt - 2.1, r.x + u1, r.y + r.d - tt] : side === 'W' ? [r.x + tt, r.y + u0, r.x + tt + 2.1, r.y + u1] : [r.x + r.w - tt - 2.1, r.y + u0, r.x + r.w - tt, r.y + u1];
      placed.push(rect);
    });
    if (r.w >= 10 && r.d >= 10) { var ix = r.x + r.w / 2, iz = r.y + r.d / 2, iw = 5.5, id = 2.6, rc = [ix - iw / 2, iz - id / 2, ix + iw / 2, iz + id / 2]; if (ok(rc, false, 2.6)) { items.push({ key: 'island', f: f, x: ix, z: iz, room: r, w: iw, d: id, proc: true }); placed.push(rc); } }
  };

  P.bath = function (items, f, r, ok, add, tt) {
    var sides = [['N', r.w], ['S', r.w], ['W', r.d], ['E', r.d]].sort(function (a, b) { return b[1] - a[1]; });
    items.push({ key: 'bath', f: f, room: r, sides: sides.map(function (s) { return s[0]; }), proc: true });
  };

  /* ---------- placing the models and the procedural pieces in the scene ---------- */
  P.loadFurniture = function (items) {
    var self = this, keys = {}; items.forEach(function (it) { if (!it.proc) keys[it.key === 'rugX' ? STYLES[self.style].rug : it.key] = 1; }); self.allStyles = Object.keys(STYLES);
    Object.keys(STYLES).forEach(function (s) { keys[STYLES[s].rug] = 1; });
    return Promise.all(Object.keys(keys).map(function (k) { return loadModel(k); })).then(function () {
      self.items = items; self.furn = []; self.occ = [];
      items.forEach(function (it) {
        if (!it.proc) return; var o = self.procedural(it); if (o) { self.data.floors[it.f].group.add(o); self.furn.push({ it: it, obj: o }); }
      });
      self.placeModels();
    });
  };
  P.placeModels = function () {
    var self = this, FT2 = 1;
    (this.modelObjs || []).forEach(function (m) { if (m.parent) m.parent.remove(m); }); this.modelObjs = []; var gen = this.gen = (this.gen || 0) + 1;
    this.lamps = [];
    this.items.forEach(function (it) {
      if (it.proc) return; var key = it.key === 'rugX' ? STYLES[self.style].rug : it.key, base = CACHE[key]; if (!base) return;
      base.then(function (w) {
        if (!w || self.disposed || gen !== self.gen) return; var o = cloneModel(w), sz = w.userData.size, fg = self.data.floors[it.f].group;
        if (it.wall) { o.rotation.y = it.rot; o.position.set(it.x, it.y, it.z); o.position.x += Math.sin(it.rot) * 0; }
        else { o.rotation.y = it.rot; o.position.set(it.x, it.y || 0, it.z); }
        if (it.rug) { var sx = it.w / sz.w, sz2 = it.d / sz.d; o.scale.set(o.scale.x * sx, o.scale.y, o.scale.z * sz2); }
        fg.add(o); self.modelObjs.push(o); o.userData.it = it;
        if (it.lamp) { self.lamps.push({ o: o, f: it.f, x: it.x, z: it.z, y: (it.y || 0) + (sz.h || 3) * .85 }); }
        self.applyTint(o); if (it.rug) o.traverse(function (m) { if (m.isMesh) m.material = new T.MeshLambertMaterial({ color: STYLES[self.style].rugc }); });
      });
    });
    Promise.all(Object.keys(CACHE).map(function (k) { return CACHE[k]; })).then(function () { setTimeout(function () { if (!self.disposed && gen === self.gen) { self.buildLights(); self.setHour(self.hour, true); self.collectColliders(); self.dirty = true; } }, 50); });
  };
  P.applyTint = function (o) { var st = STYLES[this.style]; o.traverse(function (m) { if (m.isMesh && m.material) { var mats = Array.isArray(m.material) ? m.material : [m.material]; mats.forEach(function (mt) { if (mt.color && /fabric|cloth|sofa|upholster|cushion|blanket|linen|bed/i.test(mt.name || '')) mt.color.set(st.tint).multiplyScalar(.95); if (mt.map === null || !mt.name) { /* keep atlas colours */ } }); if (!m.userData.kk && m.material.map && /furniturebits/.test((m.material.map.image && m.material.map.image.src) || '')) { m.material.color.set(st.tint); } } }); };

  P.procedural = function (it) {
    var T_ = T, r = it.room, g = new T.Group(), self = this, M = this.mat, tt = this.TH / 2 + .05, box = this.box;
    function b(w, h, d, x, y, z, mat) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
    function cyl(rt, rb, h, x, y, z, mat, seg) { var m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
    if (it.key === 'kcab') {
      var len = it.u1 - it.u0, side = it.side, c = (it.u0 + it.u1) / 2, horiz = side === 'N' || side === 'S';
      function P3(u, dep) { return side === 'N' ? [r.x + u, r.y + tt + dep] : side === 'S' ? [r.x + u, r.y + r.d - tt - dep] : side === 'W' ? [r.x + tt + dep, r.y + u] : [r.x + r.w - tt - dep, r.y + u]; }
      function row(len2, dep, h, y, u, mat) { var p = P3(u, dep / 2); return horiz ? b(len2, h, dep, p[0], y, p[1], mat) : b(dep, h, len2, p[0], y, p[1], mat); }
      row(len, 2, 2.95, 0, c, M.cab); row(len, 2.12, .13, 2.95, c, M.stone);
      var sinkU = it.u0 + len * .3, hobU = it.u0 + len * .7; var sp = P3(sinkU, 1.05), hp = P3(hobU, 1.05);
      if (len > 6) { b(horiz ? 2.2 : 1.4, .08, horiz ? 1.4 : 2.2, sp[0], 3.08, sp[1], M.dark); b(horiz ? 2 : .12, .12, horiz ? .12 : 2, sp[0], 3.08, sp[1], M.metal); var hm = b(horiz ? 2.3 : 1.8, .06, horiz ? 1.8 : 2.3, hp[0], 3.08, hp[1], M.dark); [-.45, .45].forEach(function (a) { [-.4, .4].forEach(function (bb) { cyl(.28, .28, .03, hp[0] + (horiz ? a : bb), 3.14, hp[1] + (horiz ? bb : a), M.metal, 18); }); }); }
      if (len > 7) { var fu = it.u0 + 1.5, fp = P3(fu, 1.3); b(horiz ? 3 : 2.6, 6, horiz ? 2.6 : 3, fp[0], 0, fp[1], M.metal); }
      var segs = [[it.u0 + 3.6, it.u1]]; (it.wins || []).forEach(function (w) { var nx = []; segs.forEach(function (s2) { if (w[1] <= s2[0] || w[0] >= s2[1]) { nx.push(s2); return; } if (w[0] > s2[0]) nx.push([s2[0], w[0]]); if (w[1] < s2[1]) nx.push([w[1], s2[1]]); }); segs = nx; });
      segs.forEach(function (s2) { var uL = s2[1] - s2[0]; if (uL > 1.6) { var up = P3((s2[0] + s2[1]) / 2, .55); if (horiz) b(uL, 2.4, 1.1, up[0], 4.9, up[1], M.cab); else b(1.1, 2.4, uL, up[0], 4.9, up[1], M.cab); } });
      g.userData.colSide = it; return g;
    }
    if (it.key === 'island') { b(it.w, 2.95, it.d, it.x, 0, it.z, M.cab); b(it.w + .3, .13, it.d + .3, it.x, 2.95, it.z, M.stone); [-1.6, 0, 1.6].forEach(function (o) { var sx = it.x + o, sz = it.z + it.d / 2 + 1.1; cyl(.5, .5, .15, sx, 2.2, sz, M.accent); cyl(.06, .06, 2.2, sx, 0, sz, M.dark, 8); }); return g; }
    if (it.key === 'bath') {
      var s0 = it.sides, taken = [], rw = r.w, rd = r.d;
      function place(fn) { for (var i = 0; i < s0.length; i++) if (taken.indexOf(s0[i]) < 0) { taken.push(s0[i]); fn(s0[i]); return; } }
      function pos(side, u, dep) { return side === 'N' ? [r.x + u, r.y + tt + dep] : side === 'S' ? [r.x + u, r.y + r.d - tt - dep] : side === 'W' ? [r.x + tt + dep, r.y + u] : [r.x + r.w - tt - dep, r.y + u]; }
      function dims(side, a, d) { return side === 'N' || side === 'S' ? [a, d] : [d, a]; }
      var lenOf = function (side) { return side === 'N' || side === 'S' ? rw : rd; };
      place(function (side) { var L2 = lenOf(side), p = pos(side, L2 * .3, 1.2), dm = dims(side, 2.6, 1.8); b(dm[0], 2.7, dm[1], p[0], 0, p[1], M.cab); b(dm[0] + .1, .1, dm[1] + .1, p[0], 2.7, p[1], M.stone); b(dm[0] * .6, .12, dm[1] * .6, p[0], 2.78, p[1], M.white); var mp = pos(side, L2 * .3, .06), md = dims(side, 2.4, .05); b(md[0], 3, md[1], mp[0], 3.8, mp[1], M.metal); });
      place(function (side) { var L2 = lenOf(side), p = pos(side, L2 * .7, .85), dm = dims(side, 1.4, 1.7); b(dm[0], .9, dm[1], p[0], 0, p[1], M.white); var tp = pos(side, L2 * .7, .35), td = dims(side, 1.3, .55); b(td[0], 1.5, td[1], tp[0], 0, tp[1], M.white); });
      if (r.w * r.d > 45) place(function (side) { var L2 = lenOf(side), p = pos(side, L2 / 2, 1.3), dm = dims(side, Math.min(5, L2 - 1), 2.6); b(dm[0], 1.7, dm[1], p[0], 0, p[1], M.white); });
      return g;
    }
    return null;
  };

  P.collectColliders = function () {
    var self = this; this.furnCol = [];
    (this.modelObjs || []).forEach(function (o) { var it = o.userData.it; if (!it || it.rug || it.wall || it.soft && it.key === 'dchair') return; var bb = new T.Box3().setFromObject(o); var sz = bb.getSize(new T.Vector3()); if (sz.y < .4) return; self.furnCol.push({ f: it.f, x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z }); });
  };

  /* ---------- lights ---------- */
  P.buildLights = function () {
    var self = this; (this.roomLights || []).forEach(function (l) { l.parent && l.parent.remove(l); }); this.roomLights = []; (this.discs || []).forEach(function (d) { d.parent && d.parent.remove(d); }); this.discs = [];
    var all = []; this.data.floors.forEach(function (fl, f) { fl.rooms.forEach(function (r) { if (r.kind === 'void' || r.kind === 'courtyard' || r.kind === 'balcony') return; all.push({ r: r, f: f, a: r.w * r.d }); }); });
    all.sort(function (a, b) { return b.a - a.a; });
    all.forEach(function (q, i) {
      var r = q.r, fg = self.data.floors[q.f].group, disc = new T.Mesh(new T.CylinderGeometry(.55, .55, .08, 24), self.mat.lampG); disc.position.set(r.x + r.w / 2, self.cfg.wall - .04, r.y + r.d / 2); fg.add(disc); self.discs.push(disc);
      if (i < 10) { var pl = new T.PointLight(0xffe2b0, 0, 40, 1.6); pl.position.set(r.x + r.w / 2, self.cfg.wall - .6, r.y + r.d / 2); fg.add(pl); self.roomLights.push(pl); }
    });
    this.lampLights = []; this.lamps.slice(0, 6).forEach(function (l) { var pl = new T.PointLight(0xffd9a0, 0, 16, 1.8); pl.position.set(l.x, l.y, l.z); self.data.floors[l.f].group.add(pl); self.lampLights.push(pl); });
  };

  /* ---------- style and time of day ---------- */
  P.setStyle = function (k, quiet) {
    var st = STYLES[k] || STYLES.modern; this.style = k; var M = this.mat;
    M.floor.map = woodTex(st.floor[0], st.floor[1]); M.floor.color.set(0xffffff); M.floor.needsUpdate = true;
    M.wall.map = plasterTex(st.wall); M.wall.map.repeat.set(.25, .25); M.wall.color.set(0xffffff); M.wall.needsUpdate = true; M.ceil.color.set(st.ceil); M.ceil.needsUpdate = true;
    M.stone.map = stoneTex(st.stone[0], st.stone[1]); M.stone.map.repeat.set(.6, .6); M.stone.needsUpdate = true; M.tile.map = tileTex(k === 'luxury' ? '#d8cdb9' : k === 'scandi' ? '#eef0f0' : '#c9ccd0'); M.tile.needsUpdate = true;
    M.cab.color.set(st.cab); M.accent.color.set(st.accent); M.stair.map = woodTex(st.floor[0], st.floor[1]); M.stair.needsUpdate = true; M.glass.color.set(st.glass);
    var self = this; this.walls.forEach(function (w) { [w.full, w.low].forEach(function (g) { g.traverse(function (m) { if (m.isMesh && m.material === M.wall) { m.geometry.attributes.uv && 0; } }); }); });
    if (this.modelObjs && this.items) this.placeModels();
    if (this.ui_) this.ui_.styleBtns.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === k); });
    if (!quiet) this.render();
  };
  P.setHour = function (h, quiet) {
    this.hour = h; var t = (h - 6) / 16, el = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI), day = Math.max(0, Math.min(1, el * 1.6)), night = 1 - Math.max(0, Math.min(1, el * 3.2)), warm = Math.max(0, 1 - Math.abs(el - .12) * 6);
    var az = (-1 + 2 * t) * 1.2, R = this.bbox.r * 3 + 40, tx = this.bbox.cx, tz = this.bbox.cz;
    this.sun.position.set(tx + Math.sin(az) * R, 14 + el * R * .9, tz + (-Math.cos(az) * .6 - .4) * R); this.sun.target.position.set(tx, 4, tz);
    var sc = this.sun.shadow.camera, sr = this.bbox.r * 1.5 + 20; sc.left = -sr; sc.right = sr; sc.top = sr; sc.bottom = -sr; sc.near = 1; sc.far = R * 4; sc.updateProjectionMatrix();
    var c = new T.Color(0xffffff).lerp(new T.Color(0xffb36b), warm * .8).lerp(new T.Color(0x6a7fb8), night * .6); this.sun.color.copy(c); this.sun.intensity = .08 + day * .95;
    this.hemi.intensity = .12 + day * .75; this.amb.intensity = .05 + day * .32; this.hemi.color.set(new T.Color(0xdfeaf5).lerp(new T.Color(0x24304f), night)); this.hemi.groundColor.set(new T.Color(0x8a8f86).lerp(new T.Color(0x12141a), night));
    var sky = new T.Color(0xcfe4f6).lerp(new T.Color(0xf6b27a), warm * .7).lerp(new T.Color(0x0b1124), night); this.scene.background = sky; this.scene.fog = new T.Fog(sky.getHex(), 120, 520);
    this.ground.material.color.set(new T.Color(0xaeb8a4).lerp(new T.Color(0x23272b), night * .85));
    var glow = Math.max(0, Math.min(1, (night - .25) / .6)); (this.roomLights || []).forEach(function (l) { l.intensity = glow * .8; }); (this.lampLights || []).forEach(function (l) { l.intensity = glow * .6; });
    this.mat.lampG.color.set(new T.Color(0x8a867c).lerp(new T.Color(0xfff1cf), glow)); this.mat.glass.opacity = .26 + night * .2;
    if (this.ui_ && this.ui_.time) this.ui_.timeLbl.textContent = this.fmtHour(h);
    this.dirty = true; if (!quiet) this.render();
  };
  P.fmtHour = function (h) { var hh = Math.floor(h), mm = Math.round((h - hh) * 60), ap = hh >= 12 ? 'pm' : 'am'; return ((hh + 11) % 12 + 1) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap; };

  /* ---------- views ---------- */
  P.setMode = function (m, quiet) {
    var self = this; if (this.tourState && m !== 'tour') this.stopTour(true);
    this.mode = m; var doll = m === 'dollhouse';
    this.roofG.visible = !doll; this.ceilGroups.forEach(function (g) { g.visible = !doll; }); (this.discs || []).forEach(function (d) { d.visible = !doll; });
    this.walls.forEach(function (w) { w.full.visible = true; w.low.visible = false; });
    if (!doll && !this.placedStart) { this.placedStart = true; this.goTo(this.startPoint(), 0); }
    if (this.ui_) { this.ui_.modeBtns.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); }); this.ui_.hint.textContent = doll ? 'Drag to turn the house. Scroll to zoom.' : (matchMedia('(pointer:coarse)').matches ? 'Left thumb moves, right thumb looks.' : 'Click the view, then W A S D to walk and the mouse to look. Esc to release.'); this.ui_.levels.hidden = this.data.floors.length < 2; }
    if (doll) { var o = this.orbit; o.tx = this.bbox.cx; o.tz = this.bbox.cz; o.ty = this.FH * this.data.floors.length * .3; o.dist = Math.max(40, this.bbox.r * 2.6 + 15); }
    if (!quiet) this.render();
  };
  P.startPoint = function () {                                                  // outside the front door
    var lib = window.UBCBuilder.lib, best = null; var f0 = this.data.floors[0];
    (f0.ops || []).forEach(function (op) { if (op.k !== 'door') return; var room = f0.rooms.filter(function (q) { return q.id === op.rid; })[0]; if (!room) return; var g = lib.geo(room, op), px = g.cx - g.ix * .01, py = g.cy - g.iy * .01, ext = !f0.rooms.some(function (o) { return o !== room && px > o.x && px < o.x + o.w && py > o.y && py < o.y + o.d; }); if (ext && (!best || /entry|living|hall|foyer/i.test(room.n))) best = { x: g.cx, z: g.cy, ix: g.ix, iy: g.iy, room: room }; });
    if (best) return { x: best.x - best.ix * 5, z: best.z - best.iy * 5, yaw: Math.atan2(best.ix, best.iy) + Math.PI, door: best };
    var r0 = f0.rooms[0]; return { x: r0.x + r0.w / 2, z: r0.y + r0.d / 2, yaw: 0 };
  };
  P.goTo = function (p, level) { this.level = level || 0; this.pos.x = p.x; this.pos.z = p.z; this.pos.y = this.level * this.FH + 5.5; this.yaw = p.yaw || 0; this.pitch = 0; if (this.ui_) this.ui_.lvlBtns.forEach(function (b, i) { b.classList.toggle('on', i === level); }); };
  P.setLevel = function (n) { var rs = this.data.floors[n].rooms.slice().sort(function (a, b) { return b.w * b.d - a.w * a.d; }); if (!rs.length) return; if (this.mode === 'dollhouse') this.setMode('walk'); this.goTo({ x: rs[0].x + rs[0].w / 2, z: rs[0].y + rs[0].d / 2, yaw: 0 }, n); };

  /* ---------- walking ---------- */
  P.collide = function (nx, nz) {
    var rad = 1.05, lvl = this.level, bad = false, y = this.pos.y;
    function hitBox(b) { return nx > b.x0 - rad && nx < b.x1 + rad && nz > b.z0 - rad && nz < b.z1 + rad; }
    for (var i = 0; i < this.colliders.length; i++) { var b = this.colliders[i]; if (b.f === lvl && hitBox(b)) return true; }
    for (i = 0; i < (this.furnCol || []).length; i++) { var q = this.furnCol[i]; if (q.f === lvl && nx > q.x0 - .5 && nx < q.x1 + .5 && nz > q.z0 - .5 && nz < q.z1 + .5) return true; }
    return false;
  };
  P.stairs = function () {                                                       // height on a staircase, and the level change at its ends
    var self = this, x = this.pos.x, z = this.pos.z, L = this.level, FH = this.FH;
    function inside(s) { return x > s.x && x < s.x + s.w && z > s.y && z < s.y + s.d; }
    function prog(s) { var u = s.dir === 'n' ? (s.y + s.d - z) / s.d : s.dir === 's' ? (z - s.y) / s.d : s.dir === 'e' ? (x - s.x) / s.w : (s.x + s.w - x) / s.w; return Math.max(0, Math.min(1, u)); }
    var up = this.data.floors[L].stairs || [], dn = L > 0 ? (this.data.floors[L - 1].stairs || []) : [], i;
    for (i = 0; i < up.length; i++) if (inside(up[i])) { var t = prog(up[i]); this.pos.y = L * FH + 5.5 + t * FH; if (t > .97) { this.level = L + 1; this.pos.y = this.level * FH + 5.5; this.syncLevelBtns(); } return true; }
    for (i = 0; i < dn.length; i++) if (inside(dn[i])) { var t2 = prog(dn[i]); this.pos.y = (L - 1) * FH + 5.5 + t2 * FH; if (t2 < .03) { this.level = L - 1; this.pos.y = this.level * FH + 5.5; this.syncLevelBtns(); } return true; }
    return false;
  };
  P.syncLevelBtns = function () { var L = this.level; if (this.ui_) this.ui_.lvlBtns.forEach(function (b, i) { b.classList.toggle('on', i === L); }); };
  P.step = function (dt) {
    if (this.mode !== 'walk') return; var k = this.keys, sp = 6.5 * dt * (k.Shift ? 1.8 : 1), f = (k.w || k.ArrowUp ? 1 : 0) - (k.s || k.ArrowDown ? 1 : 0), s = (k.d ? 1 : 0) - (k.a ? 1 : 0), j = this.joy;
    if (j) { f += -j.y; s += j.x; }
    if (k.ArrowLeft) this.yaw += 1.8 * dt; if (k.ArrowRight) this.yaw -= 1.8 * dt;
    var dx = (-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * sp, dz = (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * sp;
    if (dx || dz) { if (!this.collide(this.pos.x + dx, this.pos.z)) this.pos.x += dx; if (!this.collide(this.pos.x, this.pos.z + dz)) this.pos.z += dz; }
    if (!this.stairs()) this.pos.y = this.level * this.FH + 5.5;
  };

  /* ---------- guided tour ---------- */
  P.graph = function () {                                                        // which rooms connect through doors
    var lib = window.UBCBuilder.lib, adj = {}, self = this;
    this.data.floors.forEach(function (fl, f) {
      fl.rooms.forEach(function (r) { adj[f + ':' + r.id] = []; });
      (fl.ops || []).forEach(function (op) {
        if (op.k !== 'door') return; var room = fl.rooms.filter(function (q) { return q.id === op.rid; })[0]; if (!room) return; var g = lib.geo(room, op), px = g.cx - g.ix * .3, py = g.cy - g.iy * .3, ox = g.cx - g.ix * -.3, oy = g.cy + g.iy * .3;
        var other = fl.rooms.filter(function (o) { return o !== room && g.cx + g.ix * -.4 > o.x && g.cx + g.ix * -.4 < o.x + o.w && g.cy + g.iy * -.4 > o.y && g.cy + g.iy * -.4 < o.y + o.d; })[0];
        if (other) { adj[f + ':' + room.id].push({ to: other, at: [g.cx, g.cy] }); adj[f + ':' + other.id].push({ to: room, at: [g.cx, g.cy] }); }
      });
    });
    return adj;
  };
  P.sellingPoint = function (r, f) {
    var fl = this.data.floors[f], nw = (fl.ops || []).filter(function (o) { return o.rid === r.id && o.k === 'window'; }).length, a = Math.round(r.w * r.d), nmx = r.n.toLowerCase();
    if (/kitchen/.test(nmx)) return 'Stone counters, ' + a + ' sq ft to cook and gather' + (nw ? ', with ' + nw + (nw === 1 ? ' window' : ' windows') + ' for daylight' : '');
    if (/bed|master/.test(nmx)) return 'A calm ' + a + ' sq ft bedroom' + (nw ? ' with ' + nw + (nw === 1 ? ' window' : ' windows') : '') + ' and space for a wardrobe';
    if (/wash|bath/.test(nmx)) return 'A tiled washroom with a vanity, toilet and ' + (r.w * r.d > 45 ? 'a tub' : 'room to move');
    if (/living|great|family/.test(nmx)) return 'The heart of the home: ' + a + ' sq ft' + (nw ? ' with ' + nw + (nw === 1 ? ' window' : ' windows') + ' bringing in daylight' : '');
    if (/dining/.test(nmx)) return 'A table for ' + (r.w * r.d > 110 ? 'six' : 'four') + ', set apart from the kitchen';
    return a + ' sq ft' + (nw ? ' with ' + nw + (nw === 1 ? ' window' : ' windows') : '') + ' of usable space';
  };
  P.buildPath = function () {
    var adj = this.graph(), sp = this.startPoint(), self = this, FH = this.FH, pts = [], seen = {}, FHe = 5.5;
    function addP(x, z, lvl, extra) { var p = { x: x, z: z, y: lvl * FH + FHe }; if (extra) for (var k in extra) p[k] = extra[k]; pts.push(p); }
    var f0 = this.data.floors[0], first = sp.door ? sp.door.room : f0.rooms.slice().sort(function (a, b) { return b.w * b.d - a.w * a.d; })[0];
    if (!first) return pts;
    addP(sp.x, sp.z, 0, { look: sp.yaw }); if (sp.door) addP(sp.door.x, sp.door.z, 0);
    function visit(r, f, at) {
      var key = f + ':' + r.id; if (seen[key]) return; seen[key] = 1; if (at) addP(at[0], at[1], f); addP(r.x + r.w / 2, r.y + r.d / 2, f, { stop: { r: r, f: f } });
      (adj[key] || []).forEach(function (e) { if (!seen[f + ':' + e.to.id]) { visit(e.to, f, e.at); addP(e.at[0], e.at[1], f); addP(r.x + r.w / 2, r.y + r.d / 2, f); } });
    }
    visit(first, 0, null);
    for (var f = 0; f < this.data.floors.length - 1; f++) {                       // up the stairs, then the rooms above
      var s = (this.data.floors[f].stairs || [])[0]; if (!s) break; var vert = s.dir === 'n' || s.dir === 's', cx = s.x + s.w / 2, cz = s.y + s.d / 2, bot, top;
      if (s.dir === 'n') { bot = [cx, s.y + s.d - .4]; top = [cx, s.y + .4]; } else if (s.dir === 's') { bot = [cx, s.y + .4]; top = [cx, s.y + s.d - .4]; } else if (s.dir === 'e') { bot = [s.x + .4, cz]; top = [s.x + s.w - .4, cz]; } else { bot = [s.x + s.w - .4, cz]; top = [s.x + .4, cz]; }
      addP(bot[0], bot[1], f); pts.push({ x: top[0], z: top[1], y: (f + 1) * FH + FHe, stairs: true });
      var landing = this.data.floors[f + 1].rooms.filter(function (r) { return top[0] > r.x - .1 && top[0] < r.x + r.w + .1 && top[1] > r.y - .1 && top[1] < r.y + r.d + .1; })[0] || this.data.floors[f + 1].rooms[0];
      if (landing) visit(landing, f + 1, null);
    }
    return pts;
  };
  P.startTour = function () {
    if (this.tourState) return; var pts = this.buildPath(); if (pts.length < 2) return; this.setMode('tour', true); this.roofG.visible = true; this.ceilGroups.forEach(function (g) { g.visible = true; }); (this.discs || []).forEach(function (d) { d.visible = true; });
    this.tourState = { pts: pts, i: 0, t: 0, wait: 0, label: null }; this.pos.x = pts[0].x; this.pos.z = pts[0].z; this.pos.y = pts[0].y; this.yaw = pts[0].look || 0; this.level = 0; this.pitch = 0;
    if (this.ui_) { this.ui_.tour.textContent = 'Stop tour'; this.ui_.modeBtns.forEach(function (b) { b.classList.remove('on'); }); }
    this.startMusic();
  };
  P.stopTour = function (silent) { if (!this.tourState) return; this.tourState = null; if (this.ui_) { this.ui_.tour.textContent = 'Start tour'; this.ui_.card.hidden = true; } this.stopMusic(); if (!silent) { this.mode = 'walk'; this.setMode('dollhouse'); } };
  P.tourStep = function (dt) {
    var ts = this.tourState; if (!ts) return; var pts = ts.pts;
    if (ts.wait > 0) { ts.wait -= dt; this.yaw += Math.sin(performance.now() / 1500) * .004; if (ts.wait <= 0 && ts.i >= pts.length - 1) { this.finishTour(); } return; }
    var a = pts[ts.i], b = pts[ts.i + 1]; if (!b) { this.finishTour(); return; }
    var dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, len = Math.hypot(dx, dz) || .001, speed = b.stairs ? 3.2 : 5, step = speed * dt; ts.t += step / len;
    var e = Math.min(1, ts.t); this.pos.x = a.x + dx * e; this.pos.z = a.z + dz * e; this.pos.y = a.y + dy * e; var lv = Math.max(0, Math.min(this.data.floors.length - 1, Math.round((this.pos.y - 5.5) / this.FH))); if (lv !== this.level) { this.level = lv; this.syncLevelBtns(); }
    var want = Math.atan2(-dx, -dz), d = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.yaw += d * Math.min(1, dt * 2.2);
    if (e >= 1) { ts.i++; ts.t = 0; if (b.stop) { ts.wait = 3.6; this.showCard(b.stop.r, b.stop.f); } else if (ts.i >= pts.length - 1) { this.finishTour(); } }
  };
  P.showCard = function (r, f) { var c = this.ui_.card; c.hidden = false; c.innerHTML = '<b>' + r.n + '</b><span>' + Math.round(r.w * r.d) + ' sq ft · ' + (Math.round(r.w * 10) / 10) + ' × ' + (Math.round(r.d * 10) / 10) + ' ft</span><em>' + this.sellingPoint(r, f) + '</em>'; };
  P.finishTour = function () { this.stopTour(true); this.ui_.card.hidden = true; this.setMode('dollhouse'); this.orbit.yaw = this.yaw; this.ui_.tour.textContent = 'Start tour'; if (this.opts.onTourEnd) this.opts.onTourEnd(); };

  /* soft ambient music made with code */
  P.startMusic = function () {
    if (this.music) return; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    var ctx = new AC(), master = ctx.createGain(); master.gain.value = this.muted ? 0 : .05; master.connect(ctx.destination); var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(master);
    var notes = [261.63, 329.63, 392, 493.88, 523.25, 392, 329.63, 440], i = 0, timer;
    function pad(f0) { [0, 7, 12].forEach(function (c, k) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = k ? 'sine' : 'triangle'; o.frequency.value = f0 * Math.pow(2, c / 12); o.detune.value = (k - 1) * 6; g.gain.value = 0; g.gain.linearRampToValueAtTime(.3, ctx.currentTime + 2); g.gain.linearRampToValueAtTime(0, ctx.currentTime + 6.5); o.connect(g); g.connect(lp); o.start(); o.stop(ctx.currentTime + 7); }); }
    function note() { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = notes[i % notes.length] * 2; g.gain.value = 0; g.gain.linearRampToValueAtTime(.25, ctx.currentTime + .05); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + 1.6); o.connect(g); g.connect(lp); o.start(); o.stop(ctx.currentTime + 1.7); i++; }
    pad(130.81); var pt = setInterval(function () { pad([130.81, 98, 110, 87.31][Math.floor(i / 4) % 4]); }, 6000); timer = setInterval(note, 1500);
    this.music = { ctx: ctx, master: master, stop: function () { clearInterval(pt); clearInterval(timer); master.gain.value = 0; setTimeout(function () { ctx.close(); }, 200); } };
  };
  P.stopMusic = function () { if (this.music) { this.music.stop(); this.music = null; } };
  P.setMuted = function (m) { this.muted = m; if (this.music) this.music.master.gain.value = m ? 0 : .05; if (this.ui_) this.ui_.mute.textContent = m ? 'Sound off' : 'Sound on'; };

  /* ---------- checking the model against the plan ---------- */
  P.selfCheck = function () {
    var issues = [], self = this, lib = window.UBCBuilder.lib;
    this.data.floors.forEach(function (fl, f) {
      var nOps = (fl.ops || []).length, doors = 0, wins = 0;
      fl.rooms.forEach(function (r) { var fm = self.floorMeshes.filter(function (m) { return m.parent === fl.group && Math.abs(m.position.x - (r.x + r.w / 2)) < r.w / 2 + .01 && Math.abs(m.position.z - (r.y + r.d / 2)) < r.d / 2 + .01; }); if (!fm.length && r.kind !== 'void' && r.kind !== 'courtyard') issues.push('Floor ' + (f + 1) + ': ' + r.n + ' has no floor in the model.'); });
      (self.items || []).forEach(function (it) {
        if (it.f !== f || it.proc || it.rug || it.wall) return; var q = Math.abs(Math.sin(it.rot)) > .5, fw = q ? it.d : it.w, fd = q ? it.w : it.d, r = it.room;
        if (it.x - fw / 2 < r.x - .01 || it.x + fw / 2 > r.x + r.w + .01 || it.z - fd / 2 < r.y - .01 || it.z + fd / 2 > r.y + r.d + .01) issues.push('Floor ' + (f + 1) + ': ' + it.key + ' sticks out of ' + r.n + '.');
      });
    });
    var walls = this.walls.length; if (!walls) issues.push('No walls were built.');
    return { issues: issues, rooms: this.data.floors.reduce(function (a, f) { return a + f.rooms.length; }, 0), items: (this.items || []).length, walls: walls };
  };

  /* ---------- interface ---------- */
  P.ui = function () {
    var self = this, h = this.host, u = this.ui_ = {}, client = this.opts.client;
    var bar = document.createElement('div'); bar.className = 'tr-bar';
    bar.innerHTML = '<div class="tr-g"><button type="button" data-m="dollhouse" class="on">Dollhouse</button><button type="button" data-m="walk">Walk</button><button type="button" class="tr-go" id="trTour">Start tour</button></div>' +
      '<div class="tr-g tr-lv" hidden></div>' +
      '<div class="tr-g tr-st">' + Object.keys(STYLES).map(function (k) { return '<button type="button" data-s="' + k + '">' + STYLES[k].name + '</button>'; }).join('') + '</div>' +
      '<label class="tr-time"><span>Time</span><input type="range" min="6" max="22" step="0.25" value="15"><b></b></label>' +
      '<div class="tr-g"><button type="button" id="trMute">Sound on</button></div>';
    h.appendChild(bar);
    u.modeBtns = [].slice.call(bar.querySelectorAll('[data-m]')); u.styleBtns = [].slice.call(bar.querySelectorAll('[data-s]')); u.tour = bar.querySelector('#trTour'); u.levels = bar.querySelector('.tr-lv'); u.time = bar.querySelector('input'); u.timeLbl = bar.querySelector('.tr-time b'); u.mute = bar.querySelector('#trMute');
    u.lvlBtns = []; for (var i = 0; i < this.data.floors.length; i++) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Floor ' + (i + 1); b.setAttribute('data-l', i); u.levels.appendChild(b); u.lvlBtns.push(b); }
    var vw = this.canvasHost; u.hint = document.createElement('p'); u.hint.className = 'tr-hint'; vw.appendChild(u.hint);
    u.card = document.createElement('div'); u.card.className = 'tr-card'; u.card.hidden = true; vw.appendChild(u.card);
    u.credit = document.createElement('p'); u.credit.className = 'tr-credit'; u.credit.textContent = CREDITS; vw.appendChild(u.credit);
    var ck = document.createElement('p'); ck.className = 'tr-check'; u.check = ck; vw.appendChild(ck);
    bar.addEventListener('click', function (e) {
      var m = e.target.closest('[data-m]'), s = e.target.closest('[data-s]'), l = e.target.closest('[data-l]');
      if (m) { self.stopTour(true); self.setMode(m.getAttribute('data-m')); } else if (s) self.setStyle(s.getAttribute('data-s')); else if (l) self.setLevel(+l.getAttribute('data-l'));
      else if (e.target === u.tour) { if (self.tourState) self.stopTour(); else self.startTour(); } else if (e.target === u.mute) self.setMuted(!self.muted);
    });
    u.time.addEventListener('input', function () { self.setHour(+u.time.value); });
    this.fullscreenBtn = null;
  };

  P.bind = function () {
    var self = this, el = this.r.domElement, drag = null;
    function kd(e) { if (self.disposed) return; if (/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; self.keys[k] = true; if (e.shiftKey) self.keys.Shift = true; if (e.key === 'e' || e.key === 'E') { /* stairs are walked */ } }
    function ku(e) { var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; self.keys[k] = false; if (!e.shiftKey) self.keys.Shift = false; }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); this.cleanup = [function () { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); }];
    el.addEventListener('click', function () { if (self.mode === 'walk' && el.requestPointerLock && !matchMedia('(pointer:coarse)').matches) try { el.requestPointerLock(); } catch (x) {} });
    function mm(e) { if (self.mode === 'walk' && document.pointerLockElement === el) { self.yaw -= e.movementX * .0024; self.pitch = Math.max(-1.2, Math.min(1.2, self.pitch - e.movementY * .0024)); } }
    document.addEventListener('mousemove', mm); this.cleanup.push(function () { document.removeEventListener('mousemove', mm); });
    el.addEventListener('pointerdown', function (e) {
      var rect = el.getBoundingClientRect(), coarse = e.pointerType === 'touch';
      if (self.mode === 'dollhouse') { drag = { x: e.clientX, y: e.clientY, yaw: self.orbit.yaw, pitch: self.orbit.pitch }; try { el.setPointerCapture(e.pointerId); } catch (x) {} }
      else if (self.mode === 'walk' && coarse) { var left = e.clientX - rect.left < rect.width / 2; drag = { touch: true, left: left, x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (x) {} }
      else if (self.mode === 'walk') { drag = { look: true, x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch }; try { el.setPointerCapture(e.pointerId); } catch (x) {} }
    });
    el.addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (self.mode === 'dollhouse') { self.orbit.yaw = drag.yaw - dx * .008; self.orbit.pitch = Math.max(.25, Math.min(1.5, drag.pitch + dy * .006)); }
      else if (drag.touch && drag.left) { var m = Math.hypot(dx, dy), k = Math.min(1, m / 60); self.joy = m > 6 ? { x: dx / m * k, y: dy / m * k } : null; }
      else if (!document.pointerLockElement) { self.yaw = drag.yaw - dx * .005; self.pitch = Math.max(-1.2, Math.min(1.2, drag.pitch - dy * .005)); }
    });
    function up() { drag = null; self.joy = null; } el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { if (self.mode === 'dollhouse') { e.preventDefault(); self.orbit.dist = Math.max(15, Math.min(400, self.orbit.dist * (1 + e.deltaY * .001))); } }, { passive: false });
    this.ro = new ResizeObserver(function () { self.resize(); }); this.ro.observe(this.canvasHost);
  };
  P.resize = function () { this.dirty = true; var w = this.canvasHost.clientWidth, h = this.canvasHost.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); };
  P.render = function () {
    var cam = this.cam;
    if (this.mode === 'dollhouse') {
      var o = this.orbit; cam.position.set(o.tx + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, o.ty + Math.sin(o.pitch) * o.dist, o.tz + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist); cam.lookAt(o.tx, o.ty, o.tz); cam.fov = 45;
      var dir = [Math.sin(o.yaw), Math.cos(o.yaw)]; this.walls.forEach(function (w) { var facing = (w.nx * dir[0] + w.ny * dir[1]) > .15 && Math.cos(o.pitch) > .3; w.full.visible = !facing; w.low.visible = facing; });
    } else { cam.position.set(this.pos.x, this.pos.y, this.pos.z); cam.rotation.order = 'YXZ'; cam.rotation.set(this.pitch, this.yaw, 0); cam.fov = 72; var self = this; if (this.mode !== 'dollhouse') this.walls.forEach(function (w) { w.full.visible = true; w.low.visible = false; }); }
    cam.updateProjectionMatrix(); this.r.render(this.scene, cam);
  };
  P.loop = function () {
    var self = this, last = performance.now();
    (function frame(t) {
      if (self.disposed) return; var dt = Math.min(.05, (t - last) / 1000); last = t; self.step(dt); self.tourStep(dt);
      var o = self.orbit, sig = [self.mode, self.pos.x, self.pos.y, self.pos.z, self.yaw, self.pitch, o.yaw, o.pitch, o.dist, self.hour, self.style, self.gen, self.r.domElement.width].join('|');   // draw only when something changed
      if (sig !== self.sig || self.dirty) { self.sig = sig; self.dirty = false; self.render(); }
      self.raf = requestAnimationFrame(frame);
    })(last);
  };
  P.dispose = function () { this.disposed = true; this.stopMusic(); cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); (this.cleanup || []).forEach(function (f) { f(); }); try { this.r.dispose(); } catch (e) {} if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); this.host.innerHTML = ''; };

  /* ---------- public ---------- */
  function ensure(cb) {
    function s(src, done) { var e = document.createElement('script'); e.src = src; e.onload = done; e.onerror = function () { cb(new Error('could not load ' + src)); }; document.head.appendChild(e); }
    function go() { T = window.THREE; if (!T.GLTFLoader) { s('assets/vendor/GLTFLoader.js', function () { loader = new T.GLTFLoader(); cb(null); }); } else { loader = loader || new T.GLTFLoader(); cb(null); } }
    function withCustom() { if (CUSTOM !== null) return go(); fetch('assets/tour/custom/manifest.json').then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { CUSTOM = j || {}; go(); }, function () { CUSTOM = {}; go(); }); }
    if (window.THREE) withCustom(); else s('assets/vendor/three.min.js', withCustom);
  }
  /* ---------- the client view: #tour=... opens a welcome screen, then the walkthrough ---------- */
  var client = null;
  function closeClient() { if (client) { if (client.t) client.t.dispose(); if (client.el.parentNode) client.el.parentNode.removeChild(client.el); client = null; document.body.style.overflow = ''; } }
  function openClient() {
    var h = location.hash; if (h.indexOf('#tour=') !== 0) { closeClient(); return; } if (client) return;
    window.UBCTour.decode(h.slice(6)).then(function (d) {
      if (!d || !d.floors) return; var el = document.createElement('div'); el.className = 'trc'; el.id = 'tourClient'; document.body.appendChild(el); document.body.style.overflow = 'hidden'; client = { el: el };
      var m = d.meta || {}, esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var total = 0; d.floors.forEach(function (f) { f.rooms.forEach(function (r) { total += r.w * r.d; }); });
      el.innerHTML = '<div class="trc-host" id="trcHost"></div><div class="trc-welcome" id="trcWelcome"><div class="trc-card"><h1>' + esc(m.name || 'Your new home') + '</h1>' + (m.address ? '<p class="trc-a">' + esc(m.address) + '</p>' : '') + '<p class="trc-f">' + d.floors.length + (d.floors.length > 1 ? ' floors' : ' floor') + ' · ' + Math.round(total).toLocaleString() + ' sq ft' + (m.price ? ' · ' + esc(m.price) : '') + '</p><button type="button" class="trc-go" id="trcStart">Start the tour</button><button type="button" class="trc-alt" id="trcWalk">Walk around yourself</button></div></div>' +
        '<div class="trc-top"><span>' + esc(m.name || '') + '</span><span class="trc-ct">' + (m.phone ? '<a href="tel:' + esc(String(m.phone).replace(/[^\d+]/g, '')) + '">' + esc((m.contactName ? m.contactName + ' · ' : '') + m.phone) + '</a>' : '') + '<a class="trc-req" href="#contact" id="trcReq">Request this home</a><button type="button" class="trc-x" id="trcX" aria-label="Close">×</button></span></div>';
      var host = el.querySelector('#trcHost');
      window.UBCTour.mount(host, d, { client: true }, function (err, tr) {
        if (err) { el.querySelector('.trc-card').insertAdjacentHTML('beforeend', '<p class="trc-a">The 3D view could not start in this browser.</p>'); return; }
        client.t = tr;
        el.querySelector('#trcStart').onclick = function () { el.querySelector('#trcWelcome').hidden = true; tr.startTour(); };
        el.querySelector('#trcWalk').onclick = function () { el.querySelector('#trcWelcome').hidden = true; tr.setMode('walk'); };
        tr.opts.onTourEnd = function () { /* back to the dollhouse of the whole home */ };
      });
      el.querySelector('#trcX').onclick = function () { history.replaceState(null, '', location.pathname + location.search); closeClient(); location.hash = '#top'; };
      el.querySelector('#trcReq').onclick = function () { closeClient(); };
    });
  }
  window.addEventListener('hashchange', openClient); if (document.readyState !== 'loading') setTimeout(openClient, 0); else document.addEventListener('DOMContentLoaded', openClient);

  window.UBCTour = {
    mount: function (host, data, opts, cb) { ensure(function (err) { if (err) { if (cb) cb(err); return; } var t = new Tour(host, data, opts); window.UBCTour.current = t; try { t.init(); } catch (e) { if (cb) cb(e); return; } if (cb) cb(null, t); }); },
    styles: STYLES, credits: CREDITS,
    encode: function (obj) { var json = JSON.stringify(obj); function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } var raw = new TextEncoder().encode(json); if (window.CompressionStream) { var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(raw); w.close(); return new Response(cs.readable).arrayBuffer().then(function (b) { return 'z' + b64(new Uint8Array(b)); }); } return Promise.resolve('p' + b64(raw)); },
    decode: function (str) { function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; } var kind = str.charAt(0), bytes = unb64(str.slice(1)); if (kind === 'z' && window.DecompressionStream) { var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(bytes); w.close(); return new Response(ds.readable).arrayBuffer().then(function (b) { return JSON.parse(new TextDecoder().decode(b)); }); } return Promise.resolve(JSON.parse(new TextDecoder().decode(bytes))); }
  };
})();
