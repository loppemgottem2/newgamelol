'use strict';
/* House, street and props. House local frame: x -7..7, z -5..5, front door on +z facing the road (z=0). */
const F = [-2.6, 0.3, 3.2, 6.1];            // floor heights: basement, ground, upstairs, attic
const HOME = { x: 0, z: -17 }, RISE = 2.9, NST = 15, SX0 = 2.2, SX1 = 3.2, SZ0 = 2.0, SZ1 = -1.9;
const LOT = 26, LOTS = { from: -4, to: 7 }, WEST = -122, EAST = 204, ESCAPE_X = 192;
const inHome = (x, z, m = 0) => Math.abs(x - HOME.x) < 7 + m && Math.abs(z - HOME.z) < 5 + m;
const houseBoxes = [];                      // footprints without ground / grass
const levelOf = y => y < -.6 ? 0 : y < 2.7 ? 1 : y < 5.6 ? 2 : 3;
const GLB = {};
async function loadModels(progress) {
  const cib = window.createImageBitmap; try { window.createImageBitmap = undefined; } catch (e) { }
  const L = new THREE.GLTFLoader(), all = { ...ASSETS.models, ...ASSETS.people }, ks = Object.keys(all); let n = 0;
  await Promise.all(ks.map(async k => {
    const g = await L.parseAsync(b64buf(all[k]), ''); GLB[k] = g.scene; if (k.startsWith('frame')) { const x = []; g.scene.traverse(o => { if (o.isMesh && /glass/.test(o.name + o.material.name)) x.push(o); }); for (const o of x) o.removeFromParent(); } g.scene.updateMatrixWorld(true); if (ASSETS.models[k]) { const l = []; g.scene.traverse(o => { if (o.isMesh) l.push(o); }); const n = new THREE.Group(); n.add(...joinMeshes(l, new THREE.Matrix4())); GLB[k] = g.scene = n; n.updateMatrixWorld(true); }
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const q of ['map', 'normalMap']) if (o.material[q]) o.material[q].anisotropy = 4; o.material.envMapIntensity = .6; if (o.material.transmission > 0) { o.material.transmission = 0; o.material.transparent = true; o.material.opacity = .22; o.material.depthWrite = false; o.castShadow = false; } } });
    const bb = new THREE.Box3().setFromObject(g.scene); g.scene.userData.bb = bb; progress(.5 + .25 * ++n / ks.length);
  })); try { window.createImageBitmap = cib; } catch (e) { }
}
/* place a furniture model; r = yaw in quarter turns (models face -z) */
function put(k, x, y, z, r = 0, o = {}) {
  const m = GLB[k].clone(); const s = o.s || 1; m.position.set(B.X(x), B.Y(y), B.Z(z)); m.rotation.y = r * Math.PI / 2 + (B.s < 0 ? Math.PI : 0); if (o.rx) m.rotation.x = o.rx; m.scale.setScalar(s); G.scene.add(m); m.updateMatrixWorld(true); m.traverse(c => c.matrixAutoUpdate = false);
  if (o.col !== false) { const b = new THREE.Box3().setFromObject(m); addCol(b.min.x + .04, b.min.y, b.min.z + .04, b.max.x - .04, o.top ? b.min.y + o.top : b.max.y, b.max.z - .04); } return m;
}

/* wall along an axis with openings {a,b,y0,y1,t:'door'|'win'|'arch'}. mats: [negative side, positive side] */
function wall(ax, pos, a0, a1, y0, y1, mats, ops = [], o = {}) {
  const h = (o.t || .2) / 2, bx = (m, p0, p1, u0, u1, v0, v1, c) => ax === 'x' ? B.box(m, u0, v0, pos + p0, u1, v1, pos + p1, c) : B.box(m, pos + p0, v0, u0, pos + p1, v1, u1, c);
  const seg = (u0, u1, v0, v1) => { if (u1 - u0 < .001 || v1 - v0 < .001) return; bx(mats[0], -h, 0, u0, u1, v0, v1); bx(mats[1], 0, h, u0, u1, v0, v1); bx(null, -h, h, u0, u1, v0, v1, { col: true }); };
  let u = a0; const fl = o.floor === undefined ? y0 : o.floor;
  for (const p of [...ops].sort((a, b) => a.a - b.a)) { seg(u, p.a, y0, y1); seg(p.a, p.b, y0, p.y0); seg(p.a, p.b, p.y1, y1); u = p.b; trim(ax, pos, h, p, o); } seg(u, a1, y0, y1);
  if (o.base !== false) for (const sd of (o.base || [-1, 1])) { let s = a0; for (const p of [...ops].filter(p => p.y0 <= fl + .05).sort((a, b) => a.a - b.a).concat([{ a: a1, b: a1 }])) { if (p.a > s) bx('trim', sd > 0 ? h : -h - .018, sd > 0 ? h + .018 : -h, s, p.a, fl, fl + .13); s = p.b; } }
}
function trim(ax, pos, h, p, o) {
  const m = 'trim', w = .09, e = h + .022, bx = (m, u0, u1, v0, v1, e0 = -e, e1 = e, c) => ax === 'x' ? B.box(m, u0, v0, pos + e0, u1, v1, pos + e1, c) : B.box(m, pos + e0, v0, u0, pos + e1, v1, u1, c);
  bx(m, p.a - w, p.a, p.y0, p.y1 + w); bx(m, p.b, p.b + w, p.y0, p.y1 + w); bx(m, p.a, p.b, p.y1, p.y1 + w); bx(m, p.a, p.a + .02, p.y0, p.y1, -h, h); bx(m, p.b - .02, p.b, p.y0, p.y1, -h, h); bx(m, p.a, p.b, p.y1 - .02, p.y1, -h, h);
  if (p.t === 'win') {
    if (B.chunk === 'home') G.portals.push(new THREE.Box3(...(ax === 'x' ? [V3(p.a, p.y0, pos - .15), V3(p.b, p.y1, pos + .15)] : [V3(pos - .15, p.y0, p.a), V3(pos + .15, p.y1, p.b)]).map(v => v.set(B.X(v.x), v.y, B.Z(v.z)))));
    const mid = (p.a + p.b) / 2, my = (p.y0 + p.y1) / 2; bx(m, p.a - .12, p.b + .12, p.y0 - .05, p.y0, -e - .05, e + .05); bx(m, p.a - w, p.b + w, p.y0 - .14, p.y0 - .05);
    for (const [u0, u1, v0, v1] of [[p.a, p.a + .05, p.y0, p.y1], [p.b - .05, p.b, p.y0, p.y1], [p.a, p.b, p.y0, p.y0 + .05], [p.a, p.b, p.y1 - .05, p.y1], [p.a, p.b, my - .025, my + .025], [mid - .015, mid + .015, p.y0, p.y1]]) bx(m, u0, u1, v0, v1, -.03, .03);
    bx('glass', p.a, p.b, p.y0, p.y1, -.004, .004, { col: { glass: true } });
    if (o.curt) for (const sd of o.curt) for (const [c, d] of [[p.a - .18, p.a + .22], [p.b - .22, p.b + .18]]) curtain(ax, pos + sd * (h + .07), c, d, p.y0 - .35, p.y1 + .16); if (o.curt) for (const sd of o.curt) { const q = pos + sd * (h + .07), y = p.y1 + .18; ax === 'x' ? B.rod('woodDark', [p.a - .3, y, q], [p.b + .3, y, q], .012) : B.rod('woodDark', [q, y, p.a - .3], [q, y, p.b + .3], .012); }
  }
}
function curtain(ax, pos, a, b, y0, y1) { const n = 18, g = new THREE.PlaneGeometry(b - a, y1 - y0, n, 4), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 62) * .03 * (1.1 - (P.getY(i) / (y1 - y0) + .5) * .5)); g.computeVertexNormals(); g.userData.uv = 1.5; const c = (a + b) / 2, y = (y0 + y1) / 2; ax === 'x' ? B.geo('curtain', g, c, y, pos) : B.geo('curtain', g, pos, y, c, 0, Math.PI / 2, 0); }

/* hinged panel door. ax: wall axis; opens when used, bashed open by the robot */
function door(ax, pos, a, b, y0, o = {}) {
  const W = b - a - .05, H = (o.h || 2.08) - .03, g = new THREE.Group(), mat = M[o.mat || 'door'], bx = (x0, y, z0, x1, y1, z1, m = mat) => { const q = new THREE.BoxGeometry(x1 - x0, y1 - y, z1 - z0), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * (y1 - y), u.getX(i) * (x1 - x0)); const e = new THREE.Mesh(q, m); e.position.set((x0 + x1) / 2, (y + y1) / 2, (z0 + z1) / 2); e.castShadow = e.receiveShadow = true; g.add(e); };
  const t = .022, S = .11; bx(0, 0, -t, S, H, t); bx(W - S, 0, -t, W, H, t); for (const [q, r] of [[0, .2], [.92, 1.06], [H - .13, H]]) bx(S, q, -t, W - S, r, t); bx(W / 2 - .045, .2, -t, W / 2 + .045, H - .13, t); bx(S, .2, -.009, W - S, H - .13, .009);
  const kn = new THREE.SphereGeometry(.031, 14, 10); for (const s of [-1, 1]) { const k = new THREE.Mesh(kn, M.brassM); k.position.set(W - .065, .98, s * .07); k.castShadow = true; g.add(k); const r = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .008, 14), M.brassM); r.rotation.x = Math.PI / 2; r.position.set(W - .065, .98, s * .026); g.add(r); const n = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, .05, 8), M.brassM); n.rotation.x = Math.PI / 2; n.position.set(W - .065, .98, s * .048); g.add(n); }
  const x = ax === 'x', f = o.flip; bake(g); g.position.set(B.X(x ? (f ? b - .025 : a + .025) : pos), B.Y(y0 + .012), B.Z(x ? pos : (f ? b - .025 : a + .025))); const base = (x ? 0 : -Math.PI / 2) + (f ? Math.PI : 0) + (B.s < 0 ? Math.PI : 0); g.rotation.y = base; G.scene.add(g);
  const col = x ? B.box(null, a, y0, pos - .06, b, y0 + H, pos + .06, { col: { door: true } }) : B.box(null, pos - .06, y0, a, pos + .06, y0 + H, b, { col: { door: true } });
  const c = V3(B.X(x ? (a + b) / 2 : pos), B.Y(y0 + 1), B.Z(x ? pos : (a + b) / 2)), d = { g, col, base, pos: c, open: 0, ang: 0, swing: o.swing || 1, max: 1.62, name: o.name, locked: false }; col.ref = d; G.doors.push(d);
  d.set = (v, hard) => { if (d.open === v) return; d.open = v; d.hard = hard; col.on = !v; G.lightDirty = true; if (hard) Snd.bang(c); else Snd.door(c, v); };
  G.inter.push({ pos: c, r: 1.9, wide: true, label: () => d.locked ? 'Locked' : d.open ? 'Close door' : 'Open door', on: () => !d.busy, use: () => { if (d.locked) { Snd.play('tick', { pos: c }); return; } d.set(d.open ? 0 : 1); if (d.onUse) d.onUse(); } }); return d;
}
G.tick.push(dt => { for (const d of G.doors) { const t = d.open * d.max; if (Math.abs(t - d.ang) > .001) { d.ang = damp(d.ang, t, d.hard ? 14 : 5, dt); d.g.rotation.y = d.base - d.ang * d.swing; if (Math.abs(t - d.ang) < .01) G.lightDirty = true; } } });

function stairs(l, open) { // flight from floor l up to l+1
  const f = F[l], run = (SZ0 - SZ1) / (NST - 1), r = RISE / NST;
  for (let i = 1; i < NST; i++) {
    const y = f + i * r, z1 = SZ0 - (i - 1) * run, z0 = SZ0 - i * run; B.box(l === 0 ? 'wood' : 'floor2', SX0 + .02, y - .035, z0 - .02, SX1, y, z1 + .02, { rot: true }); B.box(l === 0 ? 'wood' : 'trim', SX0 + .02, y - r, z1 - .02, SX1, y - .035, z1); B.box('trim', SX0 + .02, y - .3, z0, SX1, y - .2, z1);
    B.box(null, SX0, y - .28, z0, SX1, y, z1, { col: { step: true } });
    if (open) { B.box('wall', SX0 - .06, f, z0, SX0 + .02, y - .22, z1); B.box('trim', SX0 - .075, y - .24, z0, SX0 + .03, y + .03, z1); B.box(null, SX0 - .06, f, z0, SX0 + .02, y + .95, z1, { col: { thin: true } }); for (const q of [.07, .21]) B.cyl('trim', SX0 - .02, y, z0 + q, .016, y + .9 + (.14 - q) * .7, 8); }
  }
  if (open) { B.rod('woodDark', [SX0 - .02, f + r + .86, SZ0], [SX0 - .02, f + RISE + .86, SZ1], .032, 10); B.cyl('woodDark', SX0 - .02, f, SZ0 + .05, .05, f + 1.18, 12); B.geo('woodDark', new THREE.SphereGeometry(.065, 14, 10), SX0 - .02, f + 1.23, SZ0 + .05); }
}
function lamp(x, y, z, o = {}) { const l = { pos: V3(B.X(x), B.Y(y), B.Z(z)), col: new THREE.Color(o.c || 0xffb36b), int: o.i || 9, range: o.r || 7, on: o.on !== false, flick: o.flick || 0, k: 1, mesh: o.mesh, grid: o.grid !== false }; G.lamps.push(l); return l; }
function bulbLamp(x, y, z, o) { const m = new THREE.Mesh(new THREE.SphereGeometry(o.br || .035, 12, 10), M.bulb); m.position.set(B.X(x), B.Y(y), B.Z(z)); G.scene.add(m); return lamp(x, y, z, { ...o, mesh: m }); }
function tableLamp(x, y, z, o = {}) { B.geo('brassM', new THREE.LatheGeometry([[0, 0], [.08, 0], [.085, .02], [.03, .05], [.02, .1], [.05, .16], [.055, .2], [.02, .27], [.012, .34]].map(p => new THREE.Vector2(...p)), 20), x, y, z); const g = new THREE.CylinderGeometry(.09, .17, .2, 24, 1, true), sm = new THREE.MeshStandardMaterial({ color: 0xc9a56b, emissive: 0xff9a45, emissiveIntensity: .55, side: 2, roughness: .9 }), m = new THREE.Mesh(g, sm); m.position.set(B.X(x), B.Y(y + .44), B.Z(z)); G.scene.add(m); const l = lamp(x, y + .5, z, { i: 5, r: 6, ...o }); l.shade = sm; return l; }

function buildHome() {
  B.at(HOME.x, HOME.z, 1, 'home'); houseBoxes.push({ x0: -7.1, x1: 7.1, z0: HOME.z - 5.1, z1: HOME.z + 5.1 });
  const S = 'sidingHome', D = (a, b, y) => ({ a, b, y0: y, y1: y + 2.1, t: 'door' }), Wn = (a, b, f, s = .85, h = 1.45) => ({ a, b, y0: f + s, y1: f + s + h, t: 'win' });
  /* floors + ceilings with the stairwell cut out */
  const slab = (l, top, bot) => { const y = F[l]; for (const [x0, x1, z0, z1] of [[-7, SX0, -5, 5], [SX0, SX1 + .1, SZ0, 5], [SX0, SX1 + .1, -5, SZ1], [SX1 + .1, 7, -5, 5]]) { B.box(top, x0, y - .03, z0, x1, y, z1, { rot: true }); B.box(bot, x0, y - .25, z0, x1, y - .03, z1); B.box(null, x0, y - .25, z0, x1, y, z1, { col: { floor: true } }); } };
  B.box('conc', -7, F[0] - .2, -5, 7, F[0], 5, { col: { floor: true } }); slab(1, 'floor', 'rafter'); slab(2, 'floor2', 'ceil'); slab(3, 'attic', 'ceil');
  const lay = (m, x0, x1, z0, z1, y, h = .012) => B.box(m, x0, y, z0, x1, y + h, z1);
  lay('tile', -6.9, .1, -4.9, -.6, F[1], .006); lay('tile', -3.3, .1, -4.9, -.1, F[2], .006); lay('carpet', -6.9, .1, .1, 4.9, F[2], .01);
  lay('rug', -5.3, -1.9, 1, 3.6, F[1]); lay('rug', .7, 1.7, -1.6, 3.6, F[1]); lay('rug', 4, 6.4, 1.3, 3.8, F[1]); lay('rug', .75, 1.65, -3.5, 3.4, F[2]);
  /* basement shell */
  for (const [ax, p, a, b] of [['x', -5, -7, 7], ['x', 5, -7, 7], ['z', -7, -5, 5], ['z', 7, -5, 5]]) wall(ax, p, a, b, F[0], 0.05, ['brick', 'brick'], [], { base: false });
  for (const x of [-6.9, 6.9]) for (const z of [0]) B.box('cwall', x - .15, F[0], z - .2, x + .15, .05, z + .2);
  wall('z', .2, -5, 5, F[0], 0.05, ['cwall', 'cwall'], [{ a: 2.6, b: 3.8, y0: F[0], y1: F[0] + 2.1, t: 'arch' }, { a: -4.2, b: -3, y0: F[0], y1: F[0] + 2.1, t: 'arch' }], { base: false });
  wall('z', 3.3, -1.9, 2.0, F[0], 0.05, ['cwall', 'cwall'], [], { base: false });
  for (let x = -6; x <= 6.5; x += 1.2) if (x < SX0 - .2 || x > SX1 + .2) B.box('rafter', x - .04, -.2, -4.9, x + .04, .05, 4.9);
  /* ground floor + upstairs outer walls (siding outside, paint inside) */
  for (const l of [1, 2]) {
    const y0 = l === 1 ? 0 : F[2] - .25, y1 = l === 1 ? F[2] - .25 : F[3] - .25, f = F[l], ou = { floor: f, curt: [-1], base: [-1] }, on = { ...ou, curt: [1], base: [1] }, A = l === 1 ? 'wallGreen' : 'wallBlue', K = l === 1 ? 'wall' : 'wallTile';
    const front = l === 1 ? [Wn(-5.2, -3.7, f), Wn(-2.9, -1.4, f), D(.75, 1.65, f), Wn(4.4, 5.9, f)] : [Wn(-5.2, -3.7, f), Wn(-2.9, -1.4, f), Wn(.75, 1.65, f), Wn(4.4, 5.9, f)], cut = (list, a, b) => list.filter(p => p.a >= a && p.b <= b);
    for (const [a, b, m] of [[-7.1, .2, A], [.2, 3.3, 'wall'], [3.3, 7.1, 'wallRed']]) wall('x', 5, a, b, y0, y1, [m, S], cut(front, a, b), ou);
    const back = l === 1 ? [Wn(-4.6, -3.2, f, 1.15, 1.1), D(.75, 1.65, f), Wn(4.4, 5.9, f)] : [Wn(-6, -5, f), Wn(-2.2, -1.4, f, 1.2, .9), Wn(4.4, 5.9, f)];
    for (const [a, b, m] of [[-7.1, .2, K], [.2, 3.3, 'wall'], [3.3, 7.1, l === 1 ? 'wallGreen' : 'wall']]) wall('x', -5, a, b, y0, y1, [S, m], cut(back, a, b), { ...on, curt: m === K ? null : [1] });
    for (const [a, b, m, w] of [[-5, -.5 + (l - 1) * .5, K, l === 1 ? [Wn(-3.6, -2.2, f, 1.15, 1.1)] : []], [-.5 + (l - 1) * .5, 5, A, [Wn(1.6, 3.1, f)]]]) wall('z', -7, a, b, y0, y1, [S, m], w, on);
    for (const [a, b, m, w] of [[-5, 0, l === 1 ? 'wallGreen' : 'wall', [Wn(-3.2, -1.8, f)]], [0, 5, 'wallRed', [Wn(1.7, 3.1, f)]]]) wall('z', 7, a, b, y0, y1, [m, S], w, ou);
    const t = y1; // inner partitions
    if (l === 1) { wall('z', .2, -5, -.5, f, t, [K, 'wall'], [D(-4.4, -3.4, f)]); wall('z', .2, -.5, 5, f, t, [A, 'wall'], [{ a: 2.0, b: 4.1, y0: f, y1: f + 2.25, t: 'arch' }]); wall('x', -.5, -6.9, .1, f, t, [K, A], [{ a: -2.5, b: -1.3, y0: f, y1: f + 2.15, t: 'arch' }]); wall('x', 0, 3.4, 6.9, f, t, ['wallGreen', 'wallRed'], [D(4.6, 5.5, f)]); }
    else { wall('z', .2, -5, 0, f, t, [K, 'wall'], [D(-3.6, -2.7, f)]); wall('z', .2, 0, 5, f, t, [A, 'wall'], [D(2.4, 3.3, f)]); wall('x', 0, -6.9, .1, f, t, [K, A], [D(-5.6, -4.7, f)]); wall('z', -3.4, -4.9, -.1, f, t, ['wall', K], [D(-2.2, -1.3, f)]); wall('x', 0, 3.4, 6.9, f, t, ['wall', 'wallRed'], [D(4.6, 5.5, f)]); }
    wall('z', 3.3, -5, 0, f, t, ['wall', l === 1 ? 'wallGreen' : 'wall'], [D(-3.9, -3.0, f)]); wall('z', 3.3, 0, 5, f, t, ['wall', 'wallRed'], [D(3.0, 3.9, f)]);
    for (const [a, b] of [[SZ1, SZ0]]) B.box('wall', SX1, f + 2.4, a, SX1 + .1, t + .25, b);
    /* crown moulding */
    for (const [x0, x1, z0, z1] of l === 1 ? [[-6.9, .1, -.4, 4.9], [3.4, 6.9, .1, 4.9], [3.4, 6.9, -4.9, -.1]] : [[-6.9, .1, .1, 4.9], [3.4, 6.9, .1, 4.9]]) for (const q of [[x0, x1, z0, z0 + .05], [x0, x1, z1 - .05, z1], [x0, x0 + .05, z0, z1], [x1 - .05, x1, z0, z1]]) B.box('trim', q[0], t - .07, q[2], q[1], t, q[3]);
  }
  wall('x', SZ1 - .1, SX0 - .1, 3.2, F[1], F[2] - .25, ['wall', 'wall'], [D(2.3, 3.12, F[1])]);
  stairs(0, false); stairs(1, true); stairs(2, true); B.box('wall', SX0 - .06, F[1] - .25, SZ1, SX0 + .02, F[1], SZ0);
  /* railing: attic */
  { const f = F[3], y = f + .95, R = (x0, z0, x1, z1) => { B.rod('rafter', [x0, y, z0], [x1, y, z1], .035, 8); const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .16); for (let i = 0; i <= n; i++) { const t = i / n; B.cyl('rafter', lerp(x0, x1, t), f, lerp(z0, z1, t), i % 6 ? .016 : .035, y, 6); } B.box(null, Math.min(x0, x1) - .04, f, Math.min(z0, z1) - .04, Math.max(x0, x1) + .04, y + .1, Math.max(z0, z1) + .04, { col: { thin: true } }); }; R(SX0 - .03, SZ1, SX0 - .03, SZ0 + .05); R(SX1 + .1, SZ1, SX1 + .1, SZ0 + .05); R(SX0 - .03, SZ0 + .05, SX1 + .1, SZ0 + .05); }
  /* attic shell: gable front/back, roof, rafters */
  const f = F[3], eave = f + .95, ridge = eave + 3.55, slope = 3.55 / 7, ry = x => ridge - Math.abs(x) * slope, WX = .85, W0 = f + .85, W1 = f + 2.45;
  for (const z of [5, -5]) for (const sd of [1, -1]) { // outer siding polygon + inner planks
    const out = (z > 0) === (sd > 0), m = out ? S : 'attic', zz = z + sd * .1, P = (x, y) => [x, y, zz], q = (...p) => B.quad(m, sd > 0 ? p : p.reverse(), (sd > 0 ? p : [...p]).map(v => [v[0] / M[m].userData.s, v[1] / M[m].userData.s]));
    const y0 = f - .25; if (z > 0) { for (const s of [1, -1]) { const a = [P(s * WX, y0), P(s * 7.1, y0), P(s * 7.1, ry(7.1)), P(s * WX, ry(WX))]; q(...(s > 0 ? a : a.reverse())); } q(P(-WX, y0), P(WX, y0), P(WX, W0), P(-WX, W0)); q(P(-WX, W1), P(WX, W1), P(WX, ry(WX)), P(0, ridge), P(-WX, ry(WX))); } else q(P(-7.1, y0), P(7.1, y0), P(7.1, ry(7.1)), P(0, ridge), P(-7.1, ry(7.1)));
  }
  trim('x', 5, .1, { a: -WX, b: WX, y0: W0, y1: W1, t: 'win' }, {}); 
  B.box(null, -7, f, 4.9, -WX, ridge, 5.1, { col: true }); B.box(null, WX, f, 4.9, 7, ridge, 5.1, { col: true }); B.box(null, -WX, f, 4.9, WX, W0, 5.1, { col: true }); B.box(null, -WX, W1, 4.9, WX, ridge, 5.1, { col: true }); B.box(null, -7, f, -5.1, 7, ridge, -4.9, { col: true });
  for (const s of [1, -1]) {
    const e = 7.55, oh = 5.45, a = [[0, ridge + .16, oh], [s * e, ry(e) + .16, oh], [s * e, ry(e) + .16, -oh], [0, ridge + .16, -oh]]; B.quad('shingle', s > 0 ? [a[1], a[2], a[3], a[0]] : [a[2], a[1], a[0], a[3]]);
    const i = [[0, ridge, oh], [s * e, ry(e), oh], [s * e, ry(e), -oh], [0, ridge, -oh]]; B.quad('attic', s > 0 ? [i[0], i[3], i[2], i[1]] : [i[3], i[0], i[1], i[2]]);
    for (const z of [oh, -oh]) { const b = [[0, ridge - .06, z], [s * e, ry(e) - .06, z], [s * e, ry(e) + .17, z], [0, ridge + .17, z]]; B.quad('trim', b, null, true); } B.box('trim', s > 0 ? e - .02 : -e - .1, ry(e) - .02, -oh, s > 0 ? e + .1 : -e + .02, ry(e) + .14, oh);
    B.box('attic', s * 6.95, f, -4.9, s * 7.05, eave + .1, 4.9); B.box(S, s * 7.05, f - .25, -5.1, s * 7.1, eave, 5.1); B.box(null, s * 6.1, f, -5, s * 7.1, ridge, 5, { col: true }); // knee wall
    for (let z = -4.8; z <= 4.81; z += 1.2) { const L = Math.hypot(7, 3.55), g = new THREE.BoxGeometry(L, .16, .07); g.userData.uv = 2; B.geo('rafter', g, s * 3.5, (ridge + eave) / 2 - .09, z, 0, 0, -s * Math.atan(slope)); if (s > 0) B.box('rafter', -2.6, ry(2.6) - .18, z - .035, 2.6, ry(2.6) - .04, z + .035); }
  }
  B.box('rafter', -.05, ridge - .26, -5, .05, ridge - .02, 5);
  B.box('brick', 4.6, F[1], -4.35, 5.6, ridge + 1.2, -3.45); B.box(null, 4.6, f, -4.35, 5.6, ridge, -3.45, { col: true }); B.box('cwall', 4.5, ridge + 1.2, -4.45, 5.7, ridge + 1.32, -3.35);
  /* foundation, porch, steps */
  B.box('brick', -7.14, -.2, 5.1, 7.14, .26, 5.14); B.box('brick', -7.14, -.2, -5.14, 7.14, .26, -5.1); B.box('brick', -7.14, -.2, -5.1, -7.1, .26, 5.1); B.box('brick', 7.1, -.2, -5.1, 7.14, .26, 5.1);
  B.box('trim', -2.4, .22, 5.1, 4.2, .3, 7.4, { rot: true }); B.box('brick', -2.35, 0, 5.12, 4.15, .22, 7.32); B.box(null, -2.4, 0, 5.1, 4.2, .3, 7.4, { col: { floor: true } }); B.box('conc', .4, 0, 7.4, 2, .15, 7.75, { col: { floor: true } });
  for (const x of [-2.2, .25, 2.15, 4]) { B.box('trim', x - .07, .3, 7.15, x + .07, 2.75, 7.29); B.box(null, x - .08, .3, 7.13, x + .08, 2.75, 7.3, { col: true }); } B.box('trim', -2.4, 2.7, 7.1, 4.2, 2.9, 7.34); B.quad('shingle', [[-2.6, 2.88, 7.6], [4.4, 2.88, 7.6], [4.4, 3.5, 5.1], [-2.6, 3.5, 5.1]]); B.quad('trim', [[4.4, 2.86, 7.6], [-2.6, 2.86, 7.6], [-2.6, 2.95, 5.1], [4.4, 2.95, 5.1]]);
  for (const [a, b] of [[-2.2, .25], [2.15, 4]]) { B.rod('trim', [a, 1.15, 7.22], [b, 1.15, 7.22], .035); for (let x = a + .12; x < b; x += .13) B.cyl('trim', x, .3, 7.22, .014, 1.15, 6); B.box(null, a, .3, 7.15, b, 1.2, 7.29, { col: { thin: true, fence: true } }); }
  B.box('conc', .5, 0, -6.4, 1.9, .3, -5.1, { col: { floor: true } }); B.box('conc', .5, 0, -6.75, 1.9, .15, -6.4, { col: { floor: true } });
  B.box('sidewalk', .5, 0, 7.75, 1.9, .03, 11.5);
  doorsHome(); furnish();
}
function doorsHome() {
  const f = F[1], g = F[2], d = G.D = {};
  d.front = door('x', 5, .75, 1.65, f, { mat: 'red', swing: -1 }); d.back = door('x', -5, .75, 1.65, f, { mat: 'trim', swing: 1 }); d.kitchen = door('z', .2, -4.4, -3.4, f, { mat: 'trim', swing: 1 }); d.dining = door('z', 3.3, 3, 3.9, f, { mat: 'trim', swing: -1 }); d.study = door('z', 3.3, -3.9, -3, f, { mat: 'trim', swing: -1 }); d.mid = door('x', 0, 4.6, 5.5, f, { mat: 'trim' }); d.base = door('x', SZ1 - .1, 2.3, 3.12, f, { mat: 'trim', swing: 1, flip: true });
  d.bed = door('z', .2, 2.4, 3.3, g, { mat: 'trim', swing: 1 }); d.bath = door('z', .2, -3.6, -2.7, g, { mat: 'trim', swing: 1 }); d.closet = door('x', 0, -5.6, -4.7, g, { mat: 'trim' }); d.cb = door('z', -3.4, -2.2, -1.3, g, { mat: 'trim', swing: 1 }); d.gran = door('z', 3.3, 3, 3.9, g, { mat: 'trim', swing: -1 }); d.store = door('z', 3.3, -3.9, -3, g, { mat: 'trim', swing: -1 }); d.up = door('x', 0, 4.6, 5.5, g, { mat: 'trim' });
}
const rbox = (w, h, d, r = .03, s = 3) => sdfMesh((x, y, z) => SD.box(x, y, z, w / 2, h / 2, d / 2, r), [-w / 2 - .03, -h / 2 - .03, -d / 2 - .03], [w / 2 + .03, h / 2 + .03, d / 2 + .03], Math.max(w, h, d) / (10 * s));
function picture(k, x, y, z, r) { put(k, x, y, z, r, { col: false }); }
function hideSpot(x, y, z, face, o) { // wardrobe / locker with slatted doors. face = yaw it opens toward
  const g = new THREE.Group(), w = o.w || 1.1, h = o.h || 2, d = .62, m = M[o.mat || 'woodDark'], bx = (x0, y0, z0, x1, y1, z1, mt = m) => { const q = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * (y1 - y0), u.getX(i) * Math.max(x1 - x0, z1 - z0)); const e = new THREE.Mesh(q, mt); e.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); e.castShadow = e.receiveShadow = true; g.add(e); };
  bx(-w / 2, 0, -d / 2, w / 2, h, -d / 2 + .03); bx(-w / 2, 0, -d / 2, -w / 2 + .04, h, d / 2); bx(w / 2 - .04, 0, -d / 2, w / 2, h, d / 2); bx(-w / 2 - .03, h, -d / 2 - .02, w / 2 + .03, h + .06, d / 2 + .04); bx(-w / 2, 0, -d / 2, w / 2, .08, d / 2);
  for (const s of [-1, 1]) { const a = s < 0 ? -w / 2 + .03 : .005, b = s < 0 ? -.005 : w / 2 - .03; bx(a, .08, d / 2 - .02, a + .06, h, d / 2 + .015); bx(b - .06, .08, d / 2 - .02, b, h, d / 2 + .015); for (const [q, r] of [[.08, .2], [1, 1.1], [h - .1, h]]) bx(a, q, d / 2 - .02, b, r, d / 2 + .015); bx(a, .2, d / 2 - .01, b, 1, d / 2 + .003); for (let y = 1.12; y < h - .12; y += .055) { bx(a + .06, y, d / 2 - .015, b - .06, y + .034, d / 2 + .008); } const k = new THREE.Mesh(new THREE.SphereGeometry(.02, 10, 8), M.brassM); k.position.set(s * .05, 1.05, d / 2 + .035); g.add(k); }
  bake(g); g.position.set(B.X(x), B.Y(y), B.Z(z)); g.rotation.y = face + (B.s < 0 ? Math.PI : 0); G.scene.add(g); g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g); addCol(bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z);
  const fw = V3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)), p = g.position.clone(), hs = { pos: p.clone().addScaledVector(fw, .1).setY(p.y), out: p.clone().addScaledVector(fw, .85).setY(p.y), yaw: g.rotation.y, g }; G.hides.push(hs);
  G.inter.push({ pos: p.clone().addScaledVector(fw, .3).setY(p.y + 1.1), r: 1.7, wide: true, label: () => 'Hide inside', on: () => !Player.hidden && Robot.active, use: () => Player.hide(hs) }); return hs;
}
function furnish() {
  const f = F[1], g = F[2], b = F[0], a = F[3];
  /* living room */
  put('sofa', -3.6, f, .25, 2, { top: .8 }); put('coffee', -3.6, f, 2.1, 0); put('armchair', -5.9, f, 2.2, 3.35); put('lounge', -1.2, f, 4.1, .6); put('cabinet', -3.5, f, 4.55, 0); put('side', -6.55, f, .2, 0); L('living', tableLamp(-6.55, f + .76, .2, { i: 7, r: 7.5 })); put('brass', -4.4, f + .68, 4.6, 0, { col: false }); put('books', -2.8, f + .68, 4.6, .1, { col: false }); put('plant', -3.6, f + .64, 2.1, 0, { col: false }); put('bigplant', -6.4, f, 4.4);
  { const tv = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, .64, .05), M.blackGloss); m.position.y = .4; m.castShadow = true; tv.add(m); const s = new THREE.Mesh(new THREE.BoxGeometry(.4, .06, .2), M.black); s.position.y = .05; tv.add(s); tv.position.set(B.X(-3.6), f + .68, B.Z(4.62)); G.scene.add(tv); }
  picture('frameL', -5.6, f + 1.55, -.37, 2); picture('frameP', -6.86, f + 1.3, 3.9, 3); picture('frameS', -.7, f + 1.5, -.37, 2);
  put('shelf', -.45, f, -.2, 2); put('books', -.45, f + 1.56, -.2, 2, { col: false });
  /* hall */
  put('bench', .52, f, .7, 3); picture('frameP', .32, f + 1.35, -1.2, 3); picture('frameS', .32, f + 1.5, .1, 3); put('side', .5, f, 4.55, 0); L('hall', tableLamp(.5, f + .76, 4.55, { i: 5, r: 6 }));
  picture('frameS', 1.3, g + 1.5, -4.88, 2); picture('frameL', .32, g + 1.5, -.9, 3); picture('frameP', .32, g + 1.4, 1.2, 3); put('side', .5, g, -4.5, 0); put('vase', .5, g + .76, -4.5, 0, { col: false }); L('up', tableLamp(.5, g + .001, -4.5, { i: .01, r: 1, on: false }));
  /* kitchen */
  const cab = (x0, z0, x1, z1, fx, fz) => { B.box('black', x0 + (fx > 0 ? 0 : .0), f, z0, x1, f + .1, z1); B.box('cabWhite', x0, f + .1, z0, x1, f + .88, z1); B.box('counter', x0 - (fx < 0 ? .03 : 0), f + .88, z0, x1 + (fx > 0 ? .03 : 0), f + .92, z1 + (fz > 0 ? .03 : 0)); B.box(null, x0, f, z0, x1, f + .92, z1, { col: true }); const n = Math.max(1, Math.round((fz ? x1 - x0 : z1 - z0) / .5)); for (let i = 0; i < n; i++) { if (fz) { const w = (x1 - x0) / n, u = x0 + i * w; B.box('cabWhite', u + .015, f + .12, z1, u + w - .015, f + .66, z1 + .018); B.box('cabWhite', u + .015, f + .68, z1, u + w - .015, f + .86, z1 + .018); B.rod('chrome', [u + w * .3, f + .77, z1 + .04], [u + w * .7, f + .77, z1 + .04], .006); B.rod('chrome', [u + w * .85, f + .4, z1 + .04], [u + w * .85, f + .6, z1 + .04], .006); } else { const w = (z1 - z0) / n, u = z0 + i * w; B.box('cabWhite', x1, f + .12, u + .015, x1 + .018, f + .66, u + w - .015); B.box('cabWhite', x1, f + .68, u + .015, x1 + .018, f + .86, u + w - .015); B.rod('chrome', [x1 + .04, f + .77, u + w * .3], [x1 + .04, f + .77, u + w * .7], .006); } } };
  cab(-6.2, -4.9, -1.9, -4.3, 0, 1); cab(-6.9, -4.9, -6.3, -1.9, 1, 0);
  for (const [x0, x1] of [[-6.2, -4.8], [-3, -1.9]]) { B.box('cabWhite', x0, f + 1.45, -4.9, x1, f + 2.2, -4.56); for (let i = 0; i < 2; i++) { const w = (x1 - x0) / 2, u = x0 + i * w; B.box('cabWhite', u + .015, f + 1.465, -4.56, u + w - .015, f + 2.185, -4.542); } }
  B.box('metalFix', -4.3, f + .921, -4.8, -3.6, f + .93, -4.4); B.box('blackGloss', -4.24, f + .925, -4.76, -3.66, f + .932, -4.44); B.rod('chrome', [-3.95, f + .92, -4.82], [-3.95, f + 1.2, -4.82], .014); B.rod('chrome', [-3.95, f + 1.2, -4.82], [-3.95, f + 1.18, -4.6], .012);
  B.geo('enamel', rbox(.78, 1.78, .7, .04), -1.3, f + .9, -4.5); B.box(null, -1.7, f, -4.88, -.9, f + 1.8, -4.12, { col: true }); B.box('black', -1.69, f + 1.2, -4.148, -.91, f + 1.21, -4.14); B.rod('chrome', [-1.62, f + .6, -4.1], [-1.62, f + 1.12, -4.1], .012); B.rod('chrome', [-1.62, f + 1.28, -4.1], [-1.62, f + 1.6, -4.1], .012);
  B.box('enamel', -6.9, f, -1.85, -6.25, f + .93, -1.1, { col: true }); B.box('blackGloss', -6.24, f + .25, -1.75, -6.235, f + .65, -1.2); B.rod('chrome', [-6.2, f + .72, -1.75], [-6.2, f + .72, -1.2], .01); for (const [x, z] of [[-6.7, -1.68], [-6.7, -1.28], [-6.42, -1.68], [-6.42, -1.28]]) B.cyl('black', x, f + .93, z, .08, f + .945, 16); B.box('metalFix', -6.9, f + 1.55, -1.85, -6.4, f + 1.68, -1.1);
  L('kitchen', bulbLamp(-6.62, f + 1.53, -1.48, { i: 4, r: 6, br: .03 }));
  put('table', -3, f, -2.3, 0, { s: 1.25 }); put('dchair', -3.95, f, -2.3, 3.1); put('dchair', -2.1, f, -2.2, .8); put('dchair', -3, f, -1.35, 2.1); put('plant', -3, f + .94, -2.3, 0, { col: false });
  /* dining (front right) */
  B.box('woodDark', 4.2, f + .7, 1.9, 6.2, f + .75, 3.2, { rot: false }); for (const [x, z] of [[4.3, 2], [6.1, 2], [4.3, 3.1], [6.1, 3.1]]) B.box('woodDark', x - .04, f, z - .04, x + .04, f + .7, z + .04); B.box(null, 4.2, f, 1.9, 6.2, f + .75, 3.2, { col: true });
  put('dchair', 4.7, f, 1.6, 2); put('dchair', 5.7, f, 1.55, 2.1); put('dchair', 4.7, f, 3.55, 0); put('dchair', 5.75, f, 3.5, -.1); put('brass', 5.2, f + .75, 2.5, 0, { col: false }); picture('frameS', 3.85, f + 1.5, .12, 2); put('stool', 6.5, f, 4.5, .5); L('dining', pendant(5.2, F[2] - .25, 2.5, { i: 7, r: 6, on: false }));
  /* study (back right) */
  put('steelshelf', 6.5, f, -.5, 0); put('steelshelf', 6.5, f, -4.55, 2); put('books', 6.5, f + 1.0, -4.6, 2, { col: false }); put('lounge', 6.1, f, -2.5, .9); B.box('floor2', 3.55, f + .72, -1.9, 4.2, f + .76, -.4); B.box('woodDark', 3.55, f, -1.9, 4.15, f + .72, -1.86); B.box('woodDark', 3.55, f, -.44, 4.15, f + .72, -.4); B.box(null, 3.5, f, -1.9, 4.2, f + .76, -.4, { col: true }); put('dchair', 4.5, f, -1.15, 1); L('study', tableLamp(3.8, f + .76, -1.6, { on: false, i: 6 })); put('books', 3.85, f + .76, -.8, 1, { col: false });
  hideSpot(4.05, f, -4.55, 0, { w: 1.1 });
  /* bedroom */
  bed(-5.6, g, 3.55); put('side', -6.65, g, 1.35, 0); G.bedLamp = L('bed', tableLamp(-6.65, g + .76, 1.35, { i: 6, r: 6.5 })); put('side', -4.35, g, 4.65, 0); put('books', -4.35, g + .76, 4.65, 0, { col: false, s: .6 }); put('armchair', -.75, g, 4.2, .5); hideSpot(-1.3, g, .45, 0, { w: 1.2, h: 2.05 }); put('cabinet', -3, g, .4, 2, { s: .8 }); put('frameS', -3, g + .55, .35, 2, { col: false, rx: 0 }); picture('frameL', -6.88, g + 1.45, 4.1, 3);
  /* closet & bathroom */
  put('steelshelf', -6.5, g, -4.4, 1); put('steelshelf', -6.5, g, -1.4, 1); cartons(-4.3, g, -4.3, 3, 11); B.geo('porcelain', sdfMesh((x, y, z) => { const o = SD.box(x, y, z, .38, .28, .82, .16), i = SD.box(x, y - .12, z, .3, .3, .73, .16); return SD.sub(o, i, .03); }, [-.45, -.32, -.9], [.45, .32, .9], .035), -2.9, g + .3, -3.9); B.box(null, -3.3, g, -4.8, -2.5, g + .58, -3.05, { col: true });
  B.geo('porcelain', sdfMesh((x, y, z) => { let d = SD.ell(x, y - .22, z - .1, .2, .22, .28); d = SD.un(d, SD.box(x, y - .1, z - .06, .1, .12, .18, .05), .08); d = SD.sub(d, SD.ell(x, y - .42, z - .12, .14, .16, .2), .02); return SD.un(d, SD.box(x, y - .55, z + .28, .22, .2, .09, .04), .03); }, [-.3, -.05, -.45], [.3, .8, .45], .025), -1.75, g, -4.4, 0, Math.PI, 0); B.box(null, -2.05, g, -4.9, -1.45, g + .75, -4.05, { col: true });
  B.geo('porcelain', sdfMesh((x, y, z) => SD.sub(SD.box(x, y, z, .28, .1, .22, .06), SD.ell(x, y - .1, z, .22, .13, .16), .01), [-.33, -.15, -.27], [.33, .15, .27], .025), -.7, g + .82, -4.62); B.cyl('porcelain', -.7, g, -4.65, .07, g + .75, 14, .05); B.box('glassDark', -1, g + 1.2, -4.9, -.4, g + 1.95, -4.88); B.box(null, -1, g, -4.9, -.4, g + .95, -4.35, { col: true });
  /* grandma's old room + storage */
  put('armchair', 6.2, g, 4.1, .5); put('cabinet', 5, g, .45, 2, { s: .75 }); put('vase', 5.4, g + .5, .4, 0, { col: false }); picture('frameP', 5.05, g + 1.3, .12, 2); picture('frameS', 6.86, g + 1.5, 4.2, 1); put('bench', 3.75, g, 1.2, 3); B.box('sheet', 4.2, g + .02, 2.2, 5.6, g + .5, 4.3); B.box(null, 4.2, g, 2.2, 5.6, g + .5, 4.3, { col: true }); L('gran', tableLamp(6.4, g + .001, 1.2, { on: false, i: .01, r: 1 }));
  put('steelshelf', 6.5, g, -4.5, 2); put('stool', 3.9, g, -.6, .3); cartons(6.1, g, -1.1, 4, 5); cartons(4.3, g, -4.4, 3, 9);
  /* basement */
  B.box('woodDark', -6.85, b + .84, 1, -6.1, b + .9, 3.4); for (const z of [1.05, 3.3]) for (const x of [-6.8, -6.2]) B.box('woodDark', x, b, z, x + .08, b + .84, z + .08); B.box('wood', -6.85, b + .25, 1, -6.15, b + .29, 3.4); B.box(null, -6.85, b, 1, -6.1, b + .9, 3.4, { col: true }); B.box('wood', -6.9, b + 1.15, 1, -6.87, b + 2, 3.4);
  for (let i = 0; i < 6; i++) { const z = 1.2 + i * .36; B.rod(i % 2 ? 'metalFix' : 'red', [-6.84, b + 1.5, z], [-6.84, b + 1.75, z], .013); B.box('metalDark', -6.86, b + 1.75, z - .03, -6.82, b + 1.82 + (i % 3) * .05, z + .03); }
  L('base', bulbLamp(-3, b + 2.3, 1.5, { i: 7, r: 7.5, flick: .25 })); B.rod('rubber', [-3, b + 2.34, 1.5], [-3, b + 2.65, 1.5], .008); L('base2', bulbLamp(1.2, b + 2.3, 3.3, { i: 5, r: 6 })); B.rod('rubber', [1.2, b + 2.34, 3.3], [1.2, b + 2.65, 3.3], .008);
  B.box('enamelDark', -6.6, b, -4.6, -5.4, b + 1.9, -3.6, { col: true }); B.box('black', -5.39, b + .4, -4.4, -5.38, b + .9, -3.8); for (let i = 0; i < 7; i++) B.box('metalDark', -5.385, b + 1.1 + i * .06, -4.4, -5.375, b + 1.13 + i * .06, -3.8); B.cyl('metalFix', -6, b + 1.9, -4.1, .16, b + 2.5, 16); B.rod('metalFix', [-6, b + 2.42, -4.1], [-1, b + 2.42, -4.1], .14, 14);
  B.cyl('enamel', -4.3, b + .1, -4.3, .3, b + 1.55, 24); B.box(null, -4.6, b, -4.6, -4, b + 1.6, -4, { col: true }); for (const x of [-4.4, -4.2]) B.rod('copper', [x, b + 1.55, -4.3], [x, b + 2.45, -4.3], .013); B.rod('copper', [-4.4, b + 2.45, -4.3], [-4.4, b + 2.45, 4.6], .013); B.rod('copper', [-4.2, b + 2.45, -4.3], [-4.2, b + 2.45, 4.6], .013);
  put('steelshelf', -.2, b, -4.5, 2); put('steelshelf', -.9, b, -4.5, 2); cartons(-2.6, b, -4.3, 4, 21); cartons(5.8, b, 4, 5, 31); cartons(6.1, b, -.6, 3, 33); put('stool', -5.4, b, 2.2, 1); hideSpot(5.2, b, -4.55, 0, { w: 1, mat: 'enamelDark', h: 1.95 }); hideSpot(-2.2, b, 4.55, Math.PI, { w: 1.1, mat: 'wood' }); put('planter', 3.9, b, 4.5, 0);
  B.box('enamelDark', -.5, b + 1.0, 4.82, .02, b + 1.75, 4.9); B.box('metalDark', -.47, b + 1.03, 4.8, -.01, b + 1.72, 4.82); G.breaker = V3(B.X(-.24), b + 1.4, B.Z(4.8)); for (let i = 0; i < 6; i++) for (const s of [0, 1]) B.box('black', -.4 + s * .2, b + 1.12 + i * .085, 4.785, -.25 + s * .2, b + 1.17 + i * .085, 4.8);
  /* attic: washing machine, junk */
  G.washer = washer(-4.4, a, -3.2); cartons(-5.3, a, 3.9, 5, 41); cartons(-3.6, a, 4.2, 3, 47); cartons(5.3, a, 3.8, 5, 43); cartons(3.2, a, -4.3, 3, 45); put('dchair', 4.6, a, .2, .7); put('frameP', -2.2, a, -4.75, 2.05, { col: false, rx: -.12 }); put('frameL', -1.2, a, -4.75, 1.95, { col: false, rx: -.12 }); put('cabinet', -.2, a, -4.6, 2, { s: .9 }); put('steelshelf', 1.7, a, -4.6, 2); put('stool', 1.55, a, 1.3, .7);
  L('attic', pendant(0, a + 3.55, -1.35, { i: 12, r: 9, flick: .1, len: 1.15 }));
  { const g = sdfMesh((x, y, z) => { let d = SD.box(x, y - .25, z, .34, .26, .34, .08); d = SD.un(d, SD.box(x, y - .65, z - .28, .32, .42, .08, .08), .16); const w = Math.sin(Math.atan2(x, z) * 11) * .025 * clamp(1 - y); return d - .03 + w; }, [-.55, 0, -.55], [.55, 1.25, .55], .045); B.geo('sheet', g, 4.3, a, 2.6, 0, -.8); B.box(null, 3.9, a, 2.2, 4.7, a + 1, 3, { col: true }); }
  atticJunk(a);
}
function L(n, l) { (G.lampBy = G.lampBy || {})[n] = l; return l; }
function pendant(x, y, z, o) { const m = put('lamp', x, y - 1.36 + (1.36 - (o.len || 1.36)), z, 0, { col: false }); const ly = y - (o.len || 1.36); m.position.y = B.Y(ly); m.updateMatrix(); m.updateMatrixWorld(true); const u = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), M.bulb); u.position.set(B.X(x), B.Y(ly + .06), B.Z(z)); G.scene.add(u); return lamp(x, ly - .06, z, { ...o, mesh: u }); }
function cartons(x, y, z, n, seed) { const r = RNG(seed); let h = 0, px = x, pz = z; for (let i = 0; i < n; i++) { const w = .4 + r() * .25, d = .35 + r() * .2, t = .28 + r() * .18; if (i && i % 3 === 0) { px += .6; h = 0; } const g = new THREE.BoxGeometry(w, t, d), a = (r() - .5) * .5; B.geo('box', g, px, y + h + t / 2, pz, 0, a); const s = new THREE.BoxGeometry(.05, t + .004, d + .004); B.geo('linen', s, px, y + h + t / 2, pz, 0, a); h += t; } const w2 = .33; B.box(null, x - w2, y, z - .28, px + w2, y + Math.max(h, n > 3 ? .9 : h), z + .28, { col: true }); }
function bed(x, y, z) { // head against the front wall
  const w = 1.55, l = 2.05, z0 = z - l / 2 - .2, z1 = z + l / 2 + .15; B.box('woodDark', x - w / 2 - .06, y, z1, x + w / 2 + .06, y + 1.1, z1 + .07); B.box('woodDark', x - w / 2 - .06, y, z0 - .06, x + w / 2 + .06, y + .5, z0); for (const s of [-1, 1]) B.box('woodDark', x + s * (w / 2 + .03) - .03, y + .15, z0, x + s * (w / 2 + .03) + .03, y + .34, z1);
  B.geo('linen', rbox(w, .26, l + .3, .06), x, y + .38, z);
  const g = sdfMesh((px, py, pz) => { const n = fbm(px * .2 + .5, pz * .2 + .5, 6, 3, 9) - .5, n2 = Math.sin(px * 7 + Math.sin(pz * 4) * 2) * .012; const drop = clamp((Math.abs(px) - .74) * 14); return SD.box(px, py + drop * .16, pz, .84, .075 + drop * .12, .8, .06) - n * .11 - n2; }, [-1, -.45, -.92], [1, .25, .92], .035); g.userData.uv = 1; B.geo('blanket', g, x, y + .6, z - .4);
  for (const s of [-1, 1]) B.geo('pillow', sdfMesh((px, py, pz) => SD.ell(px, py, pz, .36, .11, .24) - .02 * Math.sin(px * 9 + pz * 6), [-.42, -.16, -.3], [.42, .16, .3], .035), x + s * .38, y + .64, z + .82, -.2, s * .08, 0);
  B.box(null, x - w / 2 - .08, y, z0 - .06, x + w / 2 + .08, y + .6, z1 + .07, { col: true }); G.bedPos = V3(B.X(x), y, B.Z(z)); G.bedSide = V3(B.X(x + 1.35), y, B.Z(z - .3));
}
function washer(x, y, z) {
  const g = new THREE.Group(), add = (geo, m, px, py, pz, rx = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(px, py, pz); e.rotation.x = rx; e.castShadow = e.receiveShadow = true; g.add(e); return e; };
  add(rbox(.66, .86, .64, .025), M.enamel, 0, .46, 0); add(new THREE.BoxGeometry(.62, .11, .01), M.enamelDark, 0, .81, .322); add(new THREE.TorusGeometry(.19, .03, 12, 40), M.chrome, 0, .43, .325); const win = add(new THREE.SphereGeometry(.17, 24, 12, 0, 6.3, 0, 1.2), M.glass, 0, .43, .27, Math.PI / 2); const drum = new THREE.Group(); drum.position.set(0, .43, .26); g.add(drum);
  const back = new THREE.Mesh(new THREE.CircleGeometry(.18, 24), M.black); drum.add(back); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(.06 + i * .008, 8, 6), [M.wireR, M.pillow, M.wireB, M.white][i]); c.scale.set(1.3, .7, .5); c.position.set(Math.cos(i * 1.5) * .09, Math.sin(i * 1.5) * .09, .02); drum.add(c); }
  for (const s of [-.2, -.08]) add(new THREE.CylinderGeometry(.026, .028, .03, 16), M.chrome, s, .81, .335, Math.PI / 2); const led = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, .01), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .4, .2) })); led.position.set(.2, .81, .33); g.add(led);
  g.position.set(B.X(x), y, B.Z(z)); g.rotation.y = .7; G.scene.add(g); addCol(g.position.x - .4, y, g.position.z - .4, g.position.x + .4, y + .9, g.position.z + .4); B.rod('metalFix', [x - .25, y + .5, z - .4], [x - 1, y + .4, z - 1.5], .03);
  const p = g.position.clone(); G.tick.push(dt => { /* drum speed, shake and knocks come from the sound, so what you see is what you hear */ const w = Snd.washV, on = Snd.washOn, k = on ? Snd.washK || 0 : 0; Snd.washHit = damp(Snd.washHit || 0, 0, 13, dt); drum.rotation.z -= dt * 6.283 * (on ? (w === undefined ? .8 : w) : 0); const s = on ? .0008 + k * .0035 : 0, h = Snd.washHit * .011; g.position.set(p.x + Math.sin(G.time * 61) * s + h * .6, y + Math.abs(Math.sin(G.time * 43)) * s, p.z + Math.cos(G.time * 53) * s); g.rotation.z = h * 1.1; led.visible = on && G.time % 1 < .6; }); return p.clone().setY(y + .66); /* just high enough that its own cabinet does not muffle it */
}

/* ---------- neighbourhood ---------- */
function buildStreet() {
  const box = (...a) => B.box(...a); B.at(0, 0, 1, 'gnd');
  for (let x = WEST; x < EAST; x += 32) { const x1 = Math.min(EAST, x + 32); B.chunk = 'gnd' + x; B.box('asphalt', x, -.3, -4, x1, 0, 4); for (const s of [-1, 1]) { B.box('sidewalk', x, -.2, s * 4, x1, .12, s * 4.18); B.box('sidewalk', x, -.2, s * 5.6, x1, .1, s * 7.1); B.box('lineW', x, 0, s * 3.75, x1, .004, s * 3.85); }
    for (let q = x; q < x1; q += 1.5) for (const s of [-1, 1]) B.box('conc', q - .008, .1, s * 5.6, q + .008, .1015, s * 7.1); for (let q = x + 1; q < x1; q += 6) B.box('lineY', q, 0, -.07, q + 3, .004, .07); }
  /* lawn with the home footprint cut out so the basement stays open */
  const g = (x0, z0, x1, z1) => { for (let x = x0; x < x1 - .01; x += 33) B.box('grass', x, -.25, z0, Math.min(x + 33, x1), .05, z1); }; B.chunk = 'lawn'; const X0 = WEST - 30, X1 = EAST + 30;
  g(X0, 4.18, X1, 90); g(X0, -4.18, X1, -11.9); g(X0, -11.9, -7.1, -22.1); g(7.1, -11.9, X1, -22.1); g(X0, -22.1, X1, -90);
  addCol(WEST - 40, -1, -100, WEST, 30, 100); addCol(EAST, -1, -100, EAST + 40, 30, 100); addCol(-200, -1, 37, 260, 30, 60); addCol(-200, -1, -60, 260, 30, -37);
  const cols = ['siding1', 'siding2', 'siding3', 'siding4', 'siding5'], R = RNG(42);
  for (let i = LOTS.from; i <= LOTS.to; i++) for (const s of [1, -1]) { // s=1: north side like home
    const cx = i * LOT, cz = -17 * s; if (i === 0 && s === 1) { yard(cx, s, i, R, true); continue; } B.at(cx, cz, s, 'h' + i + s); neighbour(i === -3 && s === 1 ? 'sidingGran' : cols[Math.floor(R() * 5)], R, i === -3 && s === 1); yard(cx, s, i, R, false);
  }
  B.at(0, 0, 1, 'ends'); // road ends: barricade west, open country road + sign east
  for (const x of [WEST + 2]) { for (let z = -6; z < 6; z += 2.4) { B.box('white', x, .55, z, x + .06, .85, z + 2.1); B.box('red', x - .005, .55, z + .3, x + .065, .85, z + .7); B.box('red', x - .005, .55, z + 1.3, x + .065, .85, z + 1.7); B.box('metalDark', x, 0, z + .2, x + .06, .55, z + .28); B.box('metalDark', x, 0, z + 1.8, x + .06, .55, z + 1.88); } addCol(x, 0, -8, x + .1, 2, 8); }
  for (let i = -4; i <= 7; i++) for (const s of [1, -1]) if ((i + (s > 0 ? 0 : 1)) % 2 === 0) streetLamp(i * LOT + 10, s * 4.75, s);
  poles(); B.at(ESCAPE_X, 5.1, 1, 'sign'); B.cyl('metalFix', 0, 0, 0, .04, 2.4); { const t = draw(512, 256, (c, w, h) => { c.fillStyle = '#1d4a33'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ddd'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#e8e8e8'; c.font = 'bold 64px Arial'; c.textAlign = 'center'; c.fillText('LEAVING', w / 2, 105); c.fillText('MILL HOLLOW', w / 2, 190); }); const m = new THREE.Mesh(new THREE.BoxGeometry(.03, .9, 1.7), new THREE.MeshStandardMaterial({ map: t, roughness: .4 })); m.position.set(ESCAPE_X, 2.2, 5.1); G.scene.add(m); }
}
function neighbour(sd, R, gran) {
  const H = 5.9, D = 9.6, zf = D / 2, W = 13, x0 = -W / 2, x1 = W / 2; houseBoxes.push({ x0: Math.min(B.X(x0), B.X(x1)), x1: Math.max(B.X(x0), B.X(x1)), z0: Math.min(B.Z(-zf), B.Z(zf)), z1: Math.max(B.Z(-zf), B.Z(zf)) });
  B.box('brick', x0 - .03, 0, -zf - .03, x1 + .03, .45, zf + .03); B.box(sd, x0, .45, -zf, x1, H, zf); B.box(null, x0, 0, -zf, x1, H + 3, zf, { col: true });
  const alongX = R() < .5, rh = 2.6 + R() * .8, o = .5;
  if (alongX) { for (const s of [1, -1]) { const a = [[x0 - o, H - .25, s * (zf + o)], [x1 + o, H - .25, s * (zf + o)], [x1 + o, H + rh, 0], [x0 - o, H + rh, 0]]; B.quad('shingle', s > 0 ? a : [a[1], a[0], a[3], a[2]]); B.quad('trim', s > 0 ? [a[1], a[0], [x0 - o, H - .3, s * zf], [x1 + o, H - .3, s * zf]] : [a[0], a[1], [x1 + o, H - .3, s * zf], [x0 - o, H - .3, s * zf]]); B.box('trim', x0 - o, H - .4, s * (zf + o) - .03, x1 + o, H - .22, s * (zf + o) + .03); } for (const s of [1, -1]) { const x = s > 0 ? x1 : x0, p = [[x, H, s * zf], [x, H, -s * zf], [x, H + rh * .93, 0]]; B.quad(sd, p, p.map(v => [v[2] / 1.2, v[1] / 1.2])); } }
  else { for (const s of [1, -1]) { const a = [[s * (W / 2 + o), H - .25, zf + o], [s * (W / 2 + o), H - .25, -zf - o], [0, H + rh, -zf - o], [0, H + rh, zf + o]]; B.quad('shingle', s > 0 ? a : [a[1], a[0], a[3], a[2]]); B.box('trim', s * (W / 2 + o) - .04, H - .42, -zf - o, s * (W / 2 + o) + .04, H - .22, zf + o); for (const z of [zf + o, -zf - o]) B.quad('trim', [[s * (W / 2 + o), H - .42, z], [s * (W / 2 + o), H - .2, z], [0, H + rh + .03, z], [0, H + rh - .2, z]], null, true); } for (const s of [1, -1]) { const p = [[-s * W / 2, H, s * zf], [s * W / 2, H, s * zf], [0, H + rh * .95, s * zf]]; B.quad(sd, p, p.map(v => [v[0] / 1.2, v[1] / 1.2])); } }
  for (const x of [x0, x1]) for (const z of [-zf, zf]) B.box('trim', x - .07, .45, z - .07, x + .07, H, z + .07); B.box('trim', x0 - .02, 2.95, -zf - .02, x1 + .02, 3.1, zf + .02);
  const garage = R() < .75, gx = 3.7, dx = garage ? -1 + (R() - .5) : 0;
  const win = (x, y, w = 1.3, h = 1.4, z = zf, s = 1) => { const r = R(), m = gran ? (r < .15 ? 'winDim' : 'glassDark') : r < .1 ? 'winLit' : r < .24 ? 'winDim' : r < .28 ? 'winTV' : 'glassDark', zz = z + s * .02; B.quad(m, s > 0 ? [[x - w / 2, y, zz], [x + w / 2, y, zz], [x + w / 2, y + h, zz], [x - w / 2, y + h, zz]] : [[x + w / 2, y, zz], [x - w / 2, y, zz], [x - w / 2, y + h, zz], [x + w / 2, y + h, zz]], [[0, 0], [1, 0], [1, 1], [0, 1]]); const e = z + s * .06, f = (a, b, c, d) => B.box('trim', a, b, Math.min(z, e), c, d, Math.max(z, e)); f(x - w / 2 - .1, y - .1, x - w / 2, y + h + .1); f(x + w / 2, y - .1, x + w / 2 + .1, y + h + .1); f(x - w / 2, y + h, x + w / 2, y + h + .12); f(x - w / 2 - .14, y - .12, x + w / 2 + .14, y); f(x - .02, y, x + .02, y + h); f(x - w / 2, y + h / 2 - .02, x + w / 2, y + h / 2 + .02); };
  for (const x of [-4.8, -1.6, 1.6, 4.8]) { win(x, 3.8); win(x, 3.8, 1.3, 1.4, -zf, -1); win(x, 1.1, 1.3, 1.4, -zf, -1); } win(-4.6, 1.15, 1.6, 1.5); if (!garage) win(4.2, 1.15, 1.6, 1.5);
  B.box(gran ? 'woodDark' : ['red', 'wood', 'wireB', 'trim'][Math.floor(R() * 4)], dx - .47, .45, zf, dx + .47, 2.55, zf + .05); B.box('trim', dx - .6, .45, zf, dx - .47, 2.7, zf + .08); B.box('trim', dx + .47, .45, zf, dx + .6, 2.7, zf + .08); B.box('trim', dx - .6, 2.55, zf, dx + .6, 2.72, zf + .08); B.geo('brassM', new THREE.SphereGeometry(.035, 10, 8), dx + .38, 1.45, zf + .09);
  B.box('conc', dx - 1, 0, zf, dx + 1, .4, zf + 1.3, { col: { floor: true } }); B.box('conc', dx - .8, 0, zf + 1.3, dx + .8, .2, zf + 1.65, { col: { floor: true } }); if (gran) G.granDoor = V3(B.X(dx), .45, B.Z(zf + .2)); B.box('sidewalk', dx - .6, 0, zf + 1.65, dx + .6, .06, 9.95);
  if (garage) { B.box('trim', gx - 1.4, .05, zf, gx + 1.4, 2.6, zf + .04); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) B.box('cabWhite', gx - 1.32 + k * .67, .12 + i * .61, zf + .04, gx - .7 + k * .67, .66 + i * .61, zf + .055); B.box('sidewalk', gx - 1.6, 0, zf, gx + 1.6, .06, 12.85); if (R() < .6) car(gx, 7.6 + R() * 1.2, 0, R); }
  if (R() < .6) { const x = dx + .85, l = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), M.bulb); l.position.set(B.X(x), 2.3, B.Z(zf + .14)); G.scene.add(l); B.box('metalDark', x - .05, 2.36, zf, x + .05, 2.44, zf + .2); lamp(x, 2.25, zf + .5, { i: 5, r: 8, grid: false }); }
  B.box('brick', x1 - 2.6, H, -1.4, x1 - 1.9, H + rh + .7, -.7); B.cyl('metalFix', x0 - .1, .2, zf - .1, .04, H - .3, 8); B.box('metalFix', x0 - .5, .1, -1, x0 - .06, .85, 0);
}
function plankFence(ax, pos, a, b, h = 1.75) { // privacy fence, vaultable
  const n = Math.ceil((b - a) / .15), R = RNG(Math.round(pos * 31 + a * 7)); for (let i = 0; i < n; i++) { const u = a + i * .15, y = h - R() * .07, l = R() * .012; if (R() < .012) continue; ax === 'x' ? B.box('fence', u + .005, .04, pos - .011 + l, u + .143, y, pos + .011 + l) : B.box('fence', pos - .011 + l, .04, u + .005, pos + .011 + l, y, u + .143); }
  for (const y of [.35, h - .4]) ax === 'x' ? B.box('fence', a, y, pos + .011, b, y + .08, pos + .05) : B.box('fence', pos + .011, y, a, pos + .05, y + .08, b); for (let u = a; u <= b + .1; u += 2.4) ax === 'x' ? B.box('fence', u - .05, 0, pos + .02, u + .05, h + .08, pos + .12) : B.box('fence', pos + .02, 0, u - .05, pos + .12, h + .08, u + .05);
  ax === 'x' ? B.box(null, a, 0, pos - .06, b, h, pos + .06, { col: { fence: true } }) : B.box(null, pos - .06, 0, a, pos + .06, h, b, { col: { fence: true } });
}
function picketFence(ax, pos, a, b) {
  const h = .95; for (let u = a; u < b; u += .14) ax === 'x' ? B.box('picket', u, .06, pos - .01, u + .075, h, pos + .01) : B.box('picket', pos - .01, .06, u, pos + .01, h, u + .075); for (const y of [.25, .7]) ax === 'x' ? B.box('picket', a, y, pos + .01, b, y + .07, pos + .04) : B.box('picket', pos + .01, y, a, pos + .04, y + .07, b);
  ax === 'x' ? B.box(null, a, 0, pos - .05, b, h, pos + .05, { col: { fence: true, thin: true } }) : B.box(null, pos - .05, 0, a, pos + .05, h, b, { col: { fence: true, thin: true } });
}
function yard(cx, s, i, R, home) {
  B.at(cx, -17 * s, s, 'y' + i + s); const L = -13, Rr = 13; plankFence('x', -18.6, L, Rr); if (i < LOTS.to || s < 0) plankFence('z', Rr, -18.6, 4.4); plankFence('x', 4.4, L, home ? -7.1 : -6.5); plankFence('x', 4.4, home ? 7.1 : 6.5, Rr);
  if (R() < .55 && !home) picketFence('z', Rr, 5, 9.7); if (R() < .4 && !home) { picketFence('x', 9.75, -12.8, -2.2); }
  if (home) { picketFence('x', 9.75, -12.8, .1); picketFence('x', 9.75, 2.3, 12.8); car(9.8, 6.8, 0, R); B.box('sidewalk', 8.2, 0, 4.4, 11.4, .055, 12.85); }
  /* mailbox, bins */
  B.box('wood', -2.05, 0, 11.75, -1.95, 1.05, 11.85); { const g = new THREE.CapsuleGeometry(.1, .28, 4, 12); B.geo('metalDark', g, -2, 1.16, 11.8, Math.PI / 2, 0, 0); } B.box(null, -2.1, 0, 11.6, -1.9, 1.3, 12, { col: { thin: true } });
  if (R() < .6) for (const k of [0, 1]) { const x = -6.9 - k * .72 - (home ? .8 : .3), z = 3.4; B.cyl(k ? 'enamelDark' : 'metalDark', x, 0, z, .26, .95, 16, .31); B.cyl(k ? 'enamelDark' : 'metalDark', x, .95, z, .33, 1.0, 16, .28); B.box(null, x - .3, 0, z - .3, x + .3, 1, z + .3, { col: true }); }
  /* back garden */
  const k = Math.floor(R() * 4); if (home || k === 0) shed(-9.4, -15.6); if (home || k === 1) put('patio', 3, 0.05, -10.5, R() * 4, {}); if (k === 2) { B.cyl('enamelDark', 2, 0, -12, 1.9, .75, 32); B.box(null, .1, 0, -13.9, 3.9, .75, -10.1, { col: true }); } if (k === 3) swing(1, -12);
  for (const x of [-4.4, home ? 3.6 : 1.4]) if (R() < .75 || home) { const w = 1.3 + R(), g = sdfMesh((a, b, c) => SD.ell(a, b, c, w, .62, .5) - (fbm(a * .3 + .5, b * .3 + c * .3 + .5, 12, 3, 4) - .5) * .5, [-w - .3, -.2, -.8], [w + .3, .95, .8], G.lite ? .15 : .115); B.geo('hedge', g, x, 0, home ? 6.4 : 5.6 + .2); }
  G.treeSpots.push([B.X(-10 + R() * 1.5), B.Z(7 + R() * 1.5), R], [B.X(10 - R()), B.Z(-13 - R() * 3), R], [B.X(-5 + R() * 4), B.Z(-15.5), R]); if (R() < .5 && !home) G.treeSpots.push([B.X(-7 + R() * 2), B.Z(8), R]);
}
function shed(x, z) { B.box('fence', x - 1.3, 0, z - 1, x + 1.3, 2.1, z + 1); B.box(null, x - 1.3, 0, z - 1, x + 1.3, 2.6, z + 1, { col: true }); for (const s of [1, -1]) { const a = [[x - 1.5, 2.05, z + s * 1.2], [x + 1.5, 2.05, z + s * 1.2], [x + 1.5, 2.8, z], [x - 1.5, 2.8, z]]; B.quad('shingle', s > 0 ? a : [a[1], a[0], a[3], a[2]]); } for (const s of [1, -1]) { const p = [[x + s * 1.3, 2.05, z + s * 1], [x + s * 1.3, 2.05, z - s * 1], [x + s * 1.3, 2.72, z]]; B.quad('fence', p); } hideSpot(x + .1, .05, z + 1.33, 0, { w: 1.2, mat: 'fence', h: 1.95 }); }
function swing(x, z) { for (const s of [-1, 1]) for (const t of [-1, 1]) B.rod('red', [x + s * 1.5, 0, z + t * .8], [x + s * 1.4, 2.1, z], .03); B.rod('red', [x - 1.4, 2.1, z], [x + 1.4, 2.1, z], .03); for (const s of [-.6, .6]) { for (const t of [-.2, .2]) B.rod('metalDark', [x + s + t, 2.1, z], [x + s + t, .5, z], .006, 5); B.box('black', x + s - .24, .47, z - .1, x + s + .24, .5, z + .1); } }
function streetLamp(x, z, s) { B.at(0, 0, 1, 'lamps'); B.cyl('metalDark', x, 0, z, .11, .5, 12, .08); B.cyl('metalDark', x, .5, z, .07, 6.4, 12, .05); B.rod('metalDark', [x, 6.3, z], [x, 6.75, z - s * 1.6], .04); B.box('metalDark', x - .16, 6.7, z - s * 1.4, x + .16, 6.84, z - s * 2.2); B.box('lampHead', x - .11, 6.68, z - s * 1.5, x + .11, 6.702, z - s * 2.1); addCol(x - .1, 0, z - .1, x + .1, 6, z + .1); G.street = G.street || []; G.street.push(V3(x, 6.6, z - s * 1.8)); }
function poles() { B.at(0, 0, 1, 'poles'); let prev; for (let x = WEST + 6; x < EAST; x += 32) { const z = 7.6; B.cyl('bark', x, 0, z, .15, 8.6, 10, .11); B.box('rafter', x - .06, 7.9, z - 1.1, x + .06, 8.05, z + 1.1); addCol(x - .15, 0, z - .15, x + .15, 8, z + .15); B.cyl('metalFix', x + .3, 6.4, z, .2, 7.2, 14); for (const o of [-1, -.35, .35, 1]) B.cyl('porcelain', x, 8.05, z + o, .035, 8.18, 8); if (prev !== undefined) for (const o of [-1, -.35, .35, 1]) { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push(V3(lerp(prev, x, t), 8.18 - Math.sin(t * Math.PI) * .75, z + o)); } B.geo('rubber', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 12, .012, 4)); } prev = x; } }
const carBody = {};
function car(x, z, yaw, R) {
  const c = Math.floor(R() * 5), key = 'car' + c; if (!M[key]) { M[key] = patch(new THREE.MeshStandardMaterial({ color: [0x3b0d0d, 0x15202e, 0x9a9c9e, 0x101112, 0x4a5240][c], metalness: .55, roughness: .28 }), { grime: .5 }); M[key].userData.s = 1; }
  if (!carBody.g) {
    const pr = (pts, w, bev) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? (p.length > 2 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1])) : s.moveTo(p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return g; };
    carBody.g = pr([[-2.1, .42], [-2.16, .62, -2.18, .5], [-2.05, .86, -2.14, .84], [-1.0, .98, -1.6, .95], [1.45, .99], [2.1, .92, 1.9, .97], [2.16, .55, 2.2, .75], [2.1, .32], [1.72, .3], [1.32, .66, 1.68, .66], [.92, .3, .96, .66], [-.95, .3], [-1.35, .66, -.98, .66], [-1.75, .3, -1.7, .66], [-2.1, .32]], 1.72, .07);
    carBody.t = pr([[-1.0, .97], [-.32, 1.4, -.7, 1.3], [.75, 1.42, .2, 1.46], [1.55, .98, 1.25, 1.25]], 1.48, .1); carBody.gl = pr([[-.88, 1.0], [-.3, 1.345, -.62, 1.27], [.72, 1.365, .2, 1.4], [1.4, 1.0, 1.15, 1.23]], 1.53, .08);
  }
  B.geo(key, carBody.g, x, 0.03, z, 0, yaw); B.geo(key, carBody.t, x, 0.03, z, 0, yaw); B.geo('glassDark', carBody.gl, x, 0.03, z, 0, yaw); const w = new THREE.CylinderGeometry(.31, .31, .2, 24); w.rotateZ(Math.PI / 2); const r = new THREE.CylinderGeometry(.19, .19, .21, 10); r.rotateZ(Math.PI / 2); const C = Math.cos(yaw), S = Math.sin(yaw);
  const P = (a, b) => [x + a * C + b * S, z - a * S + b * C]; for (const a of [-.76, .76]) for (const b of [-1.35, 1.32]) { const [px, pz] = P(a, b); B.geo('black', w, px, .33, pz, 0, yaw); B.geo('metalFix', r, px, .33, pz, 0, yaw); } for (const a of [-.62, .62]) { let [px, pz] = P(a, -2.13); B.geo('porcelain', new THREE.BoxGeometry(.34, .13, .08), px, .72, pz, 0, yaw); [px, pz] = P(a, 2.13); B.geo('red', new THREE.BoxGeometry(.34, .13, .08), px, .78, pz, 0, yaw); }
  { const [px, pz] = P(0, -2.16); B.geo('black', new THREE.BoxGeometry(.75, .14, .06), px, .64, pz, 0, yaw); } const e = Math.abs(S) > .7; B.box(null, x - (e ? 2.1 : .85), 0, z - (e ? .85 : 2.1), x + (e ? 2.1 : .85), 1.35, z + (e ? .85 : 2.1), { col: true });
}

/* trees: two procedural variants, instanced */
function makeTree(seed, bare, lo) {
  const R = RNG(seed), wood = [], leaves = [], up = V3(0, 1, 0); const grow = (p, d, len, r, n) => {
    const q = p.clone().addScaledVector(d, len), g = new THREE.CylinderGeometry(r * .68, r, len, lo ? (n > 2 ? 5 : 3) : n > 3 ? 7 : 4, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)); g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); if (!lo || n > 0) wood.push(g); // far away the last twigs are thinner than a pixel
    if (n <= 0 || (n <= 1 && !bare)) { if (!bare) for (let i = 0; i < 2; i++) { const s = .9 + R() * .7, l = new THREE.PlaneGeometry(s, s); l.rotateX(R() * 6); l.rotateY(R() * 6); l.translate(q.x + R() * .5 - .25, q.y + R() * .4, q.z + R() * .5 - .25); leaves.push(l); } if (n <= 0) return; }
    const k = n > 3 ? 3 : 2 + (R() < .5 ? 1 : 0); for (let i = 0; i < k; i++) { const e = V3(R() - .5, R() * .5 + .1, R() - .5).normalize(), nd = d.clone().multiplyScalar(.95).addScaledVector(e, .75).normalize(); grow(q, nd, len * (.62 + R() * .22), r * .62, n - 1); } };
  grow(V3(), V3(.03, 1, .02).normalize(), 2.3, .19, bare ? 5 : 4); return { w: THREE.mergeGeometries(wood), l: leaves.length ? THREE.mergeGeometries(leaves) : null };
}
function plantTrees(low) {
  const lt = draw(256, 256, (c, w) => { const R = RNG(3); for (let i = 0; i < 230; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * w * .43, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, s = 7 + R() * 9; c.save(); c.translate(x, y); c.rotate(R() * 6.3); const g = 40 + R() * 60; c.fillStyle = `rgb(${g * (.75 + R() * .5)},${g},${g * .35})`; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .55, s, 0); c.quadraticCurveTo(0, s * .55, -s, 0); c.fill(); c.strokeStyle = 'rgba(20,30,5,.5)'; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); c.restore(); } });
  const leafM = new THREE.MeshStandardMaterial({ map: lt, alphaTest: .4, side: 2, roughness: .85, color: 0xa8a890 }), R = RNG(77), spots = [...G.treeSpots]; for (let x = WEST - 20; x < EAST + 24; x += low ? 9 : 5.5) for (const s of [1, -1]) spots.push([x + R() * 4, s * (39 + R() * 9), 0, 1]);
  for (const z of [-30, -22, -13, 13, 22, 30]) spots.push([EAST + 6 + R() * 8, z, 0, 1], [WEST - 8 - R() * 8, z, 0, 1]);
  const V = [[5, false], [19, false], [31, true]].map(a => ({ ...makeTree(...a), lo: makeTree(...a, true).w })), by = [[], [], []]; for (const p of spots) by[p[3] ? Math.floor(R() * 3) : Math.floor(R() * 2.5)].push(p); const o = new THREE.Object3D();
  /* one group per stretch of street, so trees out of view cost nothing */
  const cells = []; by.forEach((l, i) => { const c = new Map(); for (const p of l) { const k = G.mini ? Math.floor(p[0] / 90) + (p[1] > 0 ? 'a' : 'b') : Math.floor(p[0] / 36) + (p[1] > 0 ? 'a' : 'b') + (p[3] || 0); if (!c.has(k)) c.set(k, []); c.get(k).push(p); } for (const l of c.values()) cells.push([V[i], l]); });
  cells.forEach(([t, l]) => { const n = l.length, a = new THREE.InstancedMesh(t.w, M.bark, n), b = t.l && new THREE.InstancedMesh(t.l, leafM, n); l.forEach((p, k) => { o.position.set(p[0], 0, p[1]); o.rotation.y = R() * 6.3; o.scale.setScalar((p[3] ? 1.35 : .95) * (.85 + R() * .4)); o.updateMatrix(); a.setMatrixAt(k, o.matrix); b && b.setMatrixAt(k, o.matrix); if (!p[3]) addCol(p[0] - .17, 0, p[1] - .17, p[0] + .17, 3, p[1] + .17); }); if (low || l[0][3]) a.geometry = t.lo; else a.userData.lod = [t.w, t.lo]; for (const m of [a, b]) if (m) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.scene.add(m); } });
}
/* grass blades that follow the camera, hidden on roads, paths and houses */
function grassField(n) {
  const g = new THREE.BufferGeometry(), P = [], N = [], U = [], I = [], R = RNG(9), SZ = 26; for (let i = 0; i < n; i++) { const x = R() * SZ, z = R() * SZ, a = R() * 6.28, h = .07 + R() * R() * .16, w = .012 + R() * .012, lx = (R() - .5) * .1, lz = (R() - .5) * .1, k = P.length / 3; P.push(-w * Math.cos(a), 0, -w * Math.sin(a), w * Math.cos(a), 0, w * Math.sin(a), lx, h, lz); for (let j = 0; j < 3; j++) { N.push(0, 1, 0); U.push(x, z); } I.push(k, k + 1, k + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.MeshStandardMaterial({ color: 0x3d5226, roughness: .9, side: 2 }), un = { uC: { value: V3() }, uT: { value: 0 }, uB: { value: houseBoxes.map(b => new THREE.Vector4(b.x0, b.z0, b.x1, b.z1)) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uC; uniform float uT; uniform vec4 uB[${houseBoxes.length}]; varying float vH;`).replace('#include <begin_vertex>', `vec3 transformed=position; vH=position.y*6.; vec2 c=uC.xz-${(SZ / 2).toFixed(1)}; vec2 w=c+mod(uv-c,${SZ.toFixed(1)}); float k=1.;
      if(abs(w.y)<4.2||(abs(w.y)>5.6&&abs(w.y)<7.15)) k=0.; for(int i=0;i<${houseBoxes.length};i++){ vec4 b=uB[i]; if(w.x>b.x&&w.x<b.z&&w.y>b.y&&w.y<b.w) k=0.; }
      float lx=mod(w.x+13.,26.)-13.; float sg=w.y<0.?1.:-1.; lx*=sg; float az=17.-abs(w.y); bool hm=abs(w.x)<13.&&w.y<0.; if(!hm&&lx>2.05&&lx<5.35&&az>4.7) k=0.; if(!hm&&lx>-2.2&&lx<-.2&&az>4.7) k*=.0; if(hm&&((lx>.45&&lx<1.95&&az>5.)||(lx>8.1&&lx<11.5&&az>4.3)||(lx>-2.5&&lx<4.3&&az>5.&&az<7.8))) k=0.;
      k*=1.-smoothstep(9.,12.8,length(w-uC.xz)); transformed*=k; transformed.x+=sin(uT*1.7+w.x*.7+w.y*.4)*position.y*.18; transformed+=vec3(w.x,.05,w.y);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=.35+vH;'); };
  const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.receiveShadow = true; G.scene.add(e); G.grass = e; G.tick.push(() => { un.uC.value.copy(G.cam.position); un.uT.value = G.time; e.visible = levelOf(G.cam.position.y) !== 0; });
}
async function buildWorld(progress, low) { G.treeSpots = []; G.portals = []; if (G.mini) G.coarse = 1.55; buildHome(); progress(.8); await nextFrame(); buildStreet(); G.coarse = 1; progress(.86); await nextFrame(); B.finish(G.scene); plantTrees(low); grassField(G.mini ? 4500 : low ? 9000 : 26000); progress(.9); await nextFrame(); }
