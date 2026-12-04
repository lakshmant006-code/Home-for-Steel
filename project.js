/* The project around the home page builder: Site → Plan → Roof and elevation → Review and submit.
   Three ways to start a plan (pick one, draw it, upload one), floors in the side bar, a lot check, roof and wall choices on the 3D model,
   and a summary that goes to our team through the Contact page. Everything runs in the browser: nothing is stored or sent until the visitor submits. */
(function () {
  'use strict';
  var root = document.getElementById('roomBuilder'), B = window.UBCBuilder, P = window.UBCProject;
  if (!root || !B || !P) return;
  var G = window.gsap, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s) { return root.querySelector(s); }
  function $$(s) { return [].slice.call(root.querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(n) { return Math.round(n).toLocaleString(); }
  function pf(v) { v = parseFloat(v); return v > 0 ? v : 0; }

  /* ---------- starting layouts (in feet) ---------- */
  var STARTERS = [
    { name: 'ADU, 1 bedroom', show: 'Cottage, 1 bedroom', modes: ['home', 'showroom'], floors: [{ rooms: [
      { n: 'Living area', x: 0, y: 0, w: 16, d: 14 }, { n: 'Kitchen', x: 16, y: 0, w: 8, d: 14 }, { n: 'Bedroom 1', x: 0, y: 14, w: 12, d: 12 }, { n: 'Washroom', x: 12, y: 14, w: 8, d: 6 }, { n: 'Closet', x: 20, y: 14, w: 5, d: 6 }],
      openings: [{ k: 'door', x: 8, y: 14 }, { k: 'window', x: 8, y: 0 }, { k: 'window', x: 20, y: 0 }, { k: 'window', x: 0, y: 20 }, { k: 'door', x: 24, y: 7 }] }] },
    { name: 'ADU, 2 bedrooms', show: 'Ranch, 2 bedrooms', modes: ['home', 'showroom'], floors: [{ rooms: [
      { n: 'Living area', x: 0, y: 0, w: 16, d: 14 }, { n: 'Kitchen', x: 16, y: 0, w: 12, d: 11 }, { n: 'Dining', x: 28, y: 0, w: 11, d: 11 }, { n: 'Bedroom 1', x: 0, y: 14, w: 13, d: 14 },
      { n: 'Washroom', x: 13, y: 14, w: 8, d: 6 }, { n: 'Closet', x: 13, y: 20, w: 5, d: 6 }, { n: 'Bedroom 2', x: 21, y: 14, w: 11, d: 11 }],
      openings: [{ k: 'door', x: 8, y: 0 }, { k: 'window', x: 22, y: 0 }, { k: 'window', x: 33, y: 0 }, { k: 'window', x: 0, y: 21 }, { k: 'window', x: 26, y: 25 }] }] },
    { name: 'Two storeys, 3 bedrooms', modes: ['showroom'], floors: [
      { rooms: [{ n: 'Living area', x: 0, y: 0, w: 16, d: 17 }, { n: 'Kitchen', x: 16, y: 0, w: 12, d: 11 }, { n: 'Dining', x: 28, y: 0, w: 11, d: 11 }, { n: 'Washroom', x: 16, y: 11, w: 8, d: 6 }, { n: 'Pantry', x: 24, y: 11, w: 5, d: 6 }],
        stairs: [{ x: 11.5, y: 3, w: 3.5, d: 12, dir: 'n' }],
        openings: [{ k: 'door', x: 8, y: 17 }, { k: 'window', x: 22, y: 0 }, { k: 'window', x: 33, y: 0 }, { k: 'window', x: 0, y: 8 }, { k: 'window', x: 6, y: 0 }, { k: 'window', x: 0, y: 14 }] },
      { rooms: [{ n: 'Bedroom 1', x: 0, y: 0, w: 16, d: 17 }, { n: 'Bedroom 2', x: 16, y: 0, w: 11, d: 11 }, { n: 'Bedroom 3', x: 27, y: 0, w: 12, d: 11 }, { n: 'Washroom', x: 16, y: 11, w: 8, d: 6 }, { n: 'Closet', x: 24, y: 11, w: 5, d: 6 }],
        openings: [{ k: 'window', x: 5, y: 0 }, { k: 'window', x: 11, y: 0 }, { k: 'window', x: 21, y: 0 }, { k: 'window', x: 32, y: 0 }, { k: 'window', x: 0, y: 8 }, { k: 'window', x: 0, y: 14 }, { k: 'window', x: 27, y: 6 }, { k: 'window', x: 39, y: 6 }] }] },
    { name: 'Tiny home, 208 sq ft', modes: ['home'], first: 1, floors: [{ rooms: [{ n: 'Living and kitchen', x: 0, y: 0, w: 12, d: 8 }, { n: 'Bedroom', x: 12, y: 0, w: 9, d: 8 }, { n: 'Washroom', x: 21, y: 0, w: 5, d: 8 }],
      openings: [{ k: 'door', x: 0, y: 4 }, { k: 'window', x: 6, y: 0 }, { k: 'window', x: 6, y: 8 }, { k: 'window', x: 16, y: 0 }, { k: 'window', x: 16, y: 8 }, { k: 'door', x: 12, y: 4 }, { k: 'door', x: 21, y: 4 }] }] }
  ];
  var MODES = {
    home: { key: 'ubc.project.home', limit: 1000, floors: 2, label: 'Tiny homes and ADUs', strip: '<b>Tiny homes and ADUs</b>, up to 1,000 sq ft. For bigger homes, <a href="#shop">shop ready plans</a> or <a href="#showroom">build in the Showroom</a>.', head: 'Design your tiny home or ADU' },
    showroom: { key: 'ubc.project.showroom', limit: 0, floors: 4, label: '', strip: '<b>Showroom</b>: build a home of any size, up to 4 floors. Tiny homes and ADUs can also be designed on <a href="#top">the home page</a>.', head: 'How do you want to start?' }
  };
  var mode = location.hash === '#showroom' ? 'showroom' : 'home';
  B.setLimit(MODES[mode].limit, MODES[mode].floors, MODES[mode].label);

  /* ---------- turning measured pixels from a drawing into feet, rooms and openings in the builder ---------- */
  function importPx(o) {                                                     // o: { name, origin, rooms:[{n,b}], dets:[{cls,box}], fx, fy }
    var rs = (o.rooms || []).filter(function (r) { return r.b; });
    if (!rs.length || !(o.fx > 0) || !(o.fy > 0)) return { error: 'There is nothing to bring across yet.' };
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    rs.forEach(function (r) { x0 = Math.min(x0, r.b[0]); y0 = Math.min(y0, r.b[1]); x1 = Math.max(x1, r.b[2]); y1 = Math.max(y1, r.b[3]); });
    var wft = (x1 - x0) / o.fx, dft = (y1 - y0) / o.fy, C = B.canvas;
    if (wft > C.w - 1 || dft > C.d - 1) return { error: 'This plan comes out ' + Math.round(wft) + ' × ' + Math.round(dft) + ' ft, which is bigger than the builder canvas (' + C.w + ' × ' + C.d + ' ft).' };
    var ox = Math.round((C.w - wft) / 2 * 2) / 2, oy = Math.round((C.d - dft) / 2 * 2) / 2;
    function X(px) { return (px - x0) / o.fx + ox; } function Y(py) { return (py - y0) / o.fy + oy; }
    function sn(v) { return Math.round(v * 2) / 2; }
    var rooms = rs.map(function (r) { var a = sn(X(r.b[0])), b = sn(Y(r.b[1])), c = sn(X(r.b[2])), d = sn(Y(r.b[3])); return { n: r.n, x: a, y: b, w: c - a, d: d - b }; });
    var openings = (o.dets || []).filter(function (d) { return /Door|Window/.test(d.cls) && (d.conf === undefined || d.conf >= .5); }).map(function (d) {
      var bw = d.box[2] - d.box[0], bh = d.box[3] - d.box[1], win = d.cls === 'Window';
      return { k: win ? 'window' : 'door', x: X((d.box[0] + d.box[2]) / 2), y: Y((d.box[1] + d.box[3]) / 2), w: win ? Math.max(bw / o.fx, bh / o.fy) : 0 };
    });
    var res = B.load({ name: o.name, origin: o.origin || 'upload', floors: [{ rooms: rooms, openings: openings }] });
    res.size = [Math.round(wft), Math.round(dft)];
    return res;
  }

  /* ---------- markup ---------- */
  var STEPS = [['site', 'Site'], ['plan', 'Plan'], ['roof', 'Roof and elevation'], ['tour', 'Walkthrough'], ['submit', 'Review and submit']];
  var nav = document.createElement('div'); nav.className = 'pj-flow'; nav.id = 'pjFlow'; nav.setAttribute('aria-label', 'Steps');
  nav.innerHTML = STEPS.map(function (s, i) { return '<button type="button" data-s="' + s[0] + '"><b>' + (i + 1) + '</b><span>' + s[1] + '</span></button>'; }).join('');
  root.insertBefore(nav, root.firstChild);
  var strip = document.createElement('p'); strip.className = 'pj-limit'; strip.id = 'pjLimit'; strip.innerHTML = MODES[mode].strip; root.insertBefore(strip, nav);

  var site = document.createElement('section'); site.className = 'pj-pane pj-site'; site.id = 'pjSite'; site.setAttribute('aria-label', 'Your site');
  site.innerHTML =
    '<h2>Where will you build?</h2><p class="pj-lead">Tell us about the lot. We check your plan against the space you can build on.</p>' +
    '<div class="pj-grid">' +
    '<label class="pj-w2">Address<input id="pjAddr" type="text" autocomplete="street-address" placeholder="Street, city, state"></label>' +
    '<label>Parcel or plot number<input id="pjParcel" type="text" placeholder="For example 123-456-789"></label>' +
    '<label>Area you want to build (sq ft)<input id="pjTarget" type="number" min="200" step="50" placeholder="1500"></label>' +
    '<label>Lot width (ft)<input id="pjLW" type="number" min="10" step="1" placeholder="60"></label>' +
    '<label>Lot depth (ft)<input id="pjLD" type="number" min="10" step="1" placeholder="100"></label>' +
    '<label>Setback from the lot lines (ft)<input id="pjSB" type="number" min="0" step="1" value="10"></label></div>' +
    '<div class="pj-fit" id="pjFit" role="status"></div>' +
    '<p class="pj-note">Zoning and permit lookups from county records are not connected yet. We keep your address and parcel number with your request, and our team checks them.</p>' +
    '<div class="pj-act"><button type="button" class="btn" data-go="plan">Continue to your plan</button></div>';
  root.insertBefore(site, root.querySelector('.bm-wrap'));

  var main = $('#bmMain'), stage = $('#bmStage');
  var ent = document.createElement('div'); ent.className = 'bm-entry'; ent.id = 'pjEntry';
  stage.appendChild(ent);

  var roof = document.createElement('section'); roof.className = 'pj-pane pj-roof'; roof.id = 'pjRoof'; roof.setAttribute('aria-label', 'Roof and elevation');
  var ROOFS = [['gable', 'Gable'], ['cross', 'Cross-gable'], ['hip', 'Hip'], ['combo', 'Combination'], ['shed', 'Shed'], ['flat', 'Flat']], MATS = [['shingle', 'Shingle'], ['metal', 'Metal'], ['tile', 'Tile']];
  var WALLS = [['lap', 'Lap siding'], ['batten', 'Board and batten'], ['brick', 'Brick'], ['stucco', 'Stucco'], ['metal', 'Metal panel']];
  var COLORS = [['#ece7dc', 'White']];
  function opts(key, list, cur) { return '<div class="pj-opts" data-k="' + key + '" role="group">' + list.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === cur ? 'on' : '') + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  roof.innerHTML =
    '<div class="pj-views" id="pjViews" role="group" aria-label="View">' + [['3d', '3D'], ['front', 'Front'], ['right', 'Right'], ['back', 'Back'], ['left', 'Left']].map(function (v, i) { return '<button type="button" data-v="' + v[0] + '" class="' + (i ? '' : 'on') + '">' + v[1] + '</button>'; }).join('') + '</div>' +
    '<div class="pj-row"><span class="pj-l">Roof shape</span>' + opts('roof', ROOFS, P.roof.type) + '</div>' +
    '<div class="pj-row"><span class="pj-l">Roof material</span>' + opts('mat', MATS, P.roof.mat) + '</div>' +
    '<div class="pj-row"><span class="pj-l">Wall style</span>' + opts('style', WALLS, P.facade.style) + '</div>' +
    '<p class="pj-note">The roof is built from the shapes of your floors: each block of rooms gets its own roof, and where they meet the ridges, hips and valleys are worked out exactly. Lower parts such as a garage get a roof that leans on the wall above. Pitch and overhang are assumptions you can change below. Our engineers detail the real roof framing.</p>' +
    '<div class="pj-act"><button type="button" class="skb" data-go="plan">Back to the plan</button><button type="button" class="btn" data-go="tour">Next: walkthrough</button></div>';
  main.appendChild(roof);

  var hint = document.createElement('p'); hint.className = 'pj-hint'; hint.id = 'pjHint'; main.appendChild(hint);
  var SET = [['wall', 'Ceiling height', 'ft', 1, 7, 14], ['slab', 'Floor slab', 'in', 12, 4, 16], ['thick', 'Wall thickness', 'in', 12, 3, 16], ['pitch', 'Roof pitch (rise in 12)', ':12', 1, 1, 14], ['overhang', 'Roof overhang', 'in', 12, 0, 48], ['sill', 'Window sill', 'in', 12, 12, 60], ['winH', 'Window height', 'in', 12, 12, 84], ['doorH', 'Door height', 'in', 12, 72, 96]];
  var settings = document.createElement('details'); settings.className = 'pj-det'; settings.id = 'pjSettings';
  settings.innerHTML = '<summary>Building settings <span id="pjSetN"></span></summary><p class="pj-note">Dimensions your plan does not give are assumed from common residential practice. Change any of them: the model follows. Values you set are marked as specified.</p><div class="pj-sgrid">' +
    SET.map(function (s) { return '<label>' + s[1] + '<span class="pj-tag" data-t="' + s[0] + '"></span><span class="pj-inp"><input type="number" data-c="' + s[0] + '" step="' + (s[3] === 1 ? '0.5' : '1') + '" min="' + s[4] + '" max="' + s[5] + '"><i>' + s[2] + '</i></span></label>'; }).join('') + '</div><button type="button" class="skb" id="pjSetReset">Use assumed values</button>';
  main.appendChild(settings);
  var check = document.createElement('details'); check.className = 'pj-det pj-check-box'; check.id = 'pjCheck';
  check.innerHTML = '<summary id="pjCheckS">Model check</summary><div id="pjCheckB"></div>';
  main.appendChild(check);
  var banner = document.createElement('button'); banner.type = 'button'; banner.className = 'pj-banner'; banner.id = 'pjBanner'; banner.hidden = true; stage.appendChild(banner);
  var next = document.createElement('button'); next.type = 'button'; next.className = 'btn'; next.id = 'pjNext'; next.textContent = 'Next: roof and elevation';
  $('.bm-act').appendChild(next);

  var tourP = document.createElement('section'); tourP.className = 'pj-pane pj-tour'; tourP.id = 'pjTour'; tourP.setAttribute('aria-label', 'Walkthrough');
  tourP.innerHTML = '<h2>Walk through your home</h2><p class="pj-lead">A furnished model of your plan. Walk it, see it from above, change the style and the time of day, or let it show you around.</p><div class="pj-tourhost" id="pjTourHost"></div>' +
    '<details class="pj-det" id="pjShare"><summary>Share with a client</summary><p class="pj-note">Creates a link that opens a welcome screen and this walkthrough. Fill in what you want the client to see.</p><div class="pj-grid">' +
    '<label>Project name<input id="shName" type="text" placeholder="The Elm Street Home"></label><label>Address<input id="shAddr" type="text" placeholder="12 Elm Street"></label><label>Price<input id="shPrice" type="text" placeholder="$245,000"></label>' +
    '<label>Your name<input id="shWho" type="text" placeholder="Your name"></label><label>Phone<input id="shTel" type="tel" placeholder="Your phone"></label></div>' +
    '<div class="pj-act"><button type="button" class="skb" id="shOpen">Open client view</button><button type="button" class="btn" id="shCopy">Copy client link</button></div><p class="pj-note" id="shMsg" role="status"></p></details>' +
    '<div class="pj-act"><button type="button" class="skb" data-go="roof">Back to roof and elevation</button><button type="button" class="btn" data-go="submit">Review and submit</button></div>';
  main.appendChild(tourP); root.appendChild(tourP);
  var sub = document.createElement('section'); sub.className = 'pj-pane pj-submit'; sub.id = 'pjSubmit'; sub.setAttribute('aria-label', 'Review and submit');
  root.appendChild(sub);

  /* ---------- site and the lot check ---------- */
  var inAddr = $('#pjAddr'), inParcel = $('#pjParcel'), inTarget = $('#pjTarget'), inLW = $('#pjLW'), inLD = $('#pjLD'), inSB = $('#pjSB'), fitEl = $('#pjFit');
  function siteVals() { return { addr: inAddr.value.trim(), parcel: inParcel.value.trim(), target: pf(inTarget.value), lw: pf(inLW.value), ld: pf(inLD.value), sb: Math.max(0, parseFloat(inSB.value) || 0) }; }
  function fit() {
    var s = siteVals(), sm = B.summary(), out = { s: s, sm: sm, env: null, ok: null, cover: null };
    if (s.lw && s.ld) {
      out.env = { w: Math.max(0, s.lw - 2 * s.sb), d: Math.max(0, s.ld - 2 * s.sb) };
      if (sm.foot) { out.ok = (sm.foot.w <= out.env.w + .01 && sm.foot.d <= out.env.d + .01) || (sm.foot.d <= out.env.w + .01 && sm.foot.w <= out.env.d + .01); out.cover = sm.ground / (s.lw * s.ld) * 100; }
    }
    return out;
  }
  function applySite() {
    var f = fit(), s = f.s;
    P.site = { address: s.addr, parcel: s.parcel, target: s.target, lotW: s.lw, lotD: s.ld, setback: s.sb };
    B.envelope(f.env ? f.env.w : 0, f.env ? f.env.d : 0);
    var h = '';
    if (f.env) h += '<b>Buildable area:</b> ' + Math.round(f.env.w) + ' × ' + Math.round(f.env.d) + ' ft (' + num(f.env.w * f.env.d) + ' sq ft) after a ' + s.sb + ' ft setback on a ' + s.lw + ' × ' + s.ld + ' ft lot.';
    if (f.env && f.sm.foot) h += ' <b>Your plan</b> is ' + Math.round(f.sm.foot.w) + ' × ' + Math.round(f.sm.foot.d) + ' ft, ' + (f.ok ? 'so it fits' : '<span class="pj-bad">so it does not fit</span>') + ', and covers ' + Math.round(f.cover) + '% of the lot.';
    else if (f.env) h += ' Draw or pick a plan next and we will check that it fits.';
    if (!f.env) h = 'Add the lot width and depth to see the area you can build on. The setback is a placeholder until we can read your local rules.';
    fitEl.innerHTML = h;
    var hp = '';
    if (s.target && f.sm.area) hp += '<span>' + num(f.sm.area) + ' of your ' + num(s.target) + ' sq ft target' + (f.sm.area > s.target * 1.05 ? ' (over)' : f.sm.area >= s.target * .95 ? ' (on target)' : '') + '</span>';
    if (f.env && f.sm.foot) hp += '<span class="' + (f.ok ? '' : 'pj-bad') + '">' + (f.ok ? 'Fits your lot: ' + Math.round(f.sm.foot.w) + ' × ' + Math.round(f.sm.foot.d) + ' ft in ' + Math.round(f.env.w) + ' × ' + Math.round(f.env.d) + ' ft' : 'Too big for your buildable area of ' + Math.round(f.env.w) + ' × ' + Math.round(f.env.d) + ' ft') + '</span>';
    if (mode === 'home' && f.sm) hp += '<span>' + num(f.sm.area) + ' of ' + num(MODES.home.limit) + ' sq ft</span>';
    if (P.origin === 'upload') hp += '<span>Digitized from your upload. Plans copied from elsewhere may be protected by copyright, and using one is your responsibility.</span>';
    hint.innerHTML = hp;
  }
  [inAddr, inParcel, inTarget, inLW, inLD, inSB].forEach(function (i) { i.addEventListener('input', function () { applySite(); save(); }); });

  /* ---------- starting points on the empty canvas ---------- */
  var dismissed = false;
  function totalArea(fl) { var a = 0; fl.forEach(function (f) { f.rooms.forEach(function (r) { a += r.w * r.d; }); }); return a; }
  function preview(rooms) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; rooms.forEach(function (r) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.d); });
    return '<svg viewBox="' + (x0 - 1) + ' ' + (y0 - 1) + ' ' + (x1 - x0 + 2) + ' ' + (y1 - y0 + 2) + '" aria-hidden="true">' + rooms.map(function (r) { return '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.d + '"/>'; }).join('') + '</svg>';
  }
  function entryMenu() {
    ent.innerHTML = '<div class="pj-ent"><h2>' + MODES[mode].head + '</h2><div class="pj-cards">' +
      '<button type="button" class="pj-card" data-e="pick"><b>Pick a plan</b><span>Start from a ready layout, or one of our shop plans.</span></button>' +
      '<button type="button" class="pj-card" data-e="scratch"><b>Draw from scratch</b><span>Add rooms, doors and windows yourself from the toolbox on the left.</span></button>' +
      '<button type="button" class="pj-card" data-e="upload"><b>Upload a plan</b><span>A photo, scan or sketch. We turn it into a model you can change.</span></button></div>' +
      '<p class="pj-note">Upload only a plan you drew or have the right to use. Plans copied from other sources may be protected by copyright, and using them is your responsibility.</p></div>';
  }
  function entryPick() {
    var std = window.UBCStdPlan;
    ent.innerHTML = '<div class="pj-ent"><button type="button" class="pj-back" data-e="menu">Back</button><h2>Pick a plan</h2><div class="pj-list">' +
      (std && mode === 'showroom' ? '<button type="button" class="pj-pick" data-e="ranch">' + preview(std.rooms.map(function (r) { return { x: r.b[0] / 21, y: r.b[1] / 21, w: (r.b[2] - r.b[0]) / 21, d: (r.b[3] - r.b[1]) / 21 }; })) + '<b>Ranch 2520 with garage</b><small>From the Shop · 3 bed · 2 bath</small></button>' : '') +
      STARTERS.map(function (s, i) { return { s: s, i: i }; }).filter(function (q) { return q.s.modes.indexOf(mode) > -1; }).sort(function (a, b) { return (b.s.first || 0) - (a.s.first || 0); }).map(function (q) { var s = q.s, i = q.i, rs = s.floors[0].rooms; var nm = mode === 'showroom' && s.show ? s.show : s.name; return '<button type="button" class="pj-pick" data-e="st" data-i="' + i + '">' + preview(rs) + '<b>' + nm + '</b><small>' + s.floors.length + (s.floors.length > 1 ? ' floors' : ' floor') + ' · ' + num(totalArea(s.floors)) + ' sq ft</small></button>'; }).join('') +
      '</div><p class="pj-note">' + (mode === 'home' ? 'Starting layouts for tiny homes and ADUs. For bigger homes, see the <a href="#shop">Shop</a> or the <a href="#showroom">Showroom</a>.' : 'Starting layouts to change as you like. For plans engineered for a specific lot, see the <a href="#shop">Shop</a>.') + '</p></div>';
  }
  function showEntry(v) { if (v === 'pick') entryPick(); else entryMenu(); if (G && !RM) G.from(ent.firstChild, { opacity: 0, y: 10, duration: .35, ease: 'power2.out' }); }
  function syncEntry() { ent.hidden = !(P.step === 'plan' && B.summary().rooms === 0 && !dismissed); }
  ent.addEventListener('click', function (e) {
    var b = e.target.closest('[data-e]'); if (!b) return; var k = b.getAttribute('data-e');
    if (k === 'menu') showEntry('menu');
    else if (k === 'pick') showEntry('pick');
    else if (k === 'scratch') { dismissed = true; P.origin = 'scratch'; syncEntry(); }
    else if (k === 'upload') { location.hash = '#modify'; }
    else if (k === 'st') { var s = STARTERS[+b.getAttribute('data-i')]; B.load({ name: s.name, origin: 'plan', floors: s.floors }); applySite(); }
    else if (k === 'ranch') {
      var std = window.UBCStdPlan; if (!std) return;
      var go = function (dets) { importPx({ name: 'Ranch 2520 with garage', origin: 'plan', rooms: std.rooms.map(function (r) { return { n: r.n, b: r.b }; }), dets: dets, fx: 21, fy: 21 }); applySite(); };
      fetch(std.dets).then(function (r) { return r.json(); }).then(function (j) { go(j.detections || []); }).catch(function () { go([]); });
    }
  });

  /* ---------- steps ---------- */
  P.step = 'plan';
  function setStep(s) {
    var any = B.summary().rooms > 0;
    if ((s === 'roof' || s === 'tour' || s === 'submit') && !any) { s = 'plan'; }
    var wasTour = P.step === 'tour'; if (wasTour && s !== 'tour') stopTour();
    P.step = s; root.setAttribute('data-step', s);
    $$('.pj-flow button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === s); b.setAttribute('aria-current', b.getAttribute('data-s') === s ? 'step' : 'false'); });
    if (s === 'roof') B.setExt(true); else B.setExt(false);
    if (s === 'submit') renderSubmit();
    if (s === 'tour') startTourStep();
    applySite(); syncEntry();
    var pane = s === 'site' ? site : s === 'submit' ? sub : s === 'roof' ? roof : s === 'tour' ? tourP : null;
    if (G && !RM && pane) G.from(pane, { opacity: 0, y: 12, duration: .4, ease: 'power2.out', clearProps: 'all' });
    syncNav();
  }
  function syncNav() {
    var any = B.summary().rooms > 0;
    $$('.pj-flow button').forEach(function (b) { var k = b.getAttribute('data-s'); b.disabled = (k === 'roof' || k === 'tour' || k === 'submit') && !any; });
  }
  root.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { setStep(g.getAttribute('data-go')); return; }
    var n = e.target.closest('.pj-flow button'); if (n && !n.disabled) setStep(n.getAttribute('data-s'));
  });
  next.addEventListener('click', function () { setStep('roof'); });

  /* roof and wall choices */
  roof.addEventListener('click', function (e) {
    var b = e.target.closest('.pj-opts button, .pj-views button'); if (!b) return;
    var v = b.getAttribute('data-v'), grp = b.parentNode;
    [].slice.call(grp.children).forEach(function (c) { c.classList.toggle('on', c === b); if (c.hasAttribute('aria-pressed')) c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    var k = grp.getAttribute('data-k');
    if (grp.id === 'pjViews') { B.view(v); return; }
    if (k === 'roof') P.roof.type = v; else if (k === 'mat') P.roof.mat = v; else if (k === 'style') P.facade.style = v; else if (k === 'color') P.facade.color = v;
    B.redraw(); save();
  });

  /* ---------- the walkthrough step ---------- */
  var tourInst = null, tourGen = 0;
  function tourData() { var d = B.data(); d.meta = { name: $('#shName').value.trim(), address: $('#shAddr').value.trim() || (P.site && P.site.address) || '', price: $('#shPrice').value.trim(), contactName: $('#shWho').value.trim(), phone: $('#shTel').value.trim() }; return d; }
  function startTourStep() {
    stopTour(); var host = $('#pjTourHost'), g = ++tourGen; host.innerHTML = '<p class="pj-note">Furnishing your home…</p>';
    if (!window.UBCTour) { host.innerHTML = '<p class="pj-note">The walkthrough did not load.</p>'; return; }
    var box = document.createElement('div'); box.className = 'tr-box'; setTimeout(function () {
      if (g !== tourGen) return; host.innerHTML = ''; host.appendChild(box);
      window.UBCTour.mount(box, tourData(), { onReady: function (t) { var c = t.selfCheck(); t.ui_.check.textContent = c.issues.length ? 'Checked against your plan: ' + c.issues.length + ' differences, see the model check.' : 'Checked against your plan: all ' + c.rooms + ' rooms, ' + c.walls + ' wall stretches and every opening match.'; } }, function (err, t) { if (g !== tourGen) { if (t) t.dispose(); return; } if (err) { host.innerHTML = '<p class="pj-note">The 3D view could not start in this browser.</p>'; return; } tourInst = t; });
    }, 30);
  }
  function stopTour() { tourGen++; if (tourInst) { tourInst.dispose(); tourInst = null; } }
  function link() { return window.UBCTour.encode(tourData()).then(function (s) { return location.origin + location.pathname + '#tour=' + s; }); }
  $('#shCopy').addEventListener('click', function () { link().then(function (l) { var m = $('#shMsg'); try { navigator.clipboard.writeText(l).then(function () { m.textContent = 'Link copied. Anyone with it can open the walkthrough.'; }, function () { m.textContent = l; }); } catch (e) { m.textContent = l; } }); });
  $('#shOpen').addEventListener('click', function () { link().then(function (l) { window.open(l, '_blank'); }); });

  /* ---------- review and submit ---------- */
  function renderSubmit() {
    var f = fit(), s = f.s, sm = f.sm, unchanged = P.origin === 'upload' && !P.edited;
    var rows = [];
    rows.push(['Project', mode === 'home' ? 'Tiny home or ADU' : 'Home from the Showroom']);
    rows.push(['Started from', P.origin === 'upload' ? 'A plan you uploaded' + (P.originName ? ' (' + esc(P.originName) + ')' : '') : P.origin === 'plan' ? esc(P.originName || 'A ready plan') : 'Drawn from scratch']);
    if (s.addr || s.parcel) rows.push(['Site', esc([s.addr, s.parcel ? 'Parcel ' + s.parcel : ''].filter(Boolean).join(' · '))]);
    if (f.env) rows.push(['Lot', s.lw + ' × ' + s.ld + ' ft, buildable ' + Math.round(f.env.w) + ' × ' + Math.round(f.env.d) + ' ft' + (f.ok === false ? ' <span class="pj-bad">(plan does not fit)</span>' : '')]);
    sm.floors.forEach(function (fl) { rows.push([fl.name, fl.rooms + (fl.rooms === 1 ? ' room' : ' rooms') + ' · ' + num(fl.area) + ' sq ft · ' + fl.doors + (fl.doors === 1 ? ' door' : ' doors') + ' · ' + fl.windows + (fl.windows === 1 ? ' window' : ' windows') + (fl.stairs ? ' · ' + fl.stairs + (fl.stairs === 1 ? ' staircase' : ' staircases') : '')]); });
    rows.push(['Total area', num(sm.area) + ' sq ft' + (s.target ? ' (target ' + num(s.target) + ')' : '')]);
    var rn = ROOFS.filter(function (x) { return x[0] === P.roof.type; })[0][1], mn = MATS.filter(function (x) { return x[0] === P.roof.mat; })[0][1], wn = WALLS.filter(function (x) { return x[0] === P.facade.style; })[0][1];
    rows.push(['Roof', rn + ', ' + mn.toLowerCase()]); rows.push(['Walls', wn]);
    var cr = '';
    if (P.origin === 'upload') cr = unchanged
      ? '<div class="pj-warn" id="pjCR"><b>You have not changed this plan.</b><p>It was digitized from a plan you uploaded. Plans drawn by someone else, or copied from the internet, may be protected by copyright. Change it to make it your own, or confirm below. Using it is your responsibility.</p><label class="pj-check"><input type="checkbox" id="pjOwn"> I drew this plan, or I have the right to use it, and I take responsibility for any copyright issue.</label></div>'
      : '<div class="pj-warn soft" id="pjCR"><p>This plan started from an upload. You have changed it, but you are still responsible for having the right to use the original.</p></div>';
    var ck = lastCheck || B.verify(), ckLine = '<div class="pj-warn' + (ck.errors.length ? '' : ' soft') + '"><p><b>Model check:</b> ' + ck.errors.length + ' errors, ' + ck.warnings.length + ' warnings, ' + ck.assumed.filter(function (a) { return !a.spec; }).length + ' assumed values.' + (ck.errors.length ? ' Fix the errors before we start engineering, or tell us about them in your message.' : '') + ' This is a design model, not construction documents. It is not construction-ready until a licensed engineer or architect has verified it and your local building department has approved it.</p></div>';
    sub.innerHTML = '<h2>Review your plan</h2><dl class="pj-sum">' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' + ckLine + cr +
      '<div class="pj-act"><button type="button" class="skb" data-go="roof">Back</button><button type="button" class="btn" id="pjSend"' + (unchanged ? ' disabled' : '') + '>Submit for engineering and production files</button></div>' +
      '<p class="pj-note">Our team reviews your request, checks it against your site, and sends the next steps. Renders of your design and the engineering files follow from there. Nothing is sent until you submit.</p>';
    var own = sub.querySelector('#pjOwn'), send = sub.querySelector('#pjSend');
    if (own) own.addEventListener('change', function () { send.disabled = !own.checked; });
    send.addEventListener('click', function () {
      var line = 'Plan request from the home page builder. ' + rows.map(function (r) { return r[0] + ': ' + r[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'); }).join('. ') + '.';
      line += ' Rooms: ' + sm.floors.map(function (fl) { return fl.name + ' (' + fl.names.join(', ') + ')'; }).join('; ') + '.';
      line += ' Model check: ' + ck.errors.length + ' errors, ' + ck.warnings.length + ' warnings.';
      if (P.origin === 'upload') line += ' Origin: uploaded plan' + (unchanged ? '; confirmed by the visitor that they have the right to use it.' : ', modified by the visitor.');
      var m = document.getElementById('m'); if (m) m.value = (m.value ? m.value + '\n\n' : '') + line;
      location.hash = '#contact';
    });
  }

  /* ---------- the project is kept in this browser, so a reload does not lose it ---------- */
  var KEY = MODES[mode].key, saveT = 0;
  function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 400); }
  function saveNow() {
    clearTimeout(saveT);
    {
      try {
        var d = B.serialize(); d.siteInputs = { addr: inAddr.value, parcel: inParcel.value, target: inTarget.value, lw: inLW.value, ld: inLD.value, sb: inSB.value };
        if (B.summary().rooms) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
      } catch (e) {}
    }
  }
  function syncRoofUi() {
    [['roof', P.roof.type], ['mat', P.roof.mat], ['style', P.facade.style]].forEach(function (g) {
      $$('#pjRoof .pj-opts[data-k="' + g[0] + '"] button').forEach(function (b) { var on = b.getAttribute('data-v') === g[1]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    });
  }
  function restoreSaved() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!d || !B.restore(d)) return false;
      var si = d.siteInputs || {}; inAddr.value = si.addr || ''; inParcel.value = si.parcel || ''; inTarget.value = si.target || ''; inLW.value = si.lw || ''; inLD.value = si.ld || ''; inSB.value = si.sb === undefined || si.sb === '' ? 10 : si.sb;
      syncRoofUi(); dismissed = true; return true;
    } catch (e) { return false; }
  }
  var over = document.createElement('button'); over.type = 'button'; over.className = 'skb'; over.id = 'pjOver'; over.textContent = 'Start over';
  $('.bm-act').insertBefore(over, $('#bmClear'));
  over.addEventListener('click', function () {
    if (!window.confirm('Start over? This removes every floor, room, door and window you have added.')) return;
    freshProject(); try { localStorage.removeItem(KEY); } catch (e) {}
    dismissed = false; showEntry('menu'); setStep('plan');
  });
  function freshProject() {
    B.load({ origin: 'scratch', floors: [] }); P.roof.type = 'gable'; P.roof.mat = 'shingle'; P.facade.style = 'lap'; P.facade.color = '#ece7dc'; syncRoofUi();
    [inAddr, inParcel, inTarget, inLW, inLD].forEach(function (i) { i.value = ''; }); inSB.value = 10;
  }
  /* the same builder serves two places: the home page (tiny homes and ADUs only) and the Showroom (any size). Each keeps its own project. */
  var homeHost = root.parentNode, showHost = document.getElementById('showroomHost');
  function setMode(m) {
    if (m === mode) return;
    saveNow(); mode = m; KEY = MODES[m].key; B.setLimit(MODES[m].limit, MODES[m].floors, MODES[m].label);
    strip.innerHTML = MODES[m].strip;
    var mm = document.getElementById('bmMsg'); if (mm) mm.textContent = '';
    if (!restoreSaved()) { freshProject(); dismissed = false; }
    showEntry('menu'); setStep('plan'); syncSettings(); runCheck();
  }
  function place() {
    var want = mode === 'showroom' && showHost ? showHost : homeHost;
    if (root.parentNode !== want) { want.appendChild(root); setTimeout(function () { B.redraw(); if (window.ScrollTrigger) window.ScrollTrigger.refresh(); }, 60); }
  }
  function syncRoute() { var m = location.hash === '#showroom' ? 'showroom' : 'home'; setMode(m); place(); }
  addEventListener('hashchange', syncRoute);
  window.UBCProject.useShowroom = function () { setMode('showroom'); place(); };

  /* ---------- building settings and the model check ---------- */
  function syncSettings() {
    var c = B.cfg(), spec = {}; B.assumptions().forEach(function (a) { spec[a.key] = a.spec; });
    SET.forEach(function (s) {
      var inp = settings.querySelector('input[data-c="' + s[0] + '"]'), tag = settings.querySelector('.pj-tag[data-t="' + s[0] + '"]'), v = c[s[0]] * s[3];
      if (document.activeElement !== inp) inp.value = Math.round(v * 100) / 100;
      tag.textContent = spec[s[0]] ? 'specified' : 'assumed'; tag.classList.toggle('on', !!spec[s[0]]);
    });
    var n = B.assumptions().filter(function (a) { return !a.spec; }).length; $('#pjSetN').textContent = '(' + n + ' assumed)';
  }
  settings.addEventListener('input', function (e) { var i = e.target.closest('input[data-c]'); if (!i) return; var s = SET.filter(function (q) { return q[0] === i.getAttribute('data-c'); })[0], v = parseFloat(i.value); if (v >= 0) B.setCfg(s[0], v / s[3] || 0.0001); });
  $('#pjSetReset').addEventListener('click', function () { B.resetCfg(); });
  var lastCheck = null;
  function runCheck() {
    var v = lastCheck = B.verify(), ne = v.errors.length, nw = v.warnings.length, na = v.assumed.filter(function (a) { return !a.spec; }).length;
    $('#pjCheckS').innerHTML = 'Model check: <b class="' + (ne ? 'pj-bad' : '') + '">' + ne + (ne === 1 ? ' error' : ' errors') + '</b> · ' + nw + (nw === 1 ? ' warning' : ' warnings') + ' · ' + na + ' assumed';
    var h = '';
    if (ne) h += '<h3>Errors</h3><ul class="pj-list e">' + v.errors.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
    if (nw) h += '<h3>Warnings</h3><ul class="pj-list">' + v.warnings.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
    if (v.notes.length) h += '<h3>Notes</h3><ul class="pj-list">' + v.notes.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
    if (!ne && !nw) h += '<p class="pj-note">No problems found by these checks: room sizes, floor support, wall connections, openings, staircases, roof coverage and clashes.</p>';
    h += '<h3>Specified and assumed</h3><ul class="pj-list">' + v.assumed.map(function (a) { return '<li><b>' + esc(a.label) + '</b>: ' + esc(a.value) + ' <span class="pj-tag' + (a.spec ? ' on' : '') + '">' + (a.spec ? 'specified' : 'assumed') + '</span></li>'; }).join('') + '</ul>';
    h += '<p class="pj-note">These checks catch geometry problems and a few common code rules of thumb (IRC). They are not a code review. This model is not construction-ready: it needs verification by a licensed engineer or architect and your local building department.</p>';
    $('#pjCheckB').innerHTML = h; check.classList.toggle('bad', ne > 0);
    var on = stage.classList.contains('is3'); banner.hidden = !on || (!ne && !nw);
    banner.textContent = ne ? '3D shown with ' + ne + (ne === 1 ? ' error' : ' errors') + ' and ' + nw + (nw === 1 ? ' warning' : ' warnings') + ': see model check' : nw + (nw === 1 ? ' warning' : ' warnings') + ': see model check';
    banner.classList.toggle('bad', ne > 0);
  }
  banner.addEventListener('click', function () { check.open = true; check.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  root.addEventListener('bmview', function () { runCheck(); });

  /* ---------- keep everything in step with the plan ---------- */
  var chkT = 0; root.addEventListener('bmchange', function () { syncNav(); applySite(); syncEntry(); save(); syncSettings(); clearTimeout(chkT); chkT = setTimeout(runCheck, 120); if (P.step === 'submit') renderSubmit(); });
  window.UBCProject.importPx = importPx;
  window.UBCProject.goPlan = function () { dismissed = true; setStep('plan'); };
  /* the first screen is the headline on its own; three seconds after it has appeared it fades, and the builder opens */
  var hero = document.querySelector('.hero.intro'), opened = false;
  function openBuilder() {
    if (opened || !hero) return; opened = true;
    var h1 = hero.querySelector('h1'), done = function () {
      hero.classList.remove('intro'); if (h1) { h1.style.opacity = ''; h1.style.transform = ''; }
      if (G && !RM) G.fromTo(root, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: .8, ease: 'power3.out', clearProps: 'opacity,transform' });
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    };
    if (G && !RM && h1) G.to(h1, { opacity: 0, y: -14, duration: .7, ease: 'power2.inOut', onComplete: done }); else done();
  }
  if (hero) {
    var hh = location.hash, skip = true;   // the home page shows its heading and the builder together, no intro
    if (skip) { hero.classList.remove('intro'); opened = true; }
    else {
      var armed = false, arm = function () { if (armed) return; armed = true; setTimeout(openBuilder, 3000); };
      window.addEventListener('ubc-hero-ready', arm); setTimeout(arm, 3500);   // the timer starts once the headline has finished appearing
      hero.querySelector('.htop').addEventListener('click', openBuilder);
      document.addEventListener('keydown', function onKey(e) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { openBuilder(); document.removeEventListener('keydown', onKey); } });
    }
  }
  place(); var had = restoreSaved(); showEntry('menu'); setStep('plan'); syncSettings(); runCheck();
  if (had) { var m = document.getElementById('bmMsg'); if (m) m.textContent = 'Welcome back: your last plan is restored. Use Start over for a new one.'; }
})();
