'use strict';
/* Shared state, maths, procedural textures and materials. */
const G = { time: 0, tick: [], lamps: [], doors: [], inter: [], hides: [], cols: [], quality: 'high', rust: { value: 0 }, wet: { value: 0.35 } };
/* round things get only as many sides as their size needs: a 5 mm wire with 14 sides looks the same as one with 5 */
THREE = (T => {
  const s = (r, n) => Math.max(3, Math.min(n, Math.round((r < .004 ? 4 : r < .009 ? 5 : r < .022 ? 7 : r < .05 ? 10 : r < .14 ? 14 : n) * (G.lite && r < .14 ? .8 : 1)))), TAU = Math.PI * 2;
  return { ...T,
    CylinderGeometry: class extends T.CylinderGeometry { constructor(a = 1, b = 1, h = 1, n = 32, k = 1, ...o) { super(a, b, h, n <= 6 ? n : Math.min(n, Math.max(5, s(Math.max(a, b), n))), k, ...o); } },
    SphereGeometry: class extends T.SphereGeometry { constructor(r = 1, w = 32, h = 16, ...o) { const n = Math.min(w, Math.max(6, s(r, w))); super(r, n, Math.min(h, Math.max(4, Math.round(h * n / w))), ...o); } },
    TorusGeometry: class extends T.TorusGeometry { constructor(r = 1, t = .4, a = 12, b = 48, arc = TAU) { const n = Math.max(3, Math.min(a, s(t, a))), m = Math.round((r < .03 ? 10 : r < .08 ? 16 : r < .25 ? 24 : b) * (.4 + .6 * arc / TAU)); super(r, t, n, Math.min(b, Math.max(6, m)), arc); } },
    TubeGeometry: class extends T.TubeGeometry { constructor(p, n = 64, r = 1, a = 8, c) { super(p, Math.max(5, Math.round(n * (G.lite ? .5 : .62))), r, Math.max(3, Math.min(a, s(r, a))), c); } } };
})(THREE);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
function RNG(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

/* ---------- tileable value noise ---------- */
const PERM = (() => { const r = RNG(7), p = new Float32Array(65536); for (let i = 0; i < 65536; i++) p[i] = r(); return p; })();
function vnoise(x, y, per, seed = 0, py = per) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const m = (n, p) => ((n % p) + p) % p, x0 = m(xi, per), x1 = m(xi + 1, per), y0 = m(yi, py), y1 = m(yi + 1, py), h = (a, b) => PERM[(a * 251 + b * 7919 + seed * 1013) & 65535];
  return lerp(lerp(h(x0, y0), h(x1, y0), fx), lerp(h(x0, y1), h(x1, y1), fx), fy);
}
function fbm(u, v, f, oct = 5, seed = 0, g = f) { let s = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(u * f, v * g, f, seed + i, g); n += a; a *= .5; f *= 2; g *= 2; } return s / n; }

/* Build map/normal/roughness from fn(u,v) -> [r,g,b,height,rough,alpha] */
function procTex(size, fn, bump = 2) {
  const n = size * size, H = new Float32Array(n), C = new Uint8ClampedArray(n * 4), R = new Uint8ClampedArray(n * 4), N = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, o = fn(x / size, y / size);
    C[i * 4] = o[0] * 255; C[i * 4 + 1] = o[1] * 255; C[i * 4 + 2] = o[2] * 255; C[i * 4 + 3] = o[5] === undefined ? 255 : o[5] * 255;
    H[i] = o[3]; R[i * 4] = 255; R[i * 4 + 1] = o[4] * 255; R[i * 4 + 2] = 0; R[i * 4 + 3] = 255;
  }
  const at = (x, y) => H[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * bump, dy = (at(x, y - 1) - at(x, y + 1)) * bump, l = 1 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    N[i] = (dx * l * .5 + .5) * 255; N[i + 1] = (-dy * l * .5 + .5) * 255; N[i + 2] = (l * .5 + .5) * 255; N[i + 3] = 255;
  }
  const T = (d, srgb) => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').putImageData(new ImageData(d, size, size), 0, 0); return canvasTex(c, srgb); };
  return { map: T(C, true), normalMap: T(N), roughnessMap: T(R) };
}
function canvasTex(c, srgb, wrap = true) {
  const t = new THREE.CanvasTexture(c); if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
}
function draw(w, h, fn, srgb = true, wrap = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return canvasTex(c, srgb, wrap); }
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const b64buf = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

/* ---------- material patches: world grime, puddles, rust ---------- */
function patch(m, o) {
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: G.noise }; s.uniforms.uRust = G.rust; s.uniforms.uWet = G.wet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vOP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vOP = position; vec4 wpp = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wpp = instanceMatrix*wpp;
        #endif
        vWP = (modelMatrix*wpp).xyz;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vOP; uniform sampler2D uNoise; uniform float uRust, uWet; float gR=0., gPud=0.;');
    if (o.grime) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { vec4 a=texture2D(uNoise,vec2(vWP.x+vWP.z*.31,vWP.y*.9+vWP.z*.8)*.11); vec4 b=texture2D(uNoise,vec2(vWP.x*.8-vWP.z,vWP.y+vWP.x*.3)*.53);
        diffuseColor.rgb *= mix(1., mix(.55,1.18,a.r)*mix(.8,1.12,b.g), ${o.grime.toFixed(2)}); }`);
    if (o.wet) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { float n=texture2D(uNoise,vWP.xz*.035).r*.65+texture2D(uNoise,vWP.xz*.17).g*.35; gPud=smoothstep(.60-uWet*.32,.68-uWet*.26,n); diffuseColor.rgb*=mix(1.-uWet*.35,.34,gPud); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor*(1.-uWet*.45),.06,gPud);')
      .replace('#include <normal_fragment_maps>', 'vec3 nPl=normal;\n#include <normal_fragment_maps>\n normal=normalize(mix(normal,nPl,gPud*.96));');
    if (o.rust) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 p=vOP*${(o.rustScale || 2.3).toFixed(2)}, rn=abs(normalize(cross(dFdx(vOP),dFdy(vOP)))); rn=pow(rn,vec3(4.)); rn/=rn.x+rn.y+rn.z;
        vec3 r1=texture2D(uNoise,p.zy).rgb*rn.x+texture2D(uNoise,p.xz+.37).rgb*rn.y+texture2D(uNoise,p.xy+.71).rgb*rn.z; vec3 q=p*4.7; vec3 r2=texture2D(uNoise,q.zy).rgb*rn.x+texture2D(uNoise,q.xz+.3).rgb*rn.y+texture2D(uNoise,q.xy+.6).rgb*rn.z;
        float a=r1.r*.62+r2.g*.38; gR=smoothstep(.80-uRust*.62,.90-uRust*.56,a); float d=r2.b*.6+r2.r*.4, e=smoothstep(0.,.35,a-(.80-uRust*.62));
        vec3 rc=mix(vec3(.20,.068,.02),vec3(.055,.019,.009),e*.8+d*.3); rc=mix(rc,vec3(.27,.10,.03),smoothstep(.5,.85,d)*.8); rc*=(.7+.6*r1.b)*${(+o.rust).toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.4,uRust*uRust)*mix(.8,1.1,d),rc,gR); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.93,gR);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,.12,gR);');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify(o); return m;
}

const M = {};   // materials by name; userData.s = metres per texture tile
async function makeMaterials(progress) {
  { // shared noise: three independent tileable fbm channels
    const S = 256, d = new Uint8ClampedArray(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; for (let k = 0; k < 3; k++) d[i + k] = clamp((fbm(x / S, y / S, 6 + k * 5, 5, k * 17) - .5) * 1.9 + .5) * 255; d[i + 3] = 255; }
    const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(new ImageData(d, S, S), 0, 0); G.noise = canvasTex(c);
  }
  const photo = {};
  await Promise.all(Object.entries(ASSETS.tex).map(async ([k, t]) => {
    const mk = async (src, srgb) => { const x = new THREE.Texture(await loadImg(src)); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.anisotropy = 8; x.needsUpdate = true; return x; };
    photo[k] = { map: await mk(t.map, true), normalMap: await mk(t.normal), roughnessMap: await mk(t.orm) };
  }));
  progress(.25);
  const add = (name, tex, s, o = {}, p = { grime: .6 }) => { const m = new THREE.MeshStandardMaterial({ ...tex, color: 0xffffff, roughness: 1, metalness: 0, ...o }); m.userData.s = s; m.name = name; M[name] = patch(m, p); return m; };
  const ph = (name, k, s, color = 0xffffff, o = {}, p) => add(name, photo[k], s, { color, ...o }, p);
  ph('floor', 'walnut', 2.2, 0xc4c0b8); ph('floor2', 'oak', 2.2, 0xb09a84); ph('attic', 'grey', 1.5, 0xa89a88, {}, { grime: 1 }); ph('rafter', 'grey', 1.2, 0x80705e, {}, { grime: 1 });
  ph('conc', 'concrete', 2.5, 0x9a948c, {}, { grime: 1 }); ph('sidewalk', 'concrete', 2.5, 0xa8a49c, {}, { grime: .8, wet: 1 }); ph('tile', 'tile', 1.4, 0xd8d4cc); ph('carpet', 'carpet', .8, 0x7a4a44); ph('rug', 'carpet', .7, 0x59323a);
  ph('brick', 'brick', 1.6, 0xc8b0a4, {}, { grime: .8 }); ph('cwall', 'cwall', 2.4, 0x8f8b84, {}, { grime: 1 }); ph('counter', 'cwall', 1.2, 0x5b5a5c, { roughness: .45 });
  ph('wall', 'plaster', 2, 0xb9ab92); ph('wallGreen', 'plaster', 2, 0x7e8a78); ph('wallBlue', 'plaster', 2, 0x76838f); ph('wallRed', 'plaster', 2, 0x7d4d47); ph('ceil', 'plaster', 2, 0xcfc9bd); ph('wallTile', 'tile', .7, 0xb6c8c2);
  ph('trim', 'grey', 1.4, 0xf4efe4, { roughness: .7 }, { grime: .5 }); ph('door', 'grey', 1.1, 0x9c7552, { roughness: .75 }); ph('wood', 'grey', 1, 0x7c5535); ph('woodDark', 'grey', 1, 0x4b3020); ph('cabWhite', 'grey', 1.5, 0xe4e0d4, { roughness: .6 });
  ph('fence', 'grey', 1.3, 0x8c7a66, {}, { grime: 1 }); ph('picket', 'grey', 1.3, 0xdedad0, {}, { grime: .9 }); ph('linen', 'linen', .7, 0xd2ccc0); ph('sheet', 'linen', .6, 0xb8b0a4, { side: THREE.DoubleSide }); ph('blanket', 'velvet', .6, 0x44586e); ph('pillow', 'linen', .4, 0xe8e2d6); ph('curtain', 'linen', .5, 0x8c7a72, { side: THREE.DoubleSide }); ph('leather', 'leather', .7, 0x8a6a55);
  ph('box', 'clay', 1, 0xb08a5a, { roughness: .95 });
  progress(.35); await nextFrame();
  /* outdoor procedural surfaces */
  add('asphalt', procTex(512, (u, v) => { const n = fbm(u, v, 90, 3, 3), b = fbm(u, v, 5, 4, 9), c = Math.abs(fbm(u, v, 7, 5, 21) - .5) < .006 ? 1 : 0, g = .13 + n * .16 + b * .06 - c * .1; return [g, g * .99, g * 1.0, n * .8 - c * 1.2, .82 + n * .15]; }, 2.6), 3.5, {}, { grime: .6, wet: 1 });
  await nextFrame();
  add('grass', procTex(512, (u, v) => { const n = fbm(u, v, 80, 4, 5, 40), b = fbm(u, v, 6, 5, 2), d = fbm(u, v, 14, 4, 8); let g = [.08 + n * .13 + b * .05, .13 + n * .2 + b * .04, .045 + n * .06]; if (d > .62) { const k = (d - .62) * 6; g = [lerp(g[0], .2, k), lerp(g[1], .15, k), lerp(g[2], .09, k)]; } return [...g, n * 1.6 + b * .6, .95]; }, 3), 3, {}, { grime: 1 });
  await nextFrame();
  add('siding', procTex(512, (u, v) => { const k = 6, f = (v * k) % 1, n = fbm(u, v, 30, 3, 4, 60), s = fbm(u, v, 9, 4, 6), g = .84 + n * .08 + s * .06 - (f > .955 ? .32 : 0); return [g, g, g, (f > .955 ? -.4 : (1 - f) * -.55) * 3 + n * .12, .78 + n * .1]; }, 2), 1.2, {}, { grime: .85 });
  for (const [k, c] of Object.entries({ sidingHome: 0x9d9480, siding1: 0x6f7f86, siding2: 0x8d7f69, siding3: 0x8a5147, siding4: 0xb5b1a5, siding5: 0x5d6b57, sidingGran: 0x4c4147 })) { const m = new THREE.MeshStandardMaterial({ map: M.siding.map, normalMap: M.siding.normalMap, roughnessMap: M.siding.roughnessMap, color: c }); m.userData.s = 1.2; m.name = k; M[k] = patch(m, { grime: .85 }); }
  await nextFrame();
  add('shingle', procTex(512, (u, v) => { const k = 8, r = Math.floor(v * k), f = (v * k) % 1, uu = u * 8 + (r % 2) * .5, c = Math.floor(uu), e = (uu % 1), t = PERM[(c % 8) * 31 + r * 97 & 65535], n = fbm(u, v, 70, 3, 1), ed = (f > .94 || e < .04) ? .5 : 1, g = (.12 + t * .1 + n * .1) * ed; return [g, g * .96, g * .94, ed * .8 + t * .4 + (1 - f) * .6 + n * .4, .92]; }, 2.6), 2, {}, { grime: .8 });
  add('bark', procTex(256, (u, v) => { const n = Math.abs(fbm(u, v, 24, 4, 3, 6) - .5) * 2, g = .1 + n * .22; return [g * 1.05, g * .9, g * .75, n * 2.4, .95]; }, 3), 1);
  add('dirt', procTex(256, (u, v) => { const n = fbm(u, v, 30, 4, 3), g = .1 + n * .14; return [g * 1.1, g * .9, g * .65, n * 2, 1]; }, 3), 2);
  progress(.45); await nextFrame();
  /* metals */
  const metal = procTex(512, (u, v) => { const s = fbm(u, v, 18, 3, 2, 90), n = fbm(u, v, 10, 5, 7), p = Math.pow(fbm(u, v, 40, 3, 12), 3), sc = Math.abs(fbm(u, v, 5, 2, 31) + u * .2 - Math.round((fbm(u, v, 5, 2, 31) + u * .2) * 14) / 14) < .0012 ? 1 : 0, g = .62 + s * .18 - n * .25 - p * .5 + sc * .2; return [g, g, g, s * .35 - p * 2.2 - sc * .5, clamp(.3 + n * .42 + p * .5 - sc * .1)]; }, 1.6);
  const met = (n, c, o = {}, r) => add(n, metal, .5, { color: c, metalness: .95, ...o }, r || { rust: 1 });
  met('steel', 0xa7a9ac); met('steelDark', 0x5b5d61); met('chrome', 0xe6e8ea, { roughness: .35 }); met('brassM', 0xb58a48); met('gun', 0x2a2b2e, { roughness: .8 }); met('copper', 0xb06a42);
  met('gunD', 0x211f1e, { roughness: .9 }, { rust: .3 }); met('char', 0x3c3833, { metalness: .7, roughness: 1 }, { rust: .3, rustScale: 6 }); met('metalFix', 0x8f9294, {}, { grime: .4 }); met('metalDark', 0x33353a, {}, { grime: .4 }); met('enamel', 0xe6e6e0, { metalness: .05, roughness: .55 }, { grime: .7 }); met('enamelDark', 0x3a4046, { metalness: .2 }, { grime: .7 }); met('rusty', 0x7a4a30, { metalness: .4 }, { grime: 1 });
  const flat = (n, o, p) => { const m = new THREE.MeshStandardMaterial(o); m.userData.s = 1; m.name = n; M[n] = p ? patch(m, p) : m; };
  flat('rubber', { color: 0x0c0c0d, roughness: .75 }, { rust: 1 }); flat('cord', { color: 0x0b0a0a, roughness: .7 }, { rust: .3 }); flat('wireR', { color: 0x5a100c, roughness: .6 }, { rust: 1 }); flat('wireB', { color: 0x12304e, roughness: .6 }, { rust: 1 }); flat('wireY', { color: 0x8a6a14, roughness: .6 }, { rust: 1 });
  M.void = new THREE.MeshBasicMaterial({ color: 0x000000 }); M.void.userData.s = 1;
  flat('glass', { color: 0x8fa3b0, roughness: .06, metalness: .1, transparent: true, opacity: .16, depthWrite: false }); flat('glassDark', { color: 0x07090c, roughness: .08, metalness: .6 }); flat('porcelain', { color: 0xe9e8e2, roughness: .18 }); flat('white', { color: 0xd8d8d4, roughness: .6 }, { grime: .6 }); flat('black', { color: 0x111113, roughness: .6 }); flat('blackGloss', { color: 0x08080a, roughness: .18 }); flat('red', { color: 0x7e1a14, roughness: .5 }); flat('yellow', { color: 0xb8901c, roughness: .6 }); flat('hedge', { color: 0x182414, roughness: 1 }, { grime: 1 });
  M.lineW = new THREE.MeshStandardMaterial({ color: 0xa9a79c, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); M.lineY = M.lineW.clone(); M.lineY.color.set(0xa8842a); for (const k of ['lineW', 'lineY']) { M[k].userData.s = 1; patch(M[k], { grime: 1, wet: 1 }); }
  /* lit neighbour windows: curtains with warm glow */
  const win = (n, c, k) => { const t = draw(128, 160, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 44; i++) { const x = i < 22 ? i * 2 : w - (i - 22) * 2; g.fillStyle = `rgba(20,8,0,${.10 + .3 * PERM[i * 7]})`; g.fillRect(x, 0, 1.6, h); } }); const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(k); m.userData.s = 0; m.name = n; M[n] = m; };
  win('winLit', ['#ffcf87', '#a85f22'], .8); win('winDim', ['#6d4a26', '#331a08'], .45); win('winTV', ['#6f93c9', '#1d2c4c'], .6);
  M.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.3, 3.4) }); M.bulbOff = new THREE.MeshStandardMaterial({ color: 0x777066, roughness: .3 }); M.lampHead = new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 7.6, 3.4) });
  for (const k of ['bulb', 'bulbOff', 'lampHead']) M[k].userData.s = 1;
  progress(.5);
}
const nextFrame = () => new Promise(r => setTimeout(r, 0));

/* ---------- colliders in a 2 m hash grid ---------- */
const HASH = new Map(), hk = (x, z) => (x + 5000) * 10000 + z + 5000;
function addCol(x0, y0, z0, x1, y1, z1, o = {}) {
  const c = { x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), on: true, q: 0, ...o }; G.cols.push(c);
  for (let i = Math.floor(c.x0 / 2); i <= Math.floor(c.x1 / 2); i++) for (let k = Math.floor(c.z0 / 2); k <= Math.floor(c.z1 / 2); k++) { const h = hk(i, k); let a = HASH.get(h); if (!a) HASH.set(h, a = []); a.push(c); }
  return c;
}
let QID = 0;
function query(x0, z0, x1, z1, fn) {
  const q = ++QID;
  for (let i = Math.floor(x0 / 2); i <= Math.floor(x1 / 2); i++) for (let k = Math.floor(z0 / 2); k <= Math.floor(z1 / 2); k++) {
    const a = HASH.get(hk(i, k)); if (a) for (const c of a) if (c.q !== q) { c.q = q; if (c.on && c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1 && fn(c) === true) return true; }
  } return false;
}
/* segment vs boxes; returns hit fraction (1 = clear) */
function ray(ax, ay, az, bx, by, bz, skip) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 1.8)); let best = 1; const q = ++QID;
  for (let s = 0; s <= n; s++) for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
    const a = HASH.get(hk(Math.floor((ax + dx * s / n) / 2) + ox, Math.floor((az + dz * s / n) / 2) + oz)); if (!a) continue;
    for (const c of a) { if (c.q === q || !c.on) continue; c.q = q; if (c.thin || (skip && skip(c))) continue; let t0 = 0, t1 = best;
      for (const [o, d, lo, hi] of [[ax, dx, c.x0, c.x1], [ay, dy, c.y0, c.y1], [az, dz, c.z0, c.z1]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t1 = -1; break; } continue; } let a0 = (lo - o) / d, b0 = (hi - o) / d; if (a0 > b0) [a0, b0] = [b0, a0]; t0 = Math.max(t0, a0); t1 = Math.min(t1, b0); if (t0 > t1) break; }
      if (t0 <= t1) best = Math.min(best, t0); }
  } return best;
}

/* ---------- static batch builder ---------- */
const B = {
  ox: 0, oy: 0, oz: 0, s: 1, chunk: 'x', b: new Map(),
  at(x, z, s = 1, chunk = 'x', y = 0) { this.ox = x; this.oz = z; this.oy = y; this.s = s; this.chunk = chunk; return this; },
  X(x) { return this.ox + this.s * x; }, Z(z) { return this.oz + this.s * z; }, Y(y) { return this.oy + y; },
  batch(mat) { const k = mat + '|' + this.chunk; let b = this.b.get(k); if (!b) this.b.set(k, b = { mat, p: [], n: [], u: [], i: [] }); return b; },
  /* axis aligned box from min/max corners, UVs in world metres */
  box(mat, x0, y0, z0, x1, y1, z1, o = {}) {
    let X0 = this.X(x0), X1 = this.X(x1), Z0 = this.Z(z0), Z1 = this.Z(z1); if (X0 > X1) [X0, X1] = [X1, X0]; if (Z0 > Z1) [Z0, Z1] = [Z1, Z0]; const Y0 = this.Y(Math.min(y0, y1)), Y1 = this.Y(Math.max(y0, y1));
    if (mat) {
      const b = this.batch(mat), s = M[mat].userData.s || 1, r = o.rot, f = (a, nx, ny, nz, uv) => { const k = b.p.length / 3; for (const v of a) { b.p.push(v[0], v[1], v[2]); b.n.push(nx, ny, nz); const t = uv(v); r ? b.u.push(t[1] / s, t[0] / s) : b.u.push(t[0] / s, t[1] / s); } b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      f([[X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1]], 1, 0, 0, v => [-v[2], v[1]]); f([[X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0]], -1, 0, 0, v => [v[2], v[1]]);
      f([[X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0]], 0, 1, 0, v => [v[0], -v[2]]); f([[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1]], 0, -1, 0, v => [v[0], v[2]]);
      f([[X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1]], 0, 0, 1, v => [v[0], v[1]]); f([[X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0]], 0, 0, -1, v => [-v[0], v[1]]);
    }
    if (o.col) return addCol(X0, Y0, Z0, X1, Y1, Z1, o.col === true ? {} : o.col);
  },
  quad(mat, p, uv, two) {
    const b = this.batch(mat), k = b.p.length / 3, q = p.map(v => V3(this.X(v[0]), this.Y(v[1]), this.Z(v[2]))), s = M[mat].userData.s || 1, n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(), w = q[1].distanceTo(q[0]), h = q[2].distanceTo(q[1]);
    const U = uv || [[0, 0], [w / s, 0], [w / s, h / s], [0, h / s]]; q.forEach((v, i) => { b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z); b.u.push(...(U[i] || [0, 0])); });
    for (let i = 2; i < q.length; i++) b.i.push(k, k + i - 1, k + i); if (two) this.quad(mat, [...p].reverse(), uv && [...uv].reverse());
  },
  /* any THREE geometry, local transform */
  geo(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = 1) {
    const b = this.batch(mat), k = b.p.length / 3, m = new THREE.Matrix4().compose(V3(this.X(x), this.Y(y), this.Z(z)), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry + (this.s < 0 ? Math.PI : 0), rz, 'YXZ')), typeof sc === 'number' ? V3(sc, sc, sc) : V3(...sc));
    const nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, v = V3(), us = g.userData.uv || 1;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(U ? U.getX(i) * us : 0, U ? U.getY(i) * us : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(k + i);
  },
  cyl(mat, x, y0, z, r, y1, seg = 12, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, y1 - y0, seg); this.geo(mat, g, x, (y0 + y1) / 2, z); },
  rod(mat, a, b, r, seg = 8) { const A = V3(...a), D = V3(...b).sub(A), L = D.length(), g = new THREE.CylinderGeometry(r, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), D.normalize())); this.geo(mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); },
  finish(scene) {
    splitHome(this.b); for (const [k, b] of this.b) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, M[b.mat]); m.name = k; const basic = M[b.mat].isMeshBasicMaterial; m.castShadow = !basic && !M[b.mat].transparent && !/line|asphalt|grass|sidewalk/.test(b.mat) && !k.endsWith('-fine'); m.receiveShadow = !basic; m.matrixAutoUpdate = false; scene.add(m); } this.b.clear();
  }
};

/* merge many small meshes into one per material */
function joinMeshes(list, inv) {
  const by = new Map(); for (const m of list) { const k = m.material.uuid + m.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(m); } const out = [], v = V3(), M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3();
  for (const ms of by.values()) {
    let n = 0, c = 0; for (const m of ms) { const g = m.geometry; n += g.attributes.position.count; c += g.index ? g.index.count : g.attributes.position.count; } const p = new Float32Array(n * 3), no = new Float32Array(n * 3), u = new Float32Array(n * 2), ix = n > 65535 ? new Uint32Array(c) : new Uint16Array(c); let o = 0, q = 0;
    for (const m of ms) { const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; M4.copy(m.matrixWorld).premultiply(inv); N3.getNormalMatrix(M4); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M4); v.toArray(p, (o + i) * 3); if (N) { v.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); v.toArray(no, (o + i) * 3); } if (U) { u[(o + i) * 2] = U.getX(i); u[(o + i) * 2 + 1] = U.getY(i); } } const L = g.index ? g.index.count : P.count, fl = M4.determinant() < 0; for (let i = 0; i < L; i += 3) for (let k = 0; k < 3; k++) { const j = i + (fl && k ? 3 - k : k); ix[q++] = o + (g.index ? g.index.getX(j) : j); } o += P.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const e = new THREE.Mesh(g, ms[0].material); e.castShadow = ms[0].castShadow; e.receiveShadow = true; e.name = ms[0].name; e.userData.joined = true; out.push(e);
  } return out;
}
function bake(root, keep = []) { // joins the direct mesh children of every group, so joints still move freely
  root.updateMatrixWorld(true); const gs = []; root.traverse(o => { if (!o.isMesh || o.children.length) gs.push(o); }); for (const g of gs) { const l = g.children.filter(o => o.isMesh && !o.isSkinnedMesh && !o.children.length && !Array.isArray(o.material) && !keep.includes(o) && o.visible); if (l.length < 2) continue; const j = joinMeshes(l, g.matrixWorld.clone().invert()); for (const o of l) g.remove(o); g.add(...j); } return root;
}

/* weak devices: matt surfaces use the much cheaper matt light model. The soft light from all around is added by hand so nothing gets darker. */
function matte() {
  const map = new Map(), conv = s => {
    if (!s || !s.isMeshStandardMaterial || s.metalness > .3 && !s.metalnessMap || s.roughness < .4 || s.transparent || s.transmission > 0 || /rust|steel|chrome|gun/i.test(s.name)) return s; let l = map.get(s); if (l) return l; const o = {}; for (const k of ['name', 'color', 'map', 'normalMap', 'normalScale', 'side', 'alphaTest', 'opacity', 'emissive', 'emissiveIntensity', 'emissiveMap', 'vertexColors', 'aoMap', 'userData']) if (s[k] !== undefined && s[k] !== null) o[k] = s[k];
    l = new THREE.MeshLambertMaterial(o); const f = s.onBeforeCompile, key = s.customProgramCacheKey.call(s); l.onBeforeCompile = (p, r) => { f.call(s, p, r); p.fragmentShader = p.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance += vec3( .21, .215, .24 );'); }; l.customProgramCacheKey = () => 'matte' + key; map.set(s, l); return l;
  }, each = o => o.traverse(m => { if (m.material) m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material); });
  for (const k in M) if (M[k] && M[k].isMaterial) M[k] = conv(M[k]); each(G.scene); for (const k in GLB) each(GLB[k]); for (const l of G.lamps) if (l.shade) l.shade = conv(l.shade);
}

/* joins everything that is left into one mesh per material; each vertex follows the group it was built in, so the joints still move but it costs a handful of draws */
function fuse(root, keep = []) {
  root.updateMatrixWorld(true); const gs = [], by = new Map(), bones = []; root.traverse(o => { if (!o.isMesh) gs.push(o); });
  for (const g of gs) {
    const l = g.children.filter(o => o.isMesh && !o.isSkinnedMesh && !o.children.length && !Array.isArray(o.material) && !keep.includes(o)); if (!l.length) continue;
    const b = bones.push(g) - 1; for (const m of joinMeshes(l, g.matrixWorld.clone().invert())) { const k = m.material.uuid + m.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push([m, b]); } for (const o of l) g.remove(o);
  }
  const sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), I = new THREE.Matrix4(), out = [], ball = new THREE.Sphere(V3(0, 1, 0), 2.4);
  sk.update = function () { bones.forEach((o, i) => { let v = true; for (let q = o; q && q !== root; q = q.parent) if (!q.visible) { v = false; break; } if (v) o.matrixWorld.toArray(this.boneMatrices, i * 16); else this.boneMatrices.fill(0, i * 16, i * 16 + 16); }); if (this.boneTexture) this.boneTexture.needsUpdate = true; };
  for (const ms of by.values()) {
    let n = 0, c = 0; for (const [m] of ms) { n += m.geometry.attributes.position.count; c += m.geometry.index.count; } const at = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2) }, si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), ix = n > 65535 ? new Uint32Array(c) : new Uint16Array(c); let o = 0, q = 0;
    for (const [m, b] of ms) { const g = m.geometry, N = g.attributes.position.count, X = g.index.array; for (const k in at) at[k].set(g.attributes[k].array, o * at[k].length / n); for (let i = o; i < o + N; i++) { si[i * 4] = b; sw[i * 4] = 255; } for (let i = 0; i < X.length; i++) ix[q++] = X[i] + o; o += N; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(at.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(at.uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const e = new THREE.SkinnedMesh(g, ms[0][0].material); e.castShadow = ms[0][0].castShadow; e.receiveShadow = true; e.boundingSphere = ball; e.bind(sk, I); root.add(e); out.push(e);
  } return out;
}

/* ---------- signed-distance meshing (surface nets) for organic parts ---------- */
const SD = {
  sph: (x, y, z, r) => Math.hypot(x, y, z) - r,
  ell: (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c); return k < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / Math.hypot(x / (a * a), y / (b * b), z / (c * c)); },
  cap: (x, y, z, ax, ay, az, bx, by, bz, r) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - r; },
  box: (x, y, z, a, b, c, r = 0) => { const qx = Math.abs(x) - a + r, qy = Math.abs(y) - b + r, qz = Math.abs(z) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; },
  un: (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); }, sub: (a, b, k) => -SD.un(-a, b, k)
};
function sdfMesh(f, lo, hi, res) {
  res *= G.coarse || 1;
  const nx = Math.ceil((hi[0] - lo[0]) / res) + 1, ny = Math.ceil((hi[1] - lo[1]) / res) + 1, nz = Math.ceil((hi[2] - lo[2]) / res) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k), P = [], N = [], U = [], I = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = f(lo[0] + i * res, lo[1] + j * res, lo[2] + k * res);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const v = (a, b, d) => F[at(i + a, j + b, k + d)], e = (a, b) => { const p = v(...a), q = v(...b); if ((p < 0) !== (q < 0)) { const t = p / (p - q); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++; } };
    const s0 = v(0, 0, 0) < 0; let any = false; for (let q = 1; q < 8; q++) if ((v(q & 1, q >> 1 & 1, q >> 2) < 0) !== s0) { any = true; break; } if (!any) continue;
    for (const [a, b] of SN_E) e(a, b); id[at(i, j, k)] = P.length / 3; const x = lo[0] + (i + sx / c) * res, y = lo[1] + (j + sy / c) * res, z = lo[2] + (k + sz / c) * res, h = res * .5; P.push(x, y, z);
    const gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h), l = 1 / (Math.hypot(gx, gy, gz) || 1); N.push(gx * l, gy * l, gz * l); U.push(Math.atan2(x, z) * .4 + x, y * 2);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[at(i, j, k)] < 0, q = (p, r, s, t, fl) => { p = id[p]; r = id[r]; s = id[s]; t = id[t]; if (p < 0 || r < 0 || s < 0 || t < 0) return; fl ? I.push(p, r, s, p, s, t) : I.push(p, s, r, p, t, s); };
    if (a !== F[at(i + 1, j, k)] < 0) q(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), a); if (a !== F[at(i, j + 1, k)] < 0) q(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), a); if (a !== F[at(i, j, k + 1)] < 0) q(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const SN_E = (() => { const o = []; for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) if (!(a >> b & 1)) { const c = a | 1 << b, w = q => [q & 1, q >> 1 & 1, q >> 2]; o.push([w(a), w(c)]); } return o; })();
