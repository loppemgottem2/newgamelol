'use strict';
/* Draw only what can be seen. The house is four floors joined by stairwells; floors and street are joined by the
   windows and outside doors. Each frame starts in the camera's space and follows those openings, narrowing the view
   at every step, so a thing is drawn only if some chain of openings shows it. Outdoors, houses hide what is behind them. */
const OUT = 4, SHELL = 5; // spaces 0-3 are the floors; SHELL is outer walls, roof and porch
const floorOf = y => y < F[1] - .1 ? 0 : y < F[2] - .1 ? 1 : y < F[3] - .1 ? 2 : 3;

/* the merged house meshes are cut up by floor, the attic clutter by height */
function splitHome(b) {
  for (const [k, q] of [...b]) {
    const [mat, ch] = k.split('|'); const at = /^attic(-fine)?$/.exec(ch); if (ch !== 'home' && !at) continue; b.delete(k); const slab = mat === 'ceil' || mat === 'rafter', map = {};
    for (let i = 0; i < q.i.length; i += 3) {
      const t = [q.i[i], q.i[i + 1], q.i[i + 2]], ax = n => t.map(v => q.p[v * 3 + n]), X = ax(0), Y = ax(1), Z = ax(2), av = a => (a[0] + a[1] + a[2]) / 3, x = av(X) - HOME.x, y = av(Y), z = av(Z) - HOME.z;
      const s = at ? (Math.max(...Y) < F[3] + .75 ? 'L' : 'H') : mat === 'shingle' || /^siding/.test(mat) || Math.abs(x) > 6.85 || Math.abs(z) > 4.85 || y > 9.9 || Math.max(...Y) - Math.min(...Y) > 3.6 ? SHELL : floorOf(slab ? y - .08 : y);
      const nk = mat + (at ? '|attic' + s + (at[1] || '') : '|home' + s); let e = b.get(nk); if (!e) { b.set(nk, e = { mat, p: [], n: [], u: [], i: [] }); } const m = map[s] = map[s] || new Map();
      for (const v of t) { let j = m.get(v); if (j === undefined) { m.set(v, j = e.p.length / 3); e.p.push(q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2]); e.n.push(q.n[v * 3], q.n[v * 3 + 1], q.n[v * 3 + 2]); e.u.push(q.u[v * 2], q.u[v * 2 + 1]); } e.i.push(j); }
    }
  }
}

const C8 = new Float64Array(24), grow = (r, x, y) => { if (x < r[0]) r[0] = x; if (x > r[2]) r[2] = x; if (y < r[1]) r[1] = y; if (y > r[3]) r[3] = y; };

const Cull = {
  on: true, items: [], hid: [], rects: [[], [], [], [], []], out: true, m: new THREE.Matrix4(), v: new THREE.Vector4(), r: [0, 0, 0, 0],
  /* everything that was built with the world; things added later (people, effects) are always drawn */
  init() {
    const by = new Map(), box = new THREE.Box3();
    for (const o of G.scene.children) {
      if (o === G.grass || o === FX.skyM || o.isLight || o.isPoints || o.isLine || o.isLineSegments) continue; let mesh = false; o.traverse(c => { if (c.isMesh) mesh = true; }); if (!mesh || o.renderOrder === 999) continue;
      o.updateMatrixWorld(true); box.makeEmpty().expandByObject(o); if (box.isEmpty()) continue; const door = G.doors.some(d => d.g === o); if (!o.isMesh) box.expandByScalar(door ? .95 : .12);
      const ch = o.isMesh && o.name.includes('|') ? o.name.split('|')[1].replace('-fine', '') : null, c = box.getCenter(V3()), h = ch && /^home(\d)$/.exec(ch); let z;
      if (h) z = +h[1]; else if (/^attic/.test(ch)) z = 3; /* floor mess and the rest apart: from the street only the upper part shows */ else if (inHome(c.x, c.z, -.1) && c.y > F[0] - .3 && c.y < 10) z = !door && box.max.y - box.min.y > 3.6 ? SHELL : floorOf(c.y); else z = inHome(c.x, c.z, 1.2) ? SHELL : OUT;
      const k = ch && !h ? ch : null; let e = k && by.get(k); if (!e) { e = { z, h: !!h, o: [], m: [], b: new THREE.Box3(), vis: true, d: 0 }; this.items.push(e); if (k) by.set(k, e); }
      e.o.push(o); e.b.union(box); o.traverse(c => { if (!c.isMesh || Array.isArray(c.material)) return; if (c.material.isMeshBasicMaterial) e.glow = true; /* lights show from far away */ if (!c.material.transparent) e.m.push(c); });
    }
    for (const e of this.items) { e.c = e.b.getCenter(V3()); e.rad = e.b.getSize(V3()).length() / 2; }
    const well = l => new THREE.Box3(V3(HOME.x + SX0 - .1, F[l] - .3, HOME.z + SZ1 - .1), V3(HOME.x + SX1 + .2, F[l] + .05, HOME.z + SZ0 + .1));
    this.links = [1, 2, 3].map(l => ({ a: l - 1, b: l, box: well(l) })); for (const b of G.portals) this.links.push({ a: floorOf((b.min.y + b.max.y) / 2), b: OUT, box: b });
    for (const d of [G.D.front, G.D.back]) this.links.push({ a: 1, b: OUT, door: d, box: new THREE.Box3(V3(d.pos.x - .55, F[1] - .05, d.pos.z - .2), V3(d.pos.x + .55, F[1] + 2.2, d.pos.z + .2)) });
    this.walls = houseBoxes.filter(b => !(b.x0 < HOME.x && b.x1 > HOME.x && b.z0 < HOME.z && b.z1 > HOME.z)).map(b => new THREE.Box3(V3(b.x0 + .3, -.5, b.z0 + .3), V3(b.x1 - .3, 5.2, b.z1 - .3)));
  },
  /* screen rectangle of a box in r (-1..1), or false when it is behind the camera */
  project(b, r) {
    const v = this.v; r[0] = r[1] = 1e9; r[2] = r[3] = -1e9; let n = 0;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z, 1).applyMatrix4(this.m); const k = i * 3; C8[k] = v.x; C8[k + 1] = v.y; C8[k + 2] = v.w; if (v.w < .05) { n++; continue; } grow(r, v.x / v.w, v.y / v.w); }
    if (n === 8) return false; /* partly behind: cut its edges just in front of the eye */ if (n) for (let i = 0; i < 8; i++) for (let a = 1; a < 8; a <<= 1) { if (i & a) continue; const p = i * 3, q = (i | a) * 3, w = C8[p + 2], u = C8[q + 2]; if (w < .05 === u < .05) continue; const t = (.05 - w) / (u - w); grow(r, (C8[p] + (C8[q] - C8[p]) * t) / .05, (C8[p + 1] + (C8[q + 1] - C8[p + 1]) * t) / .05); } return r[0] < 1 && r[2] > -1 && r[1] < 1 && r[3] > -1;
  },
  walk(s, r, from, depth) {
    this.rects[s].push(r); if (s === OUT && from !== undefined || depth > 4) return; const c = G.cam.position;
    for (const l of this.links) {
      const t = l.a === s ? l.b : l.b === s ? l.a : -1; if (t < 0 || t === from || l.door && !l.door.open && l.door.ang < .01) continue;
      if (s === OUT && l.box.distanceToPoint(c) > 34) continue; // too far to make out anything through a window
      if (from === OUT && l.box.distanceToPoint(c) > 10) continue; // in through a window and up or down a stairwell
      let q = [-1, -1, 1, 1]; if (l.box.distanceToPoint(c) > .45) { if (!this.project(l.box, q)) continue; } q = [Math.max(q[0] - .01, r[0]), Math.max(q[1] - .01, r[1]), Math.min(q[2] + .01, r[2]), Math.min(q[3] + .01, r[3])]; if (q[0] < q[2] && q[1] < q[3]) this.walk(t, q, s, depth + 1);
    }
  },
  /* wholly behind a house? what a box hides is convex, so checking the corners is enough */
  behind(b) {
    const c = G.cam.position;
    for (const w of this.near) { let all = true; for (let i = 0; i < 8 && all; i++) { const x = i & 1 ? b.max.x : b.min.x, y = i & 2 ? b.max.y : b.min.y, z = i & 4 ? b.max.z : b.min.z; let t0 = 0, t1 = 1; for (let a = 0; a < 3; a++) { const o = a ? a > 1 ? c.z : c.y : c.x, d = (a ? a > 1 ? z : y : x) - o, lo = a ? a > 1 ? w.min.z : w.min.y : w.min.x, hi = a ? a > 1 ? w.max.z : w.max.y : w.max.x; if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t0 = 2; continue; } const p = (lo - o) / d, q = (hi - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 > t1) all = false; } if (all) return true; }
    return false;
  },
  sees(z, b) { if (!this.project(b, this.r)) return false; const r = this.r; if (z === SHELL) return true; for (const q of this.rects[z]) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) return true; return false; },
  hide(o) { if (o.visible) { o.visible = false; this.hid.push(o); } },
  begin() {
    if (!this.on || !this.links) return; const c = G.cam.position; G.cam.updateMatrixWorld(); this.m.multiplyMatrices(G.cam.projectionMatrix, G.cam.matrixWorldInverse.copy(G.cam.matrixWorld).invert());
    const s = inHome(c.x, c.z) && c.y < F[3] + 4.5 - Math.abs(c.x - HOME.x) * .507 /* under the roof */ ? floorOf(c.y - .3) : OUT; for (const r of this.rects) r.length = 0; this.walk(s, [-1, -1, 1, 1], undefined, 0); this.out = this.rects[OUT].length > 0; if (s !== this.at) { this.at = s; FX.moon.shadow.needsUpdate = true; }
    this.near = this.out ? this.walls.filter(w => { w.d = w.distanceToPoint(c); return w.d > .1 && w.d < 60; }).sort((a, b) => a.d - b.d).slice(0, 7) : [];
    for (const e of this.items) {
      const d = e.b.distanceToPoint(c); let v = this.sees(e.z, e.b); if (v && !e.glow && s === OUT && e.z < 4 && d > 6 && e.rad / d < .035) v = false; /* small things deep in the house */ if (v && e.z === OUT) { if (!e.glow && d > 25 && e.rad / d < .007) v = false; else if (d > 4 && this.behind(e.b)) v = false; }
      e.vis = v; e.far = d; if (!v) { for (const o of e.o) this.hide(o); continue; }
      const k = 1 + Math.min(60, Math.floor(Math.sqrt(c.distanceTo(e.c) + e.rad * .8) * 5)); if (k !== e.k) { e.k = k; for (const m of e.m) m.renderOrder = k; } // near things first: whatever they cover is never shaded
    }
    if (!this.out && G.grass) this.hide(G.grass);
    /* the robot, and pieces that have come off */
    const R = Robot.root; this.bot = true; if (R && R.visible && !(Robot.parts && Robot.parts.length)) { const p = Robot.pos, b = this.rb = this.rb || new THREE.Box3(); b.min.set(p.x - 1.5, p.y - .3, p.z - 1.5); b.max.set(p.x + 1.5, p.y + 2.8, p.z + 1.5); const inn = inHome(p.x, p.z, .3), edge = inn && !inHome(p.x, p.z, -1.6); this.bot = !inn ? this.sees(OUT, b) || inHome(p.x, p.z, 1.6) && this.sees(1, b) : this.sees(floorOf(p.y + .1), b) || this.sees(floorOf(p.y + 1.9), b) || edge && this.sees(OUT, b); if (!this.bot) this.hide(R); }
  },
  end() { for (const o of this.hid) o.visible = true; this.hid.length = 0; },
  /* every light only redraws its shadows from things it can reach */
  hook(r) {
    const sm = r.shadowMap, draw = sm.render.bind(sm);
    sm.render = (ls, s, c) => {
      if (!ls.length || !this.on || !this.links) return draw(ls, s, c); this.end(); this.n = (this.n || 0) + 1; const auto = sm.needsUpdate, only = f => { for (const e of this.items) if (!f(e)) for (const o of e.o) this.hide(o); };
      for (const l of ls) {
        const sh = l.shadow; if (!sh.autoUpdate && !sh.needsUpdate) continue; const q = l.position;
        if (l === FX.flash) { if (l.intensity <= 0 && sh.map || FX.Q.ao === false && this.n % 2 && sh.map) continue; only(e => e.vis && e.far < 17 && (e.far < 3 || e.rad / e.far > .04)); if (!this.bot) this.hide(Robot.root); }
        else if (l === FX.moon) only(e => e.z > 3 || e.h || e.z === this.at);
        else { if (l.intensity <= 0 && !l.l && sh.map) continue; const lv = inHome(q.x, q.z) ? floorOf(q.y) : OUT; only(e => (e.z === lv || e.z === SHELL || e.h) && e.b.distanceToPoint(q) < sh.camera.far); }
        if (G.grass) this.hide(G.grass); sm.needsUpdate = auto; draw([l], s, c); this.end();
      }
    };
  }
};

/* lights that do not reach a pixel are skipped instead of worked out and multiplied by zero */
{ const C = THREE.ShaderChunk; let s = C.lights_fragment_begin; s = s.replace(/RE_Direct\( directLight,/g, 'if ( directLight.visible ) RE_Direct( directLight,').replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( receiveShadow && dot( geometryNormal, directLight.direction ) > 0. ) ? getShadow( directionalShadowMap').replace(/(getDirectionalLightInfo\( directionalLight,[^;]*;)/, '$1\n\t\tdirectLight.visible = true;'); C.lights_fragment_begin = s;
  /* a broken pixel would be smeared into a white star by the glow */ C.opaque_fragment += '\nif ( isnan( gl_FragColor.r + gl_FragColor.g + gl_FragColor.b ) ) gl_FragColor.rgb = vec3( 0. ); gl_FragColor.rgb = clamp( gl_FragColor.rgb, 0., 500. );'; }

/* soft shadows look at 16 points per light, but almost every pixel is fully lit or fully dark: check a few first and only blend at the edges.
   A negative radius asks for the light version (weak devices). */
{ const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment', T = (x, y) => `texture2DCompare( shadowMap, uv + vec2( ${x}.0 * dx, ${y}.0 * dy ), shadowCoord.z )`, P = o => `texture2DCompare( shadowMap, cubeToUV( bd3D${o ? ' + offset.' + o : ''}, texelSize.y ), dp )`; let s = C[k];
  const cut = (from, to, by) => { const i = s.indexOf(from), j = s.indexOf(to, i); if (i < 0 || j < 0) return console.warn('shadow patch'); s = s.slice(0, i) + by + s.slice(j); };
  cut('uv -= f * texelSize;', '#elif defined( SHADOWMAP_TYPE_VSM )', `uv -= f * texelSize;
			float a = ${T(0, 0)}, b = ${T(1, 0)}, c = ${T(0, 1)}, d = ${T(1, 1)};
			if ( shadowRadius < 0.0 ) return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
			float e = ${T(-1, -1)}, g = ${T(2, -1)}, h = ${T(-1, 2)}, i = ${T(2, 2)}, t = a + b + c + d + e + g + h + i;
			if ( t < 0.5 || t > 7.5 ) return t * 0.125;
			shadow = ( a + b + c + d + mix( ${T(-1, 0)}, ${T(2, 0)}, f.x ) + mix( ${T(-1, 1)}, ${T(2, 1)}, f.x ) + mix( ${T(0, -1)}, ${T(0, 2)}, f.y ) + mix( ${T(1, -1)}, ${T(1, 2)}, f.y ) + mix( mix( e, g, f.x ), mix( h, i, f.x ), f.y ) ) * ( 1.0 / 9.0 );
		`);
  cut('vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;', '#else', `vec2 offset = vec2( - 1, 1 ) * abs( shadowRadius ) * texelSize.y;
			float a = ${P('')} + ${P('xyy')} + ${P('yxy')} + ${P('yyx')} + ${P('xxx')};
			if ( shadowRadius < 0.0 || a < 0.5 || a > 4.5 ) return a * 0.2;
			return ( a + ${P('yyy')} + ${P('xyx')} + ${P('xxy')} + ${P('yxx')} ) * ( 1.0 / 9.0 );
		`);
  C[k] = s; }
