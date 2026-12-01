import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const SCALE = parseFloat(params.get('scale') || '1');
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const pop = (t, t0, d = 0.35) => { const x = clamp((t - t0) / d); if (x <= 0) return 0; const c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

let WORDS = [];
const norm = s => s.toLocaleLowerCase('tr').replace(/[.,:;!?'’]/g, '');
function WT(word, after = 0) { const w = norm(word); const f = WORDS.find(x => x.s >= after - 0.01 && norm(x.w).startsWith(w)); return f ? f.s : after; }

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 200);

function gradTex(top, mid, bot) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SKY_DAY = gradTex('#8fb4dc', '#c9d9ea', '#e4ebf2');
const SKY_DUSK = gradTex('#3b4a86', '#c9799a', '#ffc48a');
const SKY_IN = gradTex('#2a1a12', '#3a2416', '#3a2416');
scene.background = SKY_DAY;
scene.fog = new THREE.Fog(0xd8e3ee, 18, 55);

const hemi = new THREE.HemisphereLight(0xe8eeff, 0x5b4a33, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e6, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 40;
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
scene.add(sun); scene.add(sun.target);

// ---------- textures & materials ----------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
}
function spots(base, spot, n, rmin, rmax, seed) {
  return (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = spot;
    for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rr = lerp(rmin, rmax, r()); g.beginPath(); g.ellipse(x, y, rr * 1.4, rr, r() * 3, 0, 7); g.fill(); } };
}
const dirtImg = spots('#6e4826', '#4f321a', 70, 4, 11, 7);
function dirtTex(rx, ry) { return canvasTex(512, 512, dirtImg, [rx, ry]); }
const M = {};
function mat(c, o = {}) { const k = c + JSON.stringify(o); if (!M[k]) M[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, flatShading: true, ...o }); return M[k]; }
const grassMat = new THREE.MeshStandardMaterial({ color: 0x5aa83f, roughness: 1 });
const dirtSide = new THREE.MeshStandardMaterial({ color: 0x5c3b1f, roughness: 1 });

function mesh(geo, m, cast = true, recv = true) { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = recv; return o; }
function add(parent, o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); parent.add(o); return o; }

// ---------- ground slab with cutaway pits ----------
const ZF = 2.0;
const PITS = {
  pond: { x0: -1.6, x1: 1.6, zb: -1.4, d: 1.15 },
  basin: { x0: 4.3, x1: 5.9, zb: 0.7, d: 0.8 },
  pit: { x0: 16.3, x1: 17.9, zb: 0.7, d: 0.75 },
};
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
{
  const YB = -2.8, ZB = -30, X0 = -14, X1 = 74;
  const pits = Object.values(PITS).sort((a, b) => a.x0 - b.x0);
  const mud = new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 1 });
  let x = X0;
  for (const p of pits) {
    slabBox(x, p.x0, YB, 0, ZB, ZF, grassMat);
    slabBox(p.x0, p.x1, YB, 0, ZB, p.zb, grassMat);
    slabBox(p.x0, p.x1, YB, -p.d, p.zb, ZF, mud);
    x = p.x1;
  }
  slabBox(x, X1, YB, 0, ZB, ZF, grassMat);
}

// ---------- scenery ----------
function tree(x, z, s = 1, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  add(g, mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.6, 6), mat(0x6b4a2b)), 0, 0.8, 0);
  const greens = [0x3f8f35, 0x4c9e3a, 0x37802f];
  for (let i = 0; i < 3; i++) {
    const f = mesh(new THREE.IcosahedronGeometry(0.75 - i * 0.12, 0), mat(greens[i % 3]));
    f.position.set((r() - 0.5) * 0.5, 1.9 + i * 0.45, (r() - 0.5) * 0.4); f.rotation.set(r() * 3, r() * 3, 0); g.add(f);
  }
  g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g); return g;
}
function rock(x, y, z, s, c = 0x8a857c, seed = 3) { const m = mesh(new THREE.DodecahedronGeometry(s, 0), mat(c)); const r = rng(seed); m.rotation.set(r() * 3, r() * 3, r() * 3); m.scale.y = 0.7; add(scene, m, x, y, z); return m; }
{
  const r = rng(42);
  for (let i = 0; i < 46; i++) {
    const x = -12 + r() * 50, z = -2.5 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 5);
  }
  for (let i = 0; i < 6; i++) tree(52 + r() * 18, -12 - r() * 8, 1.1, 300 + i);
  for (let i = 0; i < 24; i++) { const x = -10 + r() * 40, z = -1 - r() * 6; if (Math.abs(x) < 2.2 && z > -2) continue; rock(x, 0.05, z, 0.12 + r() * 0.25, 0x8a857c, i + 90); }
  // reeds by the pond
  for (let i = 0; i < 18; i++) { const x = (r() < 0.5 ? -1.9 : 1.9) + (r() - 0.5) * 0.5, z = -1.6 + r() * 3.2; const h = 0.4 + r() * 0.5; const m = mesh(new THREE.ConeGeometry(0.03, h, 4), mat(0x6f9a3a)); m.rotation.z = (r() - 0.5) * 0.3; add(scene, m, x, h / 2, z); }
}

// ---------- water helpers ----------
function waterBox(p, top, color, opacity) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(p.x1 - p.x0 - 0.002, 1, ZF - p.zb - 0.002), new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.15, metalness: 0.0, depthWrite: false }));
  m.renderOrder = 5; scene.add(m);
  m.userData.set = (lvl) => { const y0 = -p.d, h = Math.max(0.001, lvl - y0); m.scale.y = h; m.position.set((p.x0 + p.x1) / 2, y0 + h / 2, (p.zb + ZF) / 2); };
  m.userData.set(top); return m;
}

// ---------- microbe ----------
const microbeCols = [0x7ac943, 0xb05fd6, 0x45c4b0, 0xe0a030];
function microbe(i) {
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: microbeCols[i % 4], roughness: 0.5, flatShading: true });
  const body = mesh(new THREE.CapsuleGeometry(0.06, 0.12, 3, 8), bodyM, false, false); body.rotation.z = Math.PI / 2; g.add(body);
  const eyeW = mat(0xffffff, { flatShading: false }), eyeB = mat(0x111111, { flatShading: false });
  for (const s of [-1, 1]) { add(g, mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeW, false, false), 0.07, 0.02, 0.045 * s); add(g, mesh(new THREE.SphereGeometry(0.013, 6, 4), eyeB, false, false), 0.09, 0.022, 0.05 * s); }
  const tail = mesh(new THREE.ConeGeometry(0.025, 0.14, 5), bodyM, false, false); tail.rotation.z = Math.PI / 2; add(g, tail, -0.16, 0, 0); g.userData.tail = tail;
  g.userData.bodyM = bodyM; g.userData.base = new THREE.Color(microbeCols[i % 4]);
  g.renderOrder = 1; scene.add(g); return g;
}
function swarm(n, box, scale, seed) {
  const r = rng(seed); const list = [];
  for (let i = 0; i < n; i++) { const m = microbe(i + seed); m.userData.p = V(lerp(box[0], box[1], r()), lerp(box[2], box[3], r()), lerp(box[4], box[5], r())); m.userData.ph = r() * 6.28; m.userData.dir = r() < 0.5 ? 1 : -1; m.userData.box = box; m.scale.setScalar(scale); list.push(m); }
  return list;
}
function updSwarm(list, t, vis, dead = 0, scaleMul = 1) {
  for (const m of list) {
    const u = m.userData, b = u.box; m.visible = vis > 0.001;
    if (!m.visible) continue;
    const w = (b[1] - b[0]) * 0.35;
    const k = Math.sin(t * 0.5 + u.ph);
    const x = u.p.x + k * w * u.dir * (1 - dead);
    const y = u.p.y + Math.sin(t * 1.7 + u.ph) * 0.04 + dead * 0.15;
    m.position.set(clamp(x, b[0], b[1]), clamp(y, b[2], b[3]), u.p.z);
    m.rotation.y = (Math.cos(t * 0.5 + u.ph) * u.dir > 0 ? 0 : Math.PI);
    m.rotation.x = dead * Math.PI; m.rotation.z = Math.sin(t * 6 + u.ph) * 0.15 * (1 - dead);
    u.tail.rotation.y = Math.sin(t * 14 + u.ph) * 0.6 * (1 - dead);
    u.bodyM.color.copy(u.base).lerp(new THREE.Color(0x8a8a8a), dead);
    m.scale.setScalar(m.userData.s0 ?? (m.userData.s0 = m.scale.x));
    m.scale.setScalar(u.s0 * vis * scaleMul * (1 - dead * 0.35));
  }
}

// ---------- arrows ----------
function arrow(color, len = 0.5) {
  const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len * 0.7, 8), m); sh.position.y = len * 0.35; g.add(sh);
  const hd = new THREE.Mesh(new THREE.ConeGeometry(0.075, len * 0.3, 10), m); hd.position.y = len * 0.85; g.add(hd);
  g.userData.m = m; g.renderOrder = 20; sh.renderOrder = hd.renderOrder = 20; scene.add(g); g.visible = false; return g;
}
function arrows(n, color, len) { return Array.from({ length: n }, () => arrow(color, len)); }

// ---------- puffs (steam / dust) ----------
const puffTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
function puffs(n, color = 0xffffff) { const list = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 10; scene.add(s); list.push(s); } return list; }

// ---------- character ----------
class Char {
  constructor(c) {
    this.root = new THREE.Group(); scene.add(this.root);
    this.hips = add(this.root, new THREE.Group(), 0, 0.82, 0);
    const shirt = mat(c.shirt), pants = mat(c.pants), hair = mat(c.hair);
    this.skin = new THREE.MeshStandardMaterial({ color: c.skin, roughness: 0.8, flatShading: true }); this.skinBase = new THREE.Color(c.skin);
    this.spine = add(this.hips, new THREE.Group());
    add(this.spine, mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.58, 8), shirt), 0, 0.29, 0);
    if (c.belt) add(this.spine, mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 8), mat(c.belt)), 0, 0.05, 0);
    if (c.sash) { const s = mesh(new THREE.BoxGeometry(0.08, 0.62, 0.42), mat(c.sash)); s.rotation.z = 0.7; add(this.spine, s, 0.02, 0.32, 0); }
    this.neck = add(this.spine, new THREE.Group(), 0, 0.58, 0);
    add(this.neck, mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 6), this.skin), 0, 0.03, 0);
    this.head = add(this.neck, new THREE.Group(), 0, 0.06, 0);
    add(this.head, mesh(new THREE.IcosahedronGeometry(0.21, 2), this.skin), 0, 0.2, 0);
    const cap = mesh(new THREE.SphereGeometry(0.225, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), hair); cap.rotation.x = -0.35; add(this.head, cap, 0, 0.23, -0.02);
    if (c.band) { const b = mesh(new THREE.TorusGeometry(0.205, 0.022, 5, 18), mat(c.band)); b.rotation.x = Math.PI / 2 - 0.35; add(this.head, b, 0, 0.27, -0.01); }
    const eb = mat(0x161012, { flatShading: false });
    this.eyes = [];
    for (const s of [-1, 1]) this.eyes.push(add(this.head, mesh(new THREE.SphereGeometry(0.027, 8, 6), eb, false, false), 0.075 * s, 0.23, 0.188));
    const mm = mat(0x3a1a14, { flatShading: false });
    this.mSmile = add(this.head, mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 12, Math.PI), mm, false, false), 0, 0.15, 0.198); this.mSmile.rotation.z = Math.PI;
    this.mFrown = add(this.head, mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 12, Math.PI), mm, false, false), 0, 0.115, 0.2);
    this.mO = add(this.head, mesh(new THREE.TorusGeometry(0.03, 0.013, 5, 12), mm, false, false), 0, 0.13, 0.2);
    this.mFlat = add(this.head, mesh(new THREE.BoxGeometry(0.07, 0.016, 0.01), mm, false, false), 0, 0.13, 0.205);
    const limb = (len, r0, r1, m) => { const o = mesh(new THREE.CylinderGeometry(r0, r1, len, 7), m); o.position.y = -len / 2; return o; };
    this.arms = []; this.legs = [];
    for (const s of [1, -1]) {
      const sh = add(this.spine, new THREE.Group(), 0.24 * s, 0.52, 0); sh.add(limb(0.3, 0.06, 0.055, shirt));
      const el = add(sh, new THREE.Group(), 0, -0.3, 0); el.add(limb(0.27, 0.055, 0.05, c.bareArms ? this.skin : shirt));
      const hand = add(el, mesh(new THREE.SphereGeometry(0.06, 8, 6), this.skin), 0, -0.3, 0);
      this.arms.push({ sh, el, hand });
      const hp = add(this.hips, new THREE.Group(), 0.1 * s, 0, 0); hp.add(limb(0.4, 0.085, 0.07, pants));
      const kn = add(hp, new THREE.Group(), 0, -0.4, 0); kn.add(limb(0.36, 0.07, 0.06, pants));
      add(kn, mesh(new THREE.BoxGeometry(0.13, 0.08, 0.24), mat(c.shoe)), 0, -0.38, 0.05);
      this.legs.push({ hp, kn });
    }
  }
  pose(p, t = 0) {
    const g = (k, d = 0) => (p[k] ?? d);
    this.hips.position.y = 0.82 + g('hy');
    this.hips.rotation.x = g('hx');
    this.spine.rotation.x = g('sp'); this.spine.rotation.z = g('sz');
    this.head.rotation.x = g('hdx'); this.head.rotation.y = g('hdy'); this.head.rotation.z = g('hdz');
    const A = [['la', 'le'], ['ra', 're']];
    A.forEach(([a, e], i) => { const v = g(a, [0, 0]); const s = i === 0 ? 1 : -1; this.arms[i].sh.rotation.set(v[0], v[2] || 0, (v[1] + 0.08) * s); this.arms[i].el.rotation.x = g(e); });
    const L = [['ll', 'lk'], ['rl', 'rk']];
    L.forEach(([a, k], i) => { const v = g(a, 0); const s = i === 0 ? 1 : -1; this.legs[i].hp.rotation.set(Array.isArray(v) ? v[0] : v, 0, (Array.isArray(v) ? v[1] : 0) * s); this.legs[i].kn.rotation.x = g(k); });
    const mouth = p.mouth || 'smile';
    this.mSmile.visible = mouth === 'smile'; this.mFrown.visible = mouth === 'frown'; this.mO.visible = mouth === 'o'; this.mFlat.visible = mouth === 'flat';
    const blink = ((t + 0.37) % 3.1) < 0.12 ? 0.15 : 1;
    this.eyes.forEach(e => e.scale.y = blink);
    this.skin.color.copy(this.skinBase).lerp(new THREE.Color(0x8fbf6a), g('sick'));
  }
  handWorld(i) { const v = V(0, 0, 0); this.arms[i].hand.getWorldPosition(v); return v; }
}
function mixPose(a, b, k) {
  const o = {}; const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const x = a[key], y = b[key];
    if (key === 'mouth') { o.mouth = k < 0.5 ? (x || 'smile') : (y || 'smile'); continue; }
    if (Array.isArray(x) || Array.isArray(y)) { const xa = x || [0, 0, 0], ya = y || [0, 0, 0]; o[key] = [0, 1, 2].map(i => lerp(xa[i] || 0, ya[i] || 0, k)); }
    else o[key] = lerp(x || 0, y || 0, k);
  }
  return o;
}
const P = {
  stand: { la: [0, 0.05], ra: [0, 0.05], le: -0.15, re: -0.15 },
  kneel: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.3, 0.1], ra: [-0.3, 0.1], le: -0.4, re: -0.4, sp: 0.1 },
  kneelLook: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.7, 0.1], ra: [-0.7, 0.1], le: -0.6, re: -0.6, sp: 0.35, hdx: 0.35 },
  scoop: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.3, 0.1], le: -0.4, ra: [-1.0, 0, 0.3], re: -2.25, sp: 0.05, hdx: -0.05 },
  sick: { la: [-0.55, -0.15], le: -1.5, ra: [-0.55, -0.15], re: -1.5, sp: 0.42, hdx: 0.15, ll: -0.15, lk: 0.25, rl: -0.15, rk: 0.25, hy: -0.04, sick: 1, mouth: 'frown' },
  sit: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-0.4, 0.15], ra: [-0.4, 0.15], le: -0.9, re: -0.9, sp: 0.05 },
  sitWait: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-0.75, -0.2], ra: [-0.75, -0.2], le: -1.0, re: -1.0, sp: 0.18, hdx: 0.15 },
  pour: { la: [-0.2, 0.08], le: -0.3, ra: [-1.7, 0.0, 0.2], re: -0.5, sp: 0.1, hdx: 0.15 },
  place: { la: [-1.1, 0.0], le: -0.5, ra: [-1.1, 0.0], re: -0.5, sp: 0.25, hdx: 0.3 },
  shrug: { la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'flat' },
  think: { la: [-0.2, 0.06], le: -0.2, ra: [-0.9, -0.2], re: -2.1, hdz: -0.12, hdx: -0.1, mouth: 'flat' },
  jump: { la: [-2.4, 0.5], le: -0.3, ra: [-2.4, 0.5], re: -0.3, sp: -0.28, hdx: -0.2, mouth: 'o', ll: -0.3, lk: 0.5, rl: 0.2, rk: 0.4, hy: -0.06 },
  stickR: { la: [-0.2, 0.06], le: -0.2, ra: [-0.9, 0.1], re: -0.6, sp: 0.15, hdx: 0.2 },
  cross: { hy: -0.64, ll: [-1.45, 0.6], lk: 2.3, rl: [-1.45, 0.6], rk: 2.3, la: [-0.5, 0.0], ra: [-0.8, 0.05, 0.2], le: -1.2, re: -1.0, sp: 0.18, hdx: 0.35 },
  cupLow: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-0.7, -0.25], ra: [-0.7, -0.25], le: -0.9, re: -0.9, sp: 0.12, hdx: 0.2 },
  cupUp: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-1.2, -0.3], ra: [-1.2, -0.3], le: -1.95, re: -1.95, sp: -0.05, hdx: -0.25, mouth: 'flat' },
};
function walkPose(ph) { const s = Math.sin(ph); return { ll: s * 0.45, rl: -s * 0.45, lk: Math.max(0, -Math.cos(ph)) * 0.6, rk: Math.max(0, Math.cos(ph)) * 0.6, la: [-s * 0.4, 0.05], ra: [s * 0.4, 0.05], le: -0.3, re: -0.3, hy: -Math.abs(Math.cos(ph)) * 0.03 }; }

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const sage = new Char({ skin: 0xb07a50, shirt: 0xf1e9d6, pants: 0xf1e9d6, hair: 0x1a1414, shoe: 0x6b4a2b, sash: 0xe08a28 });

// ---------- pond ----------
const pondW = waterBox(PITS.pond, -0.06, 0x7a6038, 0.72);
const pondMic = swarm(9, [-1.3, 1.3, -1.0, -0.25, 1.75, 1.85], 1.0, 11);
const pondSpecks = [];
{ const r = rng(5); for (let i = 0; i < 70; i++) { const m = mesh(new THREE.SphereGeometry(0.012 + r() * 0.015, 5, 4), mat(0x4a3420), false, false); add(scene, m, lerp(-1.5, 1.5, r()), lerp(-1.1, -0.1, r()), lerp(1.7, 1.95, r())); pondSpecks.push(m); } }

// ---------- basin ----------
const BP = PITS.basin;
const basinW = waterBox(BP, -BP.d + 0.01, 0x7a6038, 0.8);
const sediment = mesh(new THREE.BoxGeometry(BP.x1 - BP.x0 - 0.01, 1, ZF - BP.zb - 0.01), mat(0x4e3519)); scene.add(sediment);
const basinParts = []; { const r = rng(77); for (let i = 0; i < 110; i++) { const m = mesh(new THREE.SphereGeometry(0.014 + r() * 0.02, 5, 4), mat(0x3e2812), false, false); m.userData = { x: lerp(BP.x0 + 0.08, BP.x1 - 0.08, r()), y: lerp(-0.7, -0.08, r()), z: lerp(1.75, 1.96, r()), d: r(), fine: r() < 0.22 }; scene.add(m); basinParts.push(m); } }
const settleArrows = arrows(3, 0xe07a1f, 0.42);

// ---------- props: gourd ----------
function gourd() { const g = new THREE.Group(); const m = mat(0xc9a15a); add(g, mesh(new THREE.SphereGeometry(0.12, 10, 8), m), 0, 0, 0); add(g, mesh(new THREE.SphereGeometry(0.075, 8, 6), m), 0, 0.14, 0); add(g, mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.09, 6), m), 0, 0.23, 0); scene.add(g); return g; }
const theGourd = gourd();
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a40, transparent: true, opacity: 0.85, roughness: 0.2 })); scene.add(stream);
function setStream(a, b, color) { const d = b.clone().sub(a); stream.position.copy(a).addScaledVector(d, 0.5); stream.scale.set(1, d.length(), 1); stream.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); stream.material.color.set(color); stream.visible = true; }

// ---------- filter ----------
const FX = 9, FZ = 1.25, BAG_TOP = 1.78, BAG_H = 0.82, RT = 0.33, RB = 0.11;
const rAt = h => RB + (RT - RB) * h / BAG_H; const bagBottom = BAG_TOP - BAG_H;
{
  const stick = mat(0x7a5532);
  const apex = V(FX, 2.25, FZ - 0.05);
  for (const [dx, dz] of [[-0.75, 0.35], [0.75, 0.35], [0, -0.75]]) {
    const foot = V(FX + dx, 0, FZ + dz); const d = apex.clone().sub(foot); const len = d.length() + 0.25;
    const s = mesh(new THREE.CylinderGeometry(0.03, 0.04, len, 6), stick); s.position.copy(foot).addScaledVector(d.clone().normalize(), len / 2); s.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); scene.add(s);
  }
  // strings
  for (const a of [Math.PI * 0.6, Math.PI * 1.4, Math.PI]) { const p = V(FX + Math.sin(a) * RT, BAG_TOP, FZ + Math.cos(a) * RT); const d = apex.clone().sub(p); const s = mesh(new THREE.CylinderGeometry(0.006, 0.006, d.length(), 4), mat(0x3a2a1a), false, false); s.position.copy(p).addScaledVector(d, 0.5); s.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); scene.add(s); }
  const bag = mesh(new THREE.CylinderGeometry(RT, RB, BAG_H, 18, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9c6b3e, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }));
  add(scene, bag, FX, bagBottom + BAG_H / 2, FZ);
  const rim = mesh(new THREE.TorusGeometry(RT, 0.02, 5, 20, Math.PI), mat(0x6b4426)); rim.rotation.x = Math.PI / 2; rim.rotation.z = 0; add(scene, rim, FX, BAG_TOP, FZ); rim.rotation.set(Math.PI / 2, 0, Math.PI);
  const neck = mesh(new THREE.CylinderGeometry(RB, 0.035, 0.1, 10), mat(0x9c6b3e)); add(scene, neck, FX, bagBottom - 0.05, FZ);
}
const gravelTex = canvasTex(256, 256, spots('#8d8a83', '#5d5a55', 90, 6, 14, 3), [2, 1]);
const sandTex = canvasTex(256, 256, spots('#d9b56c', '#b8914a', 260, 1, 2.5, 4), [2, 1]);
const coalTex = canvasTex(256, 256, spots('#2a2522', '#0e0c0b', 70, 7, 15, 9), [2, 1]);
const layers = [];
function layer(h0, h1, tex) {
  const g = new THREE.Group(); g.position.set(FX, bagBottom + h0, FZ); scene.add(g);
  const hh = h1 - h0;
  const side = mesh(new THREE.CylinderGeometry(rAt(h1) - 0.01, rAt(h0) - 0.01, hh, 18, 1, false, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, flatShading: true }), false, true); side.position.y = hh / 2; g.add(side);
  const sh = new THREE.Shape(); sh.moveTo(-rAt(h0) + 0.01, 0); sh.lineTo(rAt(h0) - 0.01, 0); sh.lineTo(rAt(h1) - 0.01, hh); sh.lineTo(-rAt(h1) + 0.01, hh); sh.closePath();
  const face = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), false, true); face.position.z = 0.002; g.add(face);
  // chunky pebbles on cut face for texture depth
  layers.push(g); g.scale.y = 0.001; g.visible = false; return g;
}
layer(0.0, 0.22, gravelTex); layer(0.22, 0.44, sandTex); layer(0.44, 0.62, coalTex);
// collecting bowl (cutaway)
const bowl = new THREE.Group(); bowl.position.set(FX, 0, FZ); scene.add(bowl);
{
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.85, side: THREE.DoubleSide, flatShading: true });
  add(bowl, mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.24, 18, 1, true, Math.PI / 2, Math.PI), wood), 0, 0.12, 0);
  const base = mesh(new THREE.CircleGeometry(0.22, 18, 0, Math.PI), wood); base.rotation.x = -Math.PI / 2; base.rotation.z = Math.PI; add(bowl, base, 0, 0.005, 0);
}
const bowlWaterM = new THREE.MeshStandardMaterial({ color: 0x7cc3dc, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
const bowlWater = new THREE.Group(); bowl.add(bowlWater);
{
  const h = 0.2; const side = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.22, h, 18, 1, false, Math.PI / 2, Math.PI), bowlWaterM); side.position.y = h / 2; bowlWater.add(side);
  const sh = new THREE.Shape(); sh.moveTo(-0.22, 0); sh.lineTo(0.22, 0); sh.lineTo(0.29, h); sh.lineTo(-0.29, h); sh.closePath(); const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), bowlWaterM); f.position.z = 0.003; bowlWater.add(f);
  side.renderOrder = f.renderOrder = 6;
}
const bowlMic = swarm(4, [FX - 0.17, FX + 0.17, 0.05, 0.15, FZ - 0.02, FZ - 0.0], 0.2, 31);
const drops = Array.from({ length: 6 }, () => { const m = mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8fd0ea, roughness: 0.1 }), false, false); m.scale.y = 1.4; scene.add(m); return m; });
const flowArrows = arrows(3, 0x3fa0e8, 0.32);

// ---------- fire ----------
const FIRE = V(14, 0, 1.0);
{
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; rock(FIRE.x + Math.cos(a) * 0.42, 0.06, FIRE.z + Math.sin(a) * 0.42, 0.1, 0x6f6a62, i + 500); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const l = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 6), mat(0x5a3a1e)); l.position.set(FIRE.x + Math.cos(a) * 0.12, 0.2, FIRE.z + Math.sin(a) * 0.12); l.lookAt(FIRE.x, 0.55, FIRE.z); l.rotateX(Math.PI / 2); scene.add(l); }
}
const flames = []; { const cols = [0xff6a1a, 0xff9a2a, 0xffd25a]; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12 - i * 0.015, 0.5 - i * 0.05, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.92 })); f.userData.ph = i * 1.3; f.userData.off = V((i % 3 - 1) * 0.07, 0, ((i * 7) % 3 - 1) * 0.06); scene.add(f); flames.push(f); } }
const fireLight = new THREE.PointLight(0xff8a3a, 0, 7, 1.6); fireLight.position.set(FIRE.x, 0.6, FIRE.z + 0.2); scene.add(fireLight);
function updFire(t, on = 1) {
  flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 11 + f.userData.ph) + 0.12 * Math.sin(t * 23 + i); f.visible = on > 0.01; f.scale.set(on, k * on, on); f.position.set(FIRE.x + f.userData.off.x, 0.12 + (0.25 - i * 0.02) * k * on, FIRE.z + f.userData.off.z); f.rotation.y = t * 2 + i; });
  fireLight.intensity = on * (2.6 + 0.6 * Math.sin(t * 13) + 0.3 * Math.sin(t * 29));
}
// stones that heat up
function hotStone(c, seed, r = 0.09) { const m = mesh(new THREE.DodecahedronGeometry(r, 0), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true, emissive: 0xff3a08, emissiveIntensity: 0 })); const rr = rng(seed); m.rotation.set(rr() * 3, rr() * 3, rr() * 3); scene.add(m); return m; }
const hot = [0, 1, 2, 3].map(i => hotStone(0xb9b0a0, 600 + i));
const hotHome = [V(FIRE.x - 0.22, 0.08, FIRE.z + 0.18), V(FIRE.x + 0.2, 0.08, FIRE.z + 0.2), V(FIRE.x - 0.1, 0.08, FIRE.z + 0.28), V(FIRE.x + 0.06, 0.08, FIRE.z + 0.3)];
const wetStone = hotStone(0x3a5266, 700, 0.14); wetStone.material.roughness = 0.35;
const frags = Array.from({ length: 12 }, (_, i) => { const m = mesh(new THREE.TetrahedronGeometry(0.04 + (i % 3) * 0.015, 0), mat(0x46525e), false, false); scene.add(m); return m; });
const fragV = (() => { const r = rng(91); return frags.map(() => V((r() - 0.5) * 3, 1.5 + r() * 2.2, (r() - 0.2) * 2.2)); })();
const flash = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0, depthWrite: false })); scene.add(flash);
const dust = puffs(8, 0xd8cfc0);
const stick = mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.9, 5), mat(0x7a5532)); scene.add(stick);

// ---------- cutaway stone close-up ----------
const CS = V(30, 1.0, 0.8);
const cutStone = new THREE.Group(); cutStone.position.copy(CS); scene.add(cutStone);
{
  const shell = mesh(new THREE.SphereGeometry(0.75, 10, 8, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.5, flatShading: true, side: THREE.DoubleSide })); shell.scale.y = 0.75; cutStone.add(shell);
  const face = mesh(new THREE.CircleGeometry(0.75, 10), mat(0x8c8f8c)); face.scale.y = 0.75; face.position.z = 0.001; cutStone.add(face);
}
const pores = []; { const r = rng(8); for (let i = 0; i < 16; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 0.55; const m = new THREE.Mesh(new THREE.CircleGeometry(0.035 + r() * 0.03, 10), new THREE.MeshBasicMaterial({ color: 0x3d8fe0 })); m.position.set(Math.cos(a) * rr, Math.sin(a) * rr * 0.75, 0.004); cutStone.add(m); pores.push(m); } }
const crack = new THREE.Group(); cutStone.add(crack);
{ const pts = [[-0.62, 0.32], [-0.35, 0.18], [-0.18, 0.26], [0.02, 0.04], [0.2, 0.1], [0.36, -0.12], [0.62, -0.2]]; for (let i = 0; i < pts.length - 1; i++) { const a = V(pts[i][0], pts[i][1], 0.006), b = V(pts[i + 1][0], pts[i + 1][1], 0.006); const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.BoxGeometry(d.length(), 0.03, 0.002), new THREE.MeshBasicMaterial({ color: 0x111111 })); m.position.copy(a).addScaledVector(d, 0.5); m.rotation.z = Math.atan2(d.y, d.x); m.userData.i = i; crack.add(m); } }
const poreSteam = puffs(16, 0xffffff);
const csArrows = arrows(4, 0xffffff, 0.35);
const csGlow = new THREE.PointLight(0xff7030, 0, 4, 1.5); csGlow.position.set(CS.x, CS.y - 0.9, CS.z + 0.5); scene.add(csGlow);

// ---------- boiling pit ----------
const PP = PITS.pit;
{
  const hide = new THREE.MeshStandardMaterial({ color: 0xa8774a, roughness: 0.9, side: THREE.DoubleSide });
  const w = PP.x1 - PP.x0, d = ZF - PP.zb;
  const fl = mesh(new THREE.PlaneGeometry(w - 0.02, d), hide); fl.rotation.x = -Math.PI / 2; add(scene, fl, (PP.x0 + PP.x1) / 2, -PP.d + 0.006, (PP.zb + ZF) / 2);
  const bk = mesh(new THREE.PlaneGeometry(w - 0.02, PP.d + 0.06), hide); add(scene, bk, (PP.x0 + PP.x1) / 2, -PP.d / 2 + 0.03, PP.zb + 0.006);
  for (const x of [PP.x0 + 0.006, PP.x1 - 0.006]) { const s = mesh(new THREE.PlaneGeometry(d, PP.d + 0.06), hide); s.rotation.y = Math.PI / 2; add(scene, s, x, -PP.d / 2 + 0.03, (PP.zb + ZF) / 2); }
  const lip = mesh(new THREE.BoxGeometry(w + 0.12, 0.04, 0.12), hide); add(scene, lip, (PP.x0 + PP.x1) / 2, 0.02, PP.zb - 0.02);
}
const pitW = waterBox(PP, -0.12, 0x3c9be0, 0.5);
const pitMic = swarm(6, [PP.x0 + 0.2, PP.x1 - 0.2, -0.6, -0.25, 1.82, 1.9], 0.6, 51);
const bubbles = []; { const r = rng(13); for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012 + r() * 0.018, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.7, roughness: 0.1 })); m.userData = { x: lerp(PP.x0 + 0.1, PP.x1 - 0.1, r()), z: lerp(1.75, 1.95, r()), ph: r(), sp: 0.6 + r() * 0.6 }; m.renderOrder = 7; scene.add(m); bubbles.push(m); } }
const pitStones = [0, 1, 2].map(i => hot[i]);
const steam = puffs(14, 0xffffff);
const upArrows = arrows(3, 0xdddddd, 0.4);
const ringBg = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthTest: false })); ringBg.renderOrder = 30; scene.add(ringBg);
const ringFg = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 48, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })); ringFg.renderOrder = 31; scene.add(ringFg);
let ringK = -1; function setRing(k, pos, s) { ringBg.visible = ringFg.visible = s > 0.01; if (!ringBg.visible) return; ringBg.position.copy(pos); ringFg.position.copy(pos); ringBg.scale.setScalar(s); ringFg.scale.setScalar(s); const kk = Math.round(k * 60) / 60; if (kk !== ringK) { ringK = kk; ringFg.geometry.dispose(); ringFg.geometry = new THREE.TorusGeometry(0.28, 0.04, 8, 48, Math.max(0.01, kk * Math.PI * 2)); } ringFg.rotation.z = Math.PI / 2; ringFg.scale.x = -s; }
// ghost pot
const ghostPot = new THREE.Group(); scene.add(ghostPot);
{ const gm = new THREE.MeshStandardMaterial({ color: 0xc8703a, transparent: true, opacity: 0.0, roughness: 0.7, depthWrite: false }); ghostPot.userData.m = gm; const pts = []; for (let i = 0; i <= 10; i++) { const y = i / 10; pts.push(new THREE.Vector2(0.18 + Math.sin(y * Math.PI) * 0.12 - (y > 0.85 ? 0.05 : 0), y * 0.4)); } const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), gm); ghostPot.add(pot); const xm = new THREE.MeshBasicMaterial({ color: 0xd8312a, transparent: true, opacity: 0, depthTest: false }); ghostPot.userData.x = xm; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.02), xm); b.rotation.z = 0.75 * s; b.position.y = 0.2; b.position.z = 0.3; b.renderOrder = 40; ghostPot.add(b); } }
const cup = new THREE.Group(); { const wood = mat(0x8a5a30); add(cup, mesh(new THREE.CylinderGeometry(0.09, 0.065, 0.1, 10), wood), 0, 0, 0); const w = mesh(new THREE.CircleGeometry(0.082, 10), new THREE.MeshStandardMaterial({ color: 0x8fd0ea, roughness: 0.1 })); w.rotation.x = -Math.PI / 2; add(cup, w, 0, 0.04, 0); } scene.add(cup);
const cupSteam = puffs(4, 0xffffff);

// ---------- India room ----------
const IX = 60;
const room = new THREE.Group(); room.position.set(IX, 0, 0); scene.add(room);
{
  const wallM = mat(0xc99a66), floorM = mat(0x8a6038);
  add(room, mesh(new THREE.BoxGeometry(6, 0.06, 5), floorM), 0, 0.03, -0.5);
  // back wall with arched window (built from pieces)
  add(room, mesh(new THREE.BoxGeometry(2.2, 3.2, 0.25), wallM), -1.9, 1.6, -2.3);
  add(room, mesh(new THREE.BoxGeometry(2.2, 3.2, 0.25), wallM), 1.9, 1.6, -2.3);
  add(room, mesh(new THREE.BoxGeometry(1.6, 1.0, 0.25), wallM), 0, 0.5, -2.3);
  const top = mesh(new THREE.BoxGeometry(1.6, 1.0, 0.25), wallM); add(room, top, 0, 2.7, -2.3);
  for (const s of [-1, 1]) { const a = mesh(new THREE.BoxGeometry(0.45, 0.5, 0.25), wallM); a.rotation.z = 0.7 * s; add(room, a, 0.62 * s, 2.15, -2.3); }
  add(room, mesh(new THREE.BoxGeometry(0.25, 3.2, 5), wallM), -3, 1.6, -0.3);
  add(room, mesh(new THREE.BoxGeometry(0.25, 3.2, 5), wallM), 3, 1.6, -0.3);
  add(room, mesh(new THREE.BoxGeometry(6.2, 0.2, 5), mat(0x7a5232)), 0, 3.2, -0.3);
  // table & manuscript
  add(room, mesh(new THREE.BoxGeometry(1.1, 0.06, 0.6), mat(0x6b4426)), 0.35, 0.36, 0.35);
  for (const x of [-0.15, 0.85]) for (const z of [0.12, 0.58]) add(room, mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), mat(0x5a3820)), x, 0.18, z);
  const leaf = mat(0xd8bd7a);
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.BoxGeometry(0.62, 0.012, 0.1), leaf); l.rotation.y = (i % 2 - 0.5) * 0.06; add(room, l, 0.55, 0.4 + i * 0.013, 0.48); }
  const open = mesh(new THREE.BoxGeometry(0.62, 0.008, 0.1), leaf); add(room, open, 0.3, 0.395, 0.3); open.rotation.y = -0.1;
  for (let i = 0; i < 4; i++) add(room, mesh(new THREE.BoxGeometry(0.4 - i * 0.05, 0.003, 0.008), mat(0x3a2618)), 0.27, 0.4, 0.27 + i * 0.02);
  // oil lamp
  add(room, mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.05, 10), mat(0xb5652e)), -0.05, 0.415, 0.5);
}
const lampFlame = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 6), new THREE.MeshBasicMaterial({ color: 0xffc04a })); scene.add(lampFlame); lampFlame.position.set(IX - 0.05, 0.48, 0.5);
const lampLight = new THREE.PointLight(0xffa850, 0, 5, 1.4); lampLight.position.set(IX - 0.05, 0.7, 0.6); scene.add(lampLight);
const iconA = new THREE.Group(), iconB = new THREE.Group(); scene.add(iconA); scene.add(iconB);
{ // icon A: pot on fire
  const pts = []; for (let i = 0; i <= 8; i++) { const y = i / 8; pts.push(new THREE.Vector2(0.1 + Math.sin(y * Math.PI) * 0.06, y * 0.18)); }
  add(iconA, mesh(new THREE.LatheGeometry(pts, 12), mat(0xc0652e), false, false), 0, 0.06, 0);
  for (let i = 0; i < 3; i++) add(iconA, new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), new THREE.MeshBasicMaterial({ color: [0xff6a1a, 0xffa030, 0xffd25a][i] })), (i - 1) * 0.06, 0.0, 0);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.26, 24), new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.85 })); disc.position.set(0, 0.1, -0.12); iconA.add(disc);
  // icon B: layered filter
  const cols = [0x2a2522, 0xd9b56c, 0x8d8a83]; cols.forEach((c, i) => add(iconB, mesh(new THREE.CylinderGeometry(0.13 - i * 0.025, 0.11 - i * 0.025, 0.07, 14), mat(c), false, false), 0, 0.16 - i * 0.075, 0));
  add(iconB, new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3fa0e8 })), 0, -0.04, 0);
  const disc2 = disc.clone(); disc2.position.set(0, 0.08, -0.15); iconB.add(disc2);
}

// ---------- shot table ----------
// each: [t0, t1, camFrom, lookFrom, camTo, lookTo, fov]
let SHOTS = [];
function buildShots() {
  const tCakil = WT('çakıl'), tKum = WT('kum', tCakil), tKomur = WT('kömürü'), tMik = WT('mikroplar', 29), tPat = WT('patlar'), tKiz = WT('kızgın', 48), tDak = WT('dakika', 52), tKay = WT('kaynat', 62), tSuz = WT('kumdan', 63);
  Object.assign(T, { tCakil, tKum, tKomur, tMik, tPat, tKiz, tDak, tKay, tSuz });
  SHOTS = [
    [0.0, 3.45, V(-1.3, 1.7, 7.6), V(-1.15, 0.25, 0.9), V(-1.3, 1.35, 6.6), V(-1.2, 0.2, 0.9), 42, 'day'],
    [3.45, 6.35, V(0.15, -0.35, 3.9), V(0.0, -0.55, 1.6), V(0.0, -0.45, 3.35), V(0.0, -0.6, 1.6), 42, 'day'],
    [6.35, 8.6, V(-1.5, 1.05, 5.2), V(-1.9, 0.8, 1.15), V(-1.55, 1.0, 4.8), V(-1.9, 0.8, 1.15), 42, 'day'],
    [8.6, 13.6, V(5.6, 1.2, 6.6), V(5.55, 0.25, 1.3), V(5.55, 0.8, 5.4), V(5.55, -0.05, 1.4), 42, 'day'],
    [13.6, 16.6, V(5.1, -0.2, 3.05), V(5.1, -0.35, 1.6), V(5.1, -0.25, 2.75), V(5.1, -0.38, 1.6), 42, 'day'],
    [16.6, 22.62, V(9.3, 1.45, 4.7), V(9.2, 1.15, 1.2), V(9.2, 1.45, 4.1), V(9.15, 1.25, 1.2), 42, 'day'],
    [22.62, 27.05, V(8.9, 1.5, 4.2), V(9.2, 1.1, 1.2), V(9.0, 1.4, 5.3), V(9.25, 1.0, 1.2), 42, 'day'],
    [27.05, 31.65, V(9.0, 0.34, 2.3), V(9.0, 0.12, 1.2), V(9.0, 0.24, 1.8), V(9.0, 0.1, 1.2), 42, 'day'],
    [31.65, 38.85, V(14.55, 1.5, 5.8), V(14.5, 0.8, 1.0), V(14.5, 1.4, 5.1), V(14.5, 0.85, 1.0), 42, 'day'],
    [38.85, 41.45, V(14.1, 0.95, 3.3), V(14.0, 0.2, 1.05), V(14.05, 0.85, 2.95), V(14.0, 0.2, 1.05), 42, 'day'],
    [41.45, 45.4, V(14.3, 1.3, 4.9), V(14.45, 0.55, 1.0), V(14.35, 1.2, 4.5), V(14.45, 0.5, 1.0), 42, 'day'],
    [45.4, 47.2, V(30.0, 1.0, 3.9), V(30.0, 1.0, 0.8), V(30.0, 1.0, 3.5), V(30.0, 1.0, 0.8), 42, 'day'],
    [47.2, 51.35, V(15.9, 2.3, 8.8), V(15.9, 0.35, 1.0), V(16.0, 2.1, 8.2), V(16.0, 0.3, 1.0), 42, 'day'],
    [51.35, 57.0, V(17.1, 0.2, 4.1), V(17.1, -0.15, 1.4), V(17.1, 0.15, 3.5), V(17.1, -0.12, 1.4), 42, 'day'],
    [57.0, 65.85, V(IX + 0.9, 1.35, 3.4), V(IX + 0.25, 0.95, 0.1), V(IX + 0.6, 1.25, 2.8), V(IX + 0.25, 0.95, 0.2), 42, 'in'],
    [65.85, 73.2, V(15.7, 0.8, 3.9), V(15.6, 0.5, 1.2), V(15.9, 1.4, 6.4), V(15.8, 0.45, 1.2), 42, 'dusk'],
  ];
}
const T = {};
const DUR = 73.0;

function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

function setLook(mode) {
  if (mode === 'day') { scene.background = SKY_DAY; scene.fog.color.set(0xd8e3ee); scene.fog.near = 18; scene.fog.far = 55; hemi.color.set(0xe8eeff); hemi.groundColor.set(0x5b4a33); hemi.intensity = 1.25; sun.color.set(0xfff4e6); sun.intensity = 2.4; renderer.toneMappingExposure = 1.05; }
  if (mode === 'dusk') { scene.background = SKY_DUSK; scene.fog.color.set(0xd9a08a); scene.fog.near = 12; scene.fog.far = 45; hemi.color.set(0x9aa0d8); hemi.groundColor.set(0x4a3020); hemi.intensity = 0.8; sun.color.set(0xffa060); sun.intensity = 1.6; renderer.toneMappingExposure = 1.0; }
  if (mode === 'in') { scene.background = SKY_IN; scene.fog.color.set(0x2a1a12); scene.fog.near = 30; scene.fog.far = 80; hemi.color.set(0xffd2a0); hemi.groundColor.set(0x3a2416); hemi.intensity = 0.55; sun.color.set(0xffc080); sun.intensity = 1.2; renderer.toneMappingExposure = 1.0; }
}

// ---------- per-frame update ----------
const tmp = V(0, 0, 0);
function hideAll() {
  [theGourd, stream, ghostPot, cup, stick, flash, ringBg, ringFg, iconA, iconB].forEach(o => o.visible = false);
  [...settleArrows, ...flowArrows, ...csArrows, ...upArrows].forEach(a => a.visible = false);
  [...drops, ...frags].forEach(o => o.visible = false);
  [...steam, ...dust, ...poreSteam, ...cupSteam].forEach(s => s.visible = false);
  bubbles.forEach(b => b.visible = false);
  sage.root.visible = false; hero.root.visible = true;
}
function placeArrow(a, pos, dirAngle, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.rotation.set(0, 0, dirAngle); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();

  // ---- pond + microbes
  const pondVis = (t < 8.8 || t > 72) ? 1 : 0;
  updSwarm(pondMic, t, si === 1 ? pop(t, 3.6, 0.5) : (si === 0 || si === 2 ? 1 : 0));
  pondSpecks.forEach((m, i) => m.position.y += 0);

  // ---- hero by shot
  let pose = P.stand, pos = V(0, 0, 0), ry = 0;
  if (t < 6.35) {
    const wk = clamp((t - 0.1) / 1.9);
    if (wk < 1) { pos.set(lerp(-3.3, -2.0, wk), 0, 1.15); ry = Math.PI / 2; pose = walkPose(t * 8.5); }
    else { pos.set(-2.0, 0, 1.15); ry = Math.PI / 2 - 0.55; pose = mixPose(P.stand, P.kneelLook, ss(2.0, 2.6, t)); }
  } else if (t < 8.6) {
    pos.set(-2.0, 0, 1.15); ry = Math.PI / 2 - 0.75;
    const tS = 7.3;
    pose = t < tS ? mixPose(P.kneelLook, P.scoop, ss(6.35, 6.9, t)) : mixPose(mixPose(P.scoop, P.kneel, 0.3), P.sick, ss(tS, tS + 0.45, t));
    if (t >= tS) { const kk = ss(tS, tS + 0.45, t); pose = mixPose(P.scoop, P.sick, kk); pose.hy = lerp(-0.36, -0.04, kk); pose.sp = P.sick.sp + Math.sin(t * 6) * 0.04 * kk; }
  } else if (t < 16.6) {
    pos.set(6.25, 0, 0.95); ry = -Math.PI / 2 + 0.6;
    if (t < 11.0) pose = mixPose(P.stand, P.pour, ss(8.6, 9.1, t));
    else pose = mixPose(P.pour, P.sitWait, ss(11.0, 11.6, t));
    if (t < 11.0) { theGourd.visible = true; const h = hero; h.root.position.copy(pos); h.root.rotation.y = ry; h.pose(pose, t); h.root.updateMatrixWorld(true); const hw = h.handWorld(1); theGourd.position.copy(hw).add(V(-0.05, 0.02, 0)); theGourd.rotation.z = lerp(0, 2.1, ss(8.7, 9.3, t)); const mouth = theGourd.position.clone().add(V(-0.2, -0.08, 0)); if (t > 9.2 && t < 10.8) setStream(mouth, V(5.25, -0.2 + 0.0, 1.35), 0x7a6038); }
  } else if (t < 27.05) {
    pos.set(9.85, 0, 0.95); ry = -Math.PI / 2 + 0.35;
    if (t < 22.62) {
      const pk = Math.max(pop(t, T.tCakil - 0.4, 0.9), 0) ; pose = mixPose(P.stand, P.place, 0.5 + 0.5 * Math.sin(clamp((t - 16.6) / 5.8) * Math.PI * 4 - 1.5));
    } else {
      pose = mixPose(P.place, P.pour, ss(22.62, 23.0, t));
      theGourd.visible = true; const h = hero; h.root.position.copy(pos); h.root.rotation.y = ry; h.pose(pose, t); h.root.updateMatrixWorld(true); const hw = h.handWorld(1); theGourd.position.copy(hw).add(V(-0.04, 0.02, 0)); theGourd.rotation.z = lerp(0, 2.0, ss(22.7, 23.2, t));
      const mouth = theGourd.position.clone().add(V(-0.19, -0.08, 0));
      if (t > 23.0 && t < 25.8) setStream(mouth, V(FX + 0.05, BAG_TOP - 0.15, FZ - 0.05), 0x8a6a40);
    }
  } else if (t < 31.65) {
    pos.set(9.85, 0, 0.95); ry = -Math.PI / 2 + 0.35; pose = P.stand;
  } else if (t < 41.45) {
    pos.set(15.0, 0, 1.25); ry = -0.55;
    if (t < 34.9) pose = mixPose(P.stand, P.think, ss(31.7, 32.3, t));
    else if (t < 38.85) pose = mixPose(P.think, P.shrug, ss(34.9, 35.4, t));
    else pose = mixPose(P.shrug, P.stickR, ss(38.85, 39.3, t));
  } else if (t < 47.2) {
    pos.set(15.0, 0, 1.25); ry = -0.55;
    const tp = T.tPat;
    if (t < tp) pose = P.stickR;
    else { pose = mixPose(P.stickR, P.jump, ss(tp, tp + 0.18, t)); const jb = ss(tp, tp + 0.4, t); pos.x += 0.12 * jb; pos.y = Math.sin(clamp((t - tp) / 0.45) * Math.PI) * 0.15; }
  } else if (t < 51.35) {
    pos.set(15.15, 0, 1.3); ry = -0.25;
    pose = t < T.tKiz ? mixPose(P.stand, P.place, 0.5 + 0.5 * Math.sin((t - 47.2) * 3)) : mixPose(P.stickR, P.pour, 0.5 + 0.5 * Math.sin((t - T.tKiz) * 5));
  } else if (t < 57) {
    pos.set(18.45, 0, 1.0); ry = -0.8; pose = P.sitWait;
  } else if (t < 65.85) {
    hero.root.visible = false;
  } else {
    pos.set(15.55, 0, 1.2); ry = 0.25;
    const tI = WT('ilk', 68), tK = WT('korkmadan', 69);
    pose = t < tI ? P.cupLow : mixPose(P.cupLow, P.cupUp, ss(tI, tK + 0.3, t));
    if (t > tK + 0.9) pose = Object.assign({}, pose, { mouth: 'smile' });
  }
  if (hero.root.visible) { hero.root.position.copy(pos); hero.root.rotation.y = ry; hero.pose(pose, t); hero.root.updateMatrixWorld(true); }

  // ---- basin
  {
    const fill = ss(9.2, 10.8, t);
    basinW.userData.set(lerp(-BP.d + 0.01, -0.08, t < 8.6 ? 0 : fill));
    const settle = clamp((t - 11.3) / 2.2);
    const col = new THREE.Color(0x7a6038).lerp(new THREE.Color(0x9fae92), ss(11.3, 13.8, t));
    basinW.material.color.copy(col); basinW.material.opacity = lerp(0.8, 0.6, ss(11.3, 13.8, t));
    const sh = 0.01 + 0.11 * settle; sediment.scale.y = sh; sediment.position.set((BP.x0 + BP.x1) / 2, -BP.d + sh / 2, (BP.zb + ZF) / 2); sediment.visible = t > 8.6;
    basinParts.forEach(m => { const u = m.userData; const top = lerp(-BP.d, -0.08, fill); m.visible = t > 9.0 && u.y < top; const fall = u.fine ? 0.25 * settle : clamp((settle - u.d * 0.5) * 2); const y0 = u.y + Math.sin(t * 0.8 + u.d * 9) * 0.01; m.position.set(u.x + Math.sin(t * 0.4 + u.d * 20) * 0.01, lerp(y0, -BP.d + 0.03 + (u.fine ? 0.4 : 0.05 * u.d), fall), u.z); });
    if (si === 3) settleArrows.forEach((a, i) => placeArrow(a, V(BP.x0 + 0.35 + i * 0.45, -0.18 - ((t * 0.35 + i * 0.13) % 0.25), ZF + 0.05), Math.PI, ss(11.5, 11.9, t) * (1 - ss(13.3, 13.6, t)), 1));
  }

  // ---- filter
  {
    const lt = [T.tCakil - 0.15, T.tKum - 0.15, T.tKomur - 0.15];
    layers.forEach((g, i) => { const v = clamp((t - lt[i]) / 0.6); g.visible = v > 0; g.scale.y = Math.max(0.001, v < 1 ? (1 - Math.pow(1 - v, 3)) : 1); });
    const dripOn = t > 23.9 ? 1 : 0;
    const bowlLvl = ss(23.9, 27.0, t);
    bowlWater.visible = bowlLvl > 0.01; bowlWater.scale.y = Math.max(0.01, bowlLvl * 0.85);
    drops.forEach((d, i) => { if (!dripOn || t > 31.65) return; const ph = ((t - 23.9) * 1.6 + i / drops.length) % 1; d.visible = true; d.position.set(FX, lerp(bagBottom - 0.1, 0.05 + bowlLvl * 0.15, ph * ph), FZ); });
    if (si === 6) flowArrows.forEach((a, i) => placeArrow(a, V(FX - 0.12 + i * 0.12, BAG_TOP - 0.05 - ((t * 0.3 + i * 0.2) % 0.35), FZ + 0.05), Math.PI, ss(24.0, 24.4, t) * (1 - ss(26.6, 27.0, t)), 0.8));
    updSwarm(bowlMic, t, si === 7 ? pop(t, T.tMik, 0.5) : 0, 0, 1);
  }

  // ---- fire & stones
  {
    const fireOn = (t > 31.0) ? 1 : 0;
    updFire(t, fireOn);
    const heat = ss(39.0, 41.2, t);
    hot.forEach((s, i) => { s.visible = t > 31.0; s.position.copy(hotHome[i]); s.material.emissiveIntensity = heat * (1.2 + 0.2 * Math.sin(t * 7 + i)); s.material.color.set(0xb9b0a0).lerp(new THREE.Color(0x8a3a1a), heat * 0.6); });
    // wet stone
    const tp = T.tPat;
    wetStone.visible = t > 41.45 && t < tp;
    wetStone.position.set(FIRE.x, 0.1, FIRE.z + 0.22);
    if (t > tp - 0.8 && t < tp) { const j = (t - (tp - 0.8)) / 0.8; wetStone.position.x += Math.sin(t * 90) * 0.012 * j; wetStone.material.emissiveIntensity = j * 0.6; }
    if (t >= tp && t < tp + 1.6) {
      const dt = t - tp;
      frags.forEach((f, i) => { f.visible = true; const v = fragV[i]; f.position.set(FIRE.x + v.x * dt, Math.max(0.03, 0.12 + v.y * dt - 4.9 * dt * dt), FIRE.z + 0.22 + v.z * dt); f.rotation.set(dt * 9 + i, dt * 7, 0); });
      flash.visible = dt < 0.25; flash.position.set(FIRE.x, 0.15, FIRE.z + 0.25); flash.scale.setScalar(1 + dt * 12); flash.material.opacity = 1 - dt / 0.25;
      dust.forEach((p, i) => { p.visible = true; const a = i / dust.length * 6.28; p.position.set(FIRE.x + Math.cos(a) * dt * 0.7, 0.15 + dt * 0.5 + (i % 3) * 0.08, FIRE.z + 0.25 + Math.sin(a) * dt * 0.4); p.scale.setScalar(0.25 + dt * 0.6); p.material.opacity = 0.7 * (1 - dt / 1.6); });
      if (dt < 0.2) fireLight.intensity += 12 * (1 - dt / 0.2);
    }
    // stick in hand during 38.85-51.35
    if (t > 38.85 && t < 51.35 && hero.root.visible) { stick.visible = true; const hw = hero.handWorld(1); const tip = V(FIRE.x + 0.05, 0.1, FIRE.z + 0.2); if (t > 47.2) { tip.set(lerp(FIRE.x + 0.1, 16.9, 0.5 + 0.5 * Math.sin((t - 47.2) * 3)), 0.15, 1.3); } const d = tip.clone().sub(hw); stick.position.copy(hw).addScaledVector(d, 0.5); stick.scale.y = d.length() / 0.9; stick.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
  }

  // ---- cutaway stone
  {
    const on = si === 11; cutStone.visible = on;
    const k2 = clamp((t - 45.5) / 1.5);
    csGlow.intensity = on ? 3 * k2 + 1 : 0;
    pores.forEach((p, i) => { p.material.color.set(0x3d8fe0).lerp(new THREE.Color(0xffffff), clamp(k2 * 1.6 - i * 0.04)); p.scale.setScalar(1 + k2 * 0.5); });
    crack.children.forEach(c => c.visible = on && k2 > 0.45 + c.userData.i * 0.06);
    if (on) poreSteam.forEach((s, i) => { const p = pores[i]; const ph = clamp(k2 * 1.4 - i * 0.03); s.visible = ph > 0; const dir = V(p.position.x, p.position.y, 0.4).normalize(); s.position.copy(CS).add(p.position).addScaledVector(dir, ph * 0.5); s.scale.setScalar(0.1 + ph * 0.25); s.material.opacity = 0.8 * (1 - ph * 0.6); });
    if (on) csArrows.forEach((a, i) => { const ang = i * Math.PI / 2 + Math.PI / 4; placeArrow(a, V(CS.x + Math.cos(ang) * (0.62 + k2 * 0.15), CS.y + Math.sin(ang) * (0.47 + k2 * 0.12), CS.z + 0.1), ang - Math.PI / 2, clamp(k2 * 2 - 0.2), 1); });
  }

  // ---- stones into pit + boiling
  {
    const drop = [T.tKiz + 0.3, T.tKiz + 0.75, T.tKiz + 1.2];
    const pitTarget = [V(16.75, -0.62, 1.55), V(17.2, -0.62, 1.7), V(17.5, -0.62, 1.5)];
    pitStones.forEach((s, i) => {
      if (t < drop[i]) return; const dt = t - drop[i];
      const a = hotHome[i].clone(), b = pitTarget[i]; const fly = clamp(dt / 0.55);
      const p = a.clone().lerp(V(b.x, 0, b.z), fly); p.y = lerp(a.y, -0.1, fly) + Math.sin(fly * Math.PI) * 0.6;
      if (fly >= 1) { p.set(b.x, lerp(-0.1, b.y, clamp((dt - 0.55) / 0.4)), b.z); }
      s.position.copy(p); s.material.emissiveIntensity *= (1 - clamp((dt - 0.6) / 4)) ;
    });
    const boil = clamp((t - (T.tKiz + 1.6)) / 2.0);
    const boilVis = t > 47.2 && t < 72.3;
    pitW.userData.set(-0.12 + Math.sin(t * 9) * 0.006 * boil);
    const dead = ss(55.0, 56.6, t);
    updSwarm(pitMic, t, (si === 13 || si === 12) ? 1 : 0, dead, 1);
    if (boilVis) {
      const bk = t > 65.85 ? boil * (1 - ss(66, 70, t)) : boil;
      bubbles.forEach(b => { const u = b.userData; const ph = (t * u.sp + u.ph) % 1; b.visible = bk > 0.05 && u.ph < bk + 0.05; b.position.set(u.x + Math.sin(t * 5 + u.ph * 10) * 0.02, lerp(-PP.d + 0.05, -0.14, ph), u.z); });
      steam.forEach((s, i) => { const ph = (t * 0.35 + i / steam.length) % 1; s.visible = bk > 0.05; s.position.set(lerp(PP.x0 + 0.2, PP.x1 - 0.2, ((i * 37) % 14) / 14) + Math.sin(t + i) * 0.1, -0.05 + ph * 1.4, 1.35 + (i % 3) * 0.15); s.scale.setScalar(0.25 + ph * 0.6); s.material.opacity = (si === 13 ? 0.3 : 0.55) * bk * Math.sin(ph * Math.PI); });
      if (si === 13) upArrows.forEach((a, i) => { if (i === 1) return; placeArrow(a, V(16.55 + i * 0.55, -0.05 + ((t * 0.4 + i * 0.2) % 0.4), ZF - 0.1), 0, ss(51.6, 52.0, t) * (1 - ss(56.5, 56.9, t)), 0.9); });
    }
    if (si === 13) { const tD = T.tDak; setRing(clamp((t - tD) / 3.0), V(17.1, 0.22, 1.9), 0.6 * pop(t, tD - 0.1, 0.4) * (1 - ss(56.6, 56.95, t))); }
  }

  // ---- ghost pot (Çömlek daha icat edilmedi)
  if (si === 8) {
    const tc = WT('çömlek', 36);
    const a = pop(t, tc - 0.05, 0.4);
    ghostPot.visible = t > tc - 0.1; ghostPot.position.set(14.25, 1.55, 1.2); ghostPot.scale.setScalar(Math.max(0.001, a)); ghostPot.rotation.y = t * 0.8;
    ghostPot.userData.m.opacity = 0.75 * a; ghostPot.userData.x.opacity = clamp((t - WT('icat', 37)) / 0.25);
    ghostPot.children.slice(1).forEach(b => b.rotation.y = -ghostPot.rotation.y);
  }

  // ---- India
  {
    const on = si === 14; room.visible = on; lampFlame.visible = on; lampLight.intensity = on ? 3.2 + Math.sin(t * 9) * 0.3 : 0;
    if (on) {
      sage.root.visible = true; sage.root.position.set(IX + 0.35, 0, -0.25); sage.root.rotation.y = 0;
      const pz = Object.assign({}, P.cross); pz.re = -1.0 + Math.sin(t * 7) * 0.12; pz.hdx = 0.38 + Math.sin(t * 1.3) * 0.03; if (t > T.tKay - 0.3) { const lk = ss(T.tKay - 0.3, T.tKay + 0.2, t); pz.hdx = lerp(pz.hdx, -0.2, lk); pz.hdy = lerp(0, 0.25, lk); }
      sage.pose(pz, t); lampFlame.scale.y = 1 + Math.sin(t * 17) * 0.15;
      const a = pop(t, T.tKay - 0.1, 0.45), b = pop(t, T.tSuz - 0.1, 0.45);
      iconA.visible = a > 0; iconA.position.set(IX - 0.2, 1.2 + Math.sin(t * 2) * 0.02, 0.4); iconA.scale.setScalar(Math.max(0.001, a) * 1.0);
      iconB.visible = b > 0; iconB.position.set(IX + 0.7, 1.2 + Math.sin(t * 2 + 1) * 0.02, 0.4); iconB.scale.setScalar(Math.max(0.001, b) * 1.0);
      iconA.lookAt(camP); iconB.lookAt(camP);
      // hide hero-world fire light in room
    }
    const fireIsVisible = !on; flames.forEach(f => f.visible = f.visible && fireIsVisible);
  }

  // ---- final: cup
  if (si === 15) {
    cup.visible = true; const l = hero.handWorld(0), r = hero.handWorld(1); cup.position.copy(l).add(r).multiplyScalar(0.5).add(V(0, 0.04, 0.03));
    const tK = WT('korkmadan', 69); cup.rotation.x = -1.1 * ss(tK, tK + 0.6, t);
    cupSteam.forEach((s, i) => { const ph = (t * 0.4 + i / 4) % 1; const fade = 1 - ss(66.5, 69.5, t); s.visible = fade > 0.02; s.position.copy(cup.position).add(V(Math.sin(t + i) * 0.04, 0.08 + ph * 0.35, 0)); s.scale.setScalar(0.08 + ph * 0.15); s.material.opacity = 0.6 * fade * Math.sin(ph * Math.PI); });
  }

  // ---- camera shake at explosion
  const tp = T.tPat;
  if (t >= tp && t < tp + 0.25) { const dt = t - tp; const amp = 0.06 * (1 - dt / 0.25); const f = Math.floor(dt * 30); const sgn = f % 2 ? 1 : -1; camP.x += sgn * amp; camP.y += -sgn * amp * 0.6; }
  camera.position.copy(camP); camera.lookAt(camL);
  if (si === 15 || si === 0) camera.rotateZ(0.0);

  // shadows follow look target
  sun.target.position.copy(camL); sun.position.copy(camL).add(S[7] === 'dusk' ? V(-6, 4, 5) : V(-4, 9, 6)); sun.target.updateMatrixWorld();
  const span = Math.max(2.5, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
  sun.castShadow = S[7] !== 'in';
}

let ready = false;
window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep')||'.')+'/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); ready = true; window.READY = true; window.T = T; });
window.dbg = (t) => { update(t); const r = { cam: camera.position.toArray(), hero: hero.root.position.toArray(), cup: cup.position.toArray() }; return JSON.stringify(r); };
