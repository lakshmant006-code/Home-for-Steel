const G = require('../geom.js');
const cfg = { wall: 9, slab: .6, thick: .5, pitch: 6, overhang: 1.5, sill: 3, winH: 4, doorH: 6.8 };
const room = (id, n, x, y, w, d, extra) => Object.assign({ id, n, x, y, w, d }, extra || {});
function pointIn(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; }
function zOnFace(f, x, y) { // plane through first three points
  const [a, b, c] = f.pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; return a[2] - (nx * (x - a[0]) + ny * (y - a[1])) / nz; }
function check(name, floors, style) {
  const res = G.roofPlan(floors, cfg, style), roofs = res.faces.filter(f => f.kind === 'roof');
  let bad = 0, multi = 0, none = 0, mism = 0, N = 0;
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 60 - 5, y = Math.random() * 60 - 5, H = res.H(x, y); if (H === null) continue; N++;
    const hit = roofs.filter(f => pointIn(f.pts.map(p => [p[0], p[1]]), x, y));
    if (hit.length === 0) { none++; continue; }
    if (hit.length > 1) { const zs = hit.map(f => zOnFace(f, x, y)); if (Math.max(...zs) - Math.min(...zs) > 1e-3) multi++; }
    const z = Math.max(...hit.map(f => zOnFace(f, x, y))); if (Math.abs(z - H) > 1e-3) mism++;
  }
  console.log(name.padEnd(28), style.padEnd(6), 'masses', res.masses.map(m => m.style[0] + (m.top ? '' : '*')).join(','), '| faces', res.faces.length, '| samples inside roof', N, '| uncovered', none, '| overlapping at different heights', multi, '| height mismatch', mism);
  return res;
}
const rect = [{ rooms: [room(1, 'Living', 0, 0, 20, 14), room(2, 'Kitchen', 20, 0, 12, 14)] }];
const L = [{ rooms: [room(1, 'A', 0, 0, 24, 12), room(2, 'B', 0, 12, 12, 14)] }];
const T = [{ rooms: [room(1, 'A', 0, 0, 30, 12), room(2, 'B', 9, 12, 12, 14)] }];
const two = [{ rooms: [room(1, 'A', 0, 0, 24, 14), room(2, 'B', 24, 0, 12, 14), room(3, 'Garage', 0, 14, 20, 12)] }, { rooms: [room(4, 'Up', 0, 0, 24, 14)] }];
for (const s of ['gable', 'cross', 'hip', 'combo', 'shed', 'flat']) { check('rectangle', rect, s); check('L shape', L, s); check('T shape', T, s); check('two storeys + garage', two, s); }
const f = [{ rooms: [room(1, 'Living', 0, 0, 20, 14), room(2, 'Bedroom 1', 20, 0, 6, 8)], ops: [{ id: 1, k: 'window', rid: 2, edge: 0, o: 3, w: 4 }], stairs: [{ id: 1, x: 2, y: 2, w: 3, d: 10, dir: 'n' }] }];
const v = G.verify(f, cfg, { setback: 10 }, G.roofPlan(f, cfg, 'gable')); console.log('verify sample:', JSON.stringify(v, null, 1));
