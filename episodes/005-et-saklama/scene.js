import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const SCALE = parseFloat(params.get('scale') || '1');
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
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

// ================= EPISODE 005: eti saklamak =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-14, 30, -2.8, 0, -30, ZF, grassMat);
{
  const r = rng(42);
  for (let i = 0; i < 40; i++) { const x = -12 + r() * 40; const z = -3.8 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 5); }
  for (let i = 0; i < 10; i++) rock(-5 + r() * 9, 0.05, -1.4 - r() * 2, 0.08 + r() * 0.12, 0x8a857c, i + 90);
}
tree(-3.4, -0.9, 1.2, 77); tree(3.6, -1.2, 1.1, 78);

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const KN = { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55 };
Object.assign(P, {
  shrugF: { la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'frown' },
  nose: { la: [-0.2, 0.06], le: -0.2, ra: [-1.2, -0.25], re: -2.2, hdx: -0.15, hdy: 0.4, mouth: 'frown' },
  kneelHold: { ...KN, la: [-0.9, 0.05], ra: [-0.9, 0.05], le: -0.7, re: -0.7, sp: 0.25, hdx: 0.35 },
  kneelCut: { ...KN, la: [-0.8, 0.0], le: -0.6, ra: [-1.0, -0.1], re: -0.5, sp: 0.35, hdx: 0.4 },
  kneelRaise: { ...KN, la: [-0.9, 0.05], le: -0.7, ra: [-2.4, 0.3], re: -1.2, sp: 0.15, hdx: 0.3 },
  hang: { la: [-2.6, 0.15], le: -0.4, ra: [-2.6, 0.15], re: -0.4, hdx: -0.25, mouth: 'flat' },
  sprinkle: { la: [-0.2, 0.06], le: -0.2, ra: [-1.35, 0.0, 0.2], re: -0.4, sp: 0.15, hdx: 0.25 },
  wave: { la: [-0.2, 0.06], le: -0.2, ra: [-2.0, 0.6], re: -0.5, hdx: 0.0, mouth: 'frown' },
  happy: { la: [-0.4, 0.3], le: -1.6, ra: [-0.4, 0.3], re: -1.6, hdx: -0.1, mouth: 'smile' },
});

// ---------- deer ----------
function makeDeer(lying) {
  const D = new THREE.Group(); scene.add(D);
  const fur = mat(0xa0703e), dark = mat(0x4a2e16), belly = mat(0xe0c49a), ant = mat(0xe6dcc4);
  const b = mesh(new THREE.IcosahedronGeometry(1, 1), fur); b.scale.set(0.6, 0.3, 0.3); add(D, b, 0, lying ? 0.3 : 0.95, 0);
  const nk = mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.45, 6), fur); nk.rotation.z = lying ? -1.3 : -0.5; add(D, nk, 0.6, lying ? 0.33 : 1.2, 0);
  const hd = mesh(new THREE.IcosahedronGeometry(0.15, 1), fur); hd.scale.set(1.35, 0.9, 0.9); const HY = lying ? 0.28 : 1.45, HX = lying ? 0.85 : 0.75; add(D, hd, HX, HY, 0);
  const sn = mesh(new THREE.ConeGeometry(0.07, 0.18, 6), dark); sn.rotation.z = -Math.PI / 2; add(D, sn, HX + 0.2, HY - 0.03, 0);
  for (const s of [-1, 1]) {
    const a1 = mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.35, 5), ant); a1.rotation.set(s * 0.4, 0, lying ? -0.9 : 0.3); add(D, a1, HX - 0.05, HY + (lying ? 0.05 : 0.2), s * 0.08);
    const a2 = mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.18, 5), ant); a2.rotation.set(s * 0.2, 0, lying ? -0.3 : 1.0); add(D, a2, HX - (lying ? 0.18 : 0.12), HY + (lying ? 0.12 : 0.32), s * 0.12);
    const e = mesh(new THREE.ConeGeometry(0.04, 0.12, 5), fur); e.rotation.set(s * 0.6, 0, 0.9); add(D, e, HX - 0.08, HY + 0.05, s * 0.1);
  }
  const legs = [];
  for (const [x, z] of [[-0.38, 0.12], [-0.3, -0.12], [0.35, 0.12], [0.42, -0.12]]) {
    const l = new THREE.Group(); add(D, l, x, lying ? 0.18 : 0.85, z);
    const m = mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.8, 5), fur); m.position.y = -0.4; l.add(m);
    const h = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), dark); h.position.y = -0.8; l.add(h);
    if (lying) l.rotation.x = Math.PI / 2 - 0.15;
    legs.push(l);
  }
  const tl = mesh(new THREE.ConeGeometry(0.05, 0.12, 5), belly); tl.rotation.z = Math.PI / 2 + 0.4; add(D, tl, -0.62, lying ? 0.38 : 1.05, 0);
  D.userData.legs = legs; return D;
}
const deer = makeDeer(true); deer.position.set(-1.5, 0, 0.7); deer.scale.setScalar(0.8);
const deerLive = makeDeer(false); deerLive.scale.setScalar(0.7);

// ---------- drying rack ----------
const RX = 1.0, RZ = 0.1, RY = 1.35;
const wood = mat(0x6b4a2b);
for (const s of [-1, 1]) {
  for (const d of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.6, 6), wood); p.rotation.z = d * 0.18; add(scene, p, RX + s * 0.75 + d * 0.12, 0.75, RZ); }
}
const bar0 = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), wood); bar0.rotation.z = Math.PI / 2; add(scene, bar0, RX, RY, RZ);
const MEAT = 0xb8323a, DRY = 0x5a2418;
const meatMat = new THREE.MeshStandardMaterial({ color: MEAT, roughness: 0.6, flatShading: true, transparent: true, opacity: 1 });
const chunk = new THREE.Group(); scene.add(chunk);
const chunkBody = mesh(new THREE.IcosahedronGeometry(0.3, 1), meatMat); chunkBody.scale.set(1, 1.2, 0.8); chunk.add(chunkBody);
const chunkCord = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), mat(0xd8c8a0)); chunkCord.position.y = 0.42; chunk.add(chunkCord);
const chunkCore = mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0x4aa0e8, roughness: 0.2, transparent: true, opacity: 0.9, depthTest: false })); chunkCore.renderOrder = 15; chunk.add(chunkCore);
chunk.position.set(RX, RY - 0.52, RZ);
const NS = 8;
const strips = Array.from({ length: NS }, (_, i) => {
  const m = new THREE.MeshStandardMaterial({ color: MEAT, roughness: 0.7, flatShading: true });
  const g = new THREE.Group(); const s = mesh(new THREE.BoxGeometry(0.07, 0.5, 0.015), m); s.position.y = -0.27; g.add(s);
  g.userData.m = m; g.position.set(RX - 0.6 + i * (1.2 / (NS - 1)), RY, RZ); scene.add(g); return g;
});
const eggs = Array.from({ length: 12 }, (_, i) => { const m = mesh(new THREE.SphereGeometry(0.008, 6, 4), mat(0xfff8e0), false, false); m.scale.set(1, 1.6, 1); scene.add(m); return m; });
const saltBits = Array.from({ length: 30 }, () => { const m = mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0x444444 }), false, false); scene.add(m); return m; });
const dropsS = Array.from({ length: 8 }, () => { const m = mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshStandardMaterial({ color: 0x4aa0e8, roughness: 0.1 }), false, false); m.scale.y = 1.3; scene.add(m); return m; });
const knife = mesh(new THREE.BoxGeometry(0.14, 0.035, 0.01), new THREE.MeshStandardMaterial({ color: 0x46506a, roughness: 0.2, metalness: 0.2, flatShading: true })); scene.add(knife);
const saltPouch = mesh(new THREE.IcosahedronGeometry(0.06, 1), mat(0xc9a87a)); scene.add(saltPouch);
const board = mesh(new THREE.BoxGeometry(0.6, 0.06, 0.35), mat(0x8d877d)); add(scene, board, -0.5, 0.03, 0.85);
const boardMeat = mesh(new THREE.BoxGeometry(0.4, 0.1, 0.22), meatMat); scene.add(boardMeat);

// fire under rack
const FIRE = V(RX, 0, RZ + 0.05);
for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; rock(FIRE.x + Math.cos(a) * 0.3, 0.05, FIRE.z + Math.sin(a) * 0.3, 0.07, 0x6f6a62, i + 500); }
const logs = []; for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const l = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.4, 6), mat(0x5a3a1e)); l.position.set(FIRE.x + Math.cos(a) * 0.08, 0.13, FIRE.z + Math.sin(a) * 0.08); l.lookAt(FIRE.x, 0.4, FIRE.z); l.rotateX(Math.PI / 2); scene.add(l); logs.push(l); }
const flames = []; { const cols = [0xff6a1a, 0xff9a2a, 0xffd25a]; for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.08 - i * 0.01, 0.3 - i * 0.04, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.92 })); f.userData.ph = i * 1.3; f.userData.off = V((i % 3 - 1) * 0.05, 0, ((i * 7) % 3 - 1) * 0.04); scene.add(f); flames.push(f); } }
const fireLight = new THREE.PointLight(0xff8a3a, 0, 5, 1.6); fireLight.position.set(FIRE.x, 0.4, FIRE.z + 0.2); scene.add(fireLight);
function updFire(t, on) { flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 11 + f.userData.ph) + 0.12 * Math.sin(t * 23 + i); f.visible = on > 0.01; f.scale.set(on, k * on, on); f.position.set(FIRE.x + f.userData.off.x, 0.1 + (0.15 - i * 0.02) * k * on, FIRE.z + f.userData.off.z); f.rotation.y = t * 2 + i; }); fireLight.intensity = on * (2.2 + 0.5 * Math.sin(t * 13)); logs.forEach(l => l.visible = on > 0.01); }
const smoke = puffs(16, 0xa8a8a8);
const stink = puffs(8, 0x9acd32);
const steam = puffs(10, 0xffffff);

// flies
const flies = Array.from({ length: 7 }, (_, i) => {
  const g = new THREE.Group(); add(g, mesh(new THREE.SphereGeometry(0.018, 8, 6), mat(0x1a1a22), false, false)); const wm = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.015), wm); w.position.set(0, 0.012, s * 0.015); w.rotation.x = Math.PI / 2; g.add(w); }
  g.userData.ph = i * 0.9; scene.add(g); return g;
});

// ---------- zoom set ----------
const ZX = 25, ZY = 20;
const tissue = new THREE.Group(); scene.add(tissue); tissue.position.set(ZX, ZY, 0);
const tissueMat = new THREE.MeshStandardMaterial({ color: 0xc0404a, roughness: 0.55, flatShading: true });
{ const base = mesh(new THREE.BoxGeometry(2.0, 1.6, 0.6), tissueMat); base.position.z = -0.3; tissue.add(base);
  for (let i = 0; i < 9; i++) { const f = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), mat(0xd85a60)); f.rotation.z = Math.PI / 2; f.position.set(0, -0.7 + i * 0.175, 0.0); f.scale.z = 0.5; tissue.add(f); } }
const film = mesh(new THREE.BoxGeometry(2.02, 1.62, 0.02), new THREE.MeshStandardMaterial({ color: 0x5a2a14, transparent: true, opacity: 0, roughness: 0.6 }), false, false); film.position.z = 0.06; tissue.add(film);
const zDrops = Array.from({ length: 14 }, (_, i) => { const r = rng(i * 11 + 3); const m = mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4aa0e8, roughness: 0.1, transparent: true }), false, false); m.scale.y = 1.25; m.userData.p = V(ZX - 0.85 + r() * 1.7, ZY - 0.65 + r() * 1.3, 0.12); scene.add(m); return m; });
const mic = swarm(10, [ZX - 0.8, ZX + 0.8, ZY - 0.6, ZY + 0.6, 0.2, 0.24], 1.1, 7);
const zSmoke = puffs(10, 0x9a9a9a);
const zSalt = Array.from({ length: 10 }, (_, i) => { const m = mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, emissive: 0x333333 }), false, false); const r = rng(i * 5 + 77); m.userData.p = V(ZX - 0.85 + r() * 1.7, ZY + 0.5 + r() * 0.25, 0.2); m.rotation.set(r(), r(), r()); scene.add(m); return m; });

// ---------- pemmican camp ----------
const PX = 14;
const plain = mesh(new THREE.BoxGeometry(8, 0.02, 3.6), mat(0xb9a066), false, true); add(scene, plain, PX, 0.012, 0.1);
const tipi = new THREE.Group(); { const c = mesh(new THREE.ConeGeometry(0.9, 2.2, 9, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.9, flatShading: true, side: THREE.DoubleSide })); c.position.y = 1.1; tipi.add(c);
  for (let i = 0; i < 5; i++) { const p = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), wood); const a = i / 5 * 6.28; p.position.set(Math.cos(a) * 0.08, 2.3, Math.sin(a) * 0.08); p.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); tipi.add(p); }
  const band = mesh(new THREE.CylinderGeometry(0.52, 0.63, 0.12, 9, 1, true), new THREE.MeshStandardMaterial({ color: 0xa8402c, side: THREE.DoubleSide, flatShading: true })); band.position.y = 0.75; tipi.add(band); }
tipi.position.set(PX + 1.3, 0, -0.9); scene.add(tipi);
const slab = mesh(new THREE.BoxGeometry(0.55, 0.08, 0.4), mat(0x8d877d)); add(scene, slab, PX, 0.04, 0.55);
const SL = V(PX, 0.08, 0.55);
const pile = mesh(new THREE.ConeGeometry(0.14, 0.09, 8), mat(0x6a3420)); scene.add(pile);
const dryBits = Array.from({ length: 6 }, (_, i) => { const m = mesh(new THREE.BoxGeometry(0.08, 0.015, 0.03), mat(DRY)); scene.add(m); return m; });
const fatBowl = new THREE.Group(); { const b = mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.09, 12), mat(0x7a5a3a)); fatBowl.add(b); const f = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 12), new THREE.MeshStandardMaterial({ color: 0xf2d878, roughness: 0.3 })); f.position.y = 0.04; fatBowl.add(f); } scene.add(fatBowl);
const fatStream = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshStandardMaterial({ color: 0xf2d878, roughness: 0.3 }), false, false); scene.add(fatStream);
const cakes = Array.from({ length: 6 }, (_, i) => { const m = mesh(new THREE.BoxGeometry(0.11, 0.05, 0.08), mat(0x7a4a2a)); scene.add(m); return m; });
const pounder = mesh(new THREE.DodecahedronGeometry(0.06, 1), mat(0xa39b8c)); scene.add(pounder);

// guides
const yArrows = arrows(4, 0xffd23c, 0.3);
const bArrows = arrows(6, 0x3fa0e8, 0.3);
const wArrows = arrows(3, 0xffffff, 0.3);
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
const check = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, depthTest: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), m); a.position.set(-0.07, -0.03, 0); a.rotation.z = 0.7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.02), m); b.position.set(0.07, 0.05, 0); b.rotation.z = -0.55; a.renderOrder = b.renderOrder = 25; check.add(a, b); scene.add(check); }

// ---------- looks ----------
const SKY_ZOOM = gradTex('#2a1418', '#3a1c22', '#4a242a');
const SKY_HOT = gradTex('#7fb0e0', '#e8d8b8', '#f2dfb8');
function setLook(mode) {
  if (mode === 'day') { scene.background = SKY_DAY; scene.fog.color.set(0xd8e3ee); scene.fog.near = 18; scene.fog.far = 55; hemi.intensity = 1.25; sun.intensity = 2.4; }
  if (mode === 'zoom') { scene.background = SKY_ZOOM; scene.fog.color.set(0x3a1c22); scene.fog.near = 30; scene.fog.far = 80; hemi.intensity = 1.5; sun.intensity = 2.6; }
  if (mode === 'hot') { scene.background = SKY_HOT; scene.fog.color.set(0xead9b8); scene.fog.near = 12; scene.fog.far = 40; hemi.intensity = 1.3; sun.intensity = 2.8; }
  if (mode === 'dusk') { scene.background = SKY_DUSK; scene.fog.color.set(0xd89a8a); scene.fog.near = 14; scene.fog.far = 45; hemi.intensity = 0.9; sun.intensity = 1.6; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 64.6;
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    ama0: w('ama'), sicak: w('sıcakta'), kokar: w('kokar'), cunku: w('çünkü'), su0: w('su', 7), bak: w('bakteriler'), cog: w('çoğalır'),
    eti: w('eti', 10), gunes: w('güneşe'), dis: w('dışı'), ici: w('içi', 14), curur: w('çürür'), bu: w('bu', 17), ince: w('ince'), kes: w('kesersin'), yuzey: w('yüzey'), buhar: w('buharlaşır'),
    ama2: w('ama', 22), sinek: w('sinekler'), yum: w('yumurta'), ser: w('şeritleri'), ates: w('ateşin'), duman: w('duman', 29.5), kovar: w('kovar'), kurut: w('kurutur'),
    dum2: w('dumandaki'), fenol: w('fenoller'), kaplar: w('kaplar'), mik: w('mikropları'), tuz: w('tuz', 37), tuz2: w('tuz', 39.5), ozmoz: w('ozmozla'), disari: w('dışarı'),
    su2: w('su', 42.8), susuz: w('susuz'), cogal2: w('çoğalamaz'), kuzey: w('kuzey'), dov: w('dövüp'), yag: w('yağla'), pem: w('pemmikan'), dogru: w('doğru'), yil: w('yıllarca'),
    artik: w('artık', 55), kis: w('kışlık'), bir: w('bir', 59), geyik: w('geyiği', 59), iste: w('istediğin'),
  });
  SHOTS = [
    [0, T.cunku, V(-0.7, 1.45, 4.0), V(-0.9, 0.75, 0.3), V(-0.8, 1.35, 3.5), V(-0.9, 0.7, 0.3), 42, 'day'],
    [T.cunku, T.eti, V(ZX, ZY + 0.1, 4.6), V(ZX, ZY, 0), V(ZX + 0.1, ZY + 0.05, 3.9), V(ZX + 0.05, ZY, 0), 42, 'zoom'],
    [T.eti, T.ici, V(0.45, 1.5, 4.8), V(0.5, 1.0, 0.1), V(0.6, 1.4, 4.2), V(0.6, 0.95, 0.1), 42, 'day'],
    [T.ici, T.bu, V(RX, 0.95, 1.9), V(RX, 0.83, RZ), V(RX, 0.92, 1.6), V(RX, 0.83, RZ), 42, 'day'],
    [T.bu, T.yuzey, V(-0.35, 1.25, 3.6), V(-0.45, 0.65, 0.5), V(-0.3, 1.15, 3.2), V(-0.45, 0.6, 0.5), 42, 'day'],
    [T.yuzey, T.ama2, V(RX, 1.15, 2.6), V(RX, 1.05, RZ), V(RX, 1.1, 2.3), V(RX, 1.05, RZ), 42, 'day'],
    [T.ama2, T.ser, V(RX + 0.2, 1.15, 1.3), V(RX + 0.15, 1.05, RZ), V(RX + 0.25, 1.12, 1.1), V(RX + 0.2, 1.03, RZ), 42, 'day'],
    [T.ser, T.dum2, V(0.5, 1.5, 4.9), V(0.5, 0.95, 0.1), V(0.55, 1.4, 4.4), V(0.55, 0.95, 0.1), 42, 'day'],
    [T.dum2, T.tuz, V(ZX, ZY + 0.1, 4.4), V(ZX, ZY, 0), V(ZX - 0.1, ZY + 0.05, 3.8), V(ZX, ZY, 0), 42, 'zoom'],
    [T.tuz, T.tuz2, V(0.3, 1.5, 4.4), V(0.4, 0.95, 0.1), V(0.35, 1.4, 4.0), V(0.45, 0.95, 0.1), 42, 'day'],
    [T.tuz2, T.su2, V(RX - 0.43, 1.1, 0.95), V(RX - 0.43, 1.06, RZ), V(RX - 0.43, 1.08, 0.85), V(RX - 0.43, 1.06, RZ), 42, 'day'],
    [T.su2, T.kuzey, V(ZX, ZY + 0.1, 4.4), V(ZX, ZY, 0), V(ZX, ZY + 0.05, 4.0), V(ZX, ZY, 0), 42, 'zoom'],
    [T.kuzey, T.pem - 0.2, V(PX + 0.4, 1.5, 4.4), V(PX + 0.35, 0.9, 0.0), V(PX + 0.15, 1.2, 3.3), V(PX + 0.05, 0.6, 0.3), 42, 'hot'],
    [T.pem - 0.2, T.artik, V(PX + 0.05, 0.55, 1.5), V(PX, 0.15, 0.55), V(PX + 0.1, 0.5, 1.35), V(PX, 0.12, 0.55), 42, 'hot'],
    [T.artik, DUR, V(0.4, 1.4, 3.8), V(0.4, 0.85, 0.1), V(0.6, 2.0, 6.6), V(0.4, 1.0, -0.5), 42, 'dusk'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

function hideAll() {
  [chunk, ...strips, ...eggs, ...saltBits, ...dropsS, knife, saltPouch, boardMeat, ...smoke, ...stink, ...steam, ...flies, tissue, ...zDrops, ...zSmoke, ...zSalt, pile, ...dryBits, fatBowl, fatStream, ...cakes, pounder, ...yArrows, ...bArrows, ...wArrows, xMark, check, deerLive].forEach(o => o.visible = false);
  hero.root.visible = true; hero.root.rotation.set(0, 0, 0); deer.visible = true; chunkCore.visible = false; meatMat.opacity = 1; meatMat.color.set(MEAT); film.material.opacity = 0;
}
function stripPos(i) { return strips[i].position.clone().add(V(0, -0.27, 0.01)); }
function mark(o, p, s, t0, t, camP) { o.visible = t > t0; o.position.copy(p); o.scale.setScalar(s * pop(t, t0)); o.lookAt(camP); }

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();
  updSwarm(mic, t, 0);
  // strips state
  const stripsOn = t > T.kes - 0.3;
  const dryK = ss(T.yuzey, T.dum2, t) * 0.55 + ss(T.tuz2, T.kuzey, t) * 0.45;
  strips.forEach((s, i) => { s.visible = stripsOn && (t > T.kes - 0.3 + i * 0.18 || si > 4); s.userData.m.color.set(MEAT).lerp(new THREE.Color(DRY), dryK); s.children[0].scale.x = 1 - 0.25 * dryK; s.rotation.z = Math.sin(t * 1.3 + i) * 0.04; });
  const fireOn = t > T.ates - 0.3 && si !== 12 && si !== 13 ? ss(T.ates - 0.3, T.ates + 0.4, t) : 0;
  updFire(t, fireOn);

  let pose = P.stand, pos = V(0, 0, 0), ry = 0;
  if (si === 0) { pos.set(-0.5, 0, 0.1); ry = -0.2; pose = mixPose(P.stand, P.shrugF, ss(T.ama0, T.ama0 + 0.5, t)); if (t > T.kokar - 0.4) pose = mixPose(P.shrugF, P.nose, ss(T.kokar - 0.4, T.kokar, t)); }
  else if (si === 2) { pos.set(0.05, 0, 0.4); ry = 0.3; pose = mixPose(P.hang, P.stand, ss(T.gunes + 0.5, T.dis, t)); }
  else if (si === 4) { pos.set(-0.45, 0, 0.3); const c = Math.sin((t - T.ince) * 7); pose = t < T.ince ? P.kneelHold : mixPose(P.kneelHold, P.kneelCut, 0.5 + 0.5 * c); }
  else if (si === 7) { pos.set(0.0, 0, 0.5); ry = 0.35; pose = t < T.kovar ? mixPose(P.stand, P.wave, 0.5 + 0.5 * Math.sin((t - T.ser) * 6) * ss(T.duman, T.kovar, t)) : mixPose(P.wave, P.happy, ss(T.kovar, T.kovar + 0.5, t)); if (t < T.duman) pose = P.stand; }
  else if (si === 9) { pos.set(0.0, 0, 0.45); ry = 0.5; pose = mixPose(P.stand, P.sprinkle, ss(T.tuz, T.tuz + 0.6, t)); }
  else if (si === 12) { pos.set(PX, 0, 0.0); const c = Math.sin((t - T.dov) * 7); pose = t < T.dov ? P.kneelHold : mixPose(P.kneelHold, P.kneelRaise, 0.5 + 0.5 * c); if (t > T.yag) pose = P.kneelHold; }
  else if (si === 14) { pos.set(-0.1, 0, 0.45); ry = 0.25; pose = mixPose(P.stand, P.happy, ss(T.kis - 0.5, T.kis, t)); }
  else hero.root.visible = false;
  if (hero.root.visible) { hero.root.position.copy(pos); hero.root.rotation.y = ry; hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
  const hR = hero.handWorld(1), hL = hero.handWorld(0);

  // S0 deer + stink
  if (si === 0) {
    stink.forEach((p, i) => { const u = ((t - T.sicak + i * 0.35) % 2.4); p.visible = t > T.sicak; p.position.set(-1.5 + (i - 4) * 0.1 + Math.sin(u * 3 + i) * 0.05, 0.35 + u * 0.35, 0.85); p.scale.setScalar(0.18 + u * 0.12); p.material.opacity = 0.65 * Math.sin(u / 2.4 * Math.PI); });
  }
  // S1/S8/S11 zoom tissue
  if (si === 1 || si === 8 || si === 11) {
    tissue.visible = true;
    const dropK = si === 1 ? 1 : si === 8 ? 0.85 : 1 - ss(T.su2, T.susuz, t);
    zDrops.forEach((d, i) => { d.visible = dropK > 0.02; d.position.copy(d.userData.p); d.position.y += Math.sin(t * 2 + i) * 0.02; d.scale.set(dropK, 1.25 * dropK, dropK); if (si === 1) d.scale.multiplyScalar(pop(t, T.su0 + i * 0.05)); });
    let n = 0, dead = 0, vis = 1;
    if (si === 1) { n = t < T.bak ? 0 : t < T.cog ? 3 : Math.min(10, 3 + Math.floor((t - T.cog) * 8)); }
    if (si === 8) { n = 10; film.material.opacity = 0.75 * ss(T.kaplar - 0.3, T.mik, t); dead = 0.6 * ss(T.mik, T.mik + 0.8, t);
      zSmoke.forEach((p, i) => { const u = ((t - T.dum2 + i * 0.3) % 1.8) / 1.8; p.visible = t < T.mik + 0.5; p.position.set(ZX - 0.9 + i * 0.2, ZY + 0.9 - u * 0.9, 0.35); p.scale.setScalar(0.35); p.material.opacity = 0.7 * (1 - u); }); }
    if (si === 11) { n = 10; film.material.opacity = 0.75; dead = 0.6 + 0.4 * ss(T.susuz, T.cogal2 + 0.3, t);
      zDrops.forEach((d, i) => { if (dropK < 0.98) d.position.z += (1 - dropK) * 1.2; });
      zSalt.forEach((s, i) => { s.visible = true; s.position.copy(s.userData.p); });
      if (t > T.cogal2 + 0.2) { check.visible = true; check.position.set(ZX + 0.6, ZY + 0.55, 0.6); check.scale.setScalar(1.0 * pop(t, T.cogal2 + 0.2)); check.lookAt(camP); } }
    mic.forEach((m, i) => { if (i >= n) m.visible = false; });
    updSwarm(mic.slice(0, n), t, 1, dead);
    if (si === 1 && t > T.cog + 0.6) { yArrows.forEach((a, i) => { if (i > 1) return; arrow3(a, V(ZX + (i ? 0.75 : -0.75), ZY - 0.85, 0.4), V(0, 1, 0), ss(T.cog + 0.6, T.cog + 1.0, t), 1.1); }); }
  } else tissue.visible = false;
  // S2/S3 chunk in the sun
  if (si === 2 || si === 3) {
    chunk.visible = true; chunk.rotation.y = Math.sin(t * 0.8) * 0.15;
    meatMat.color.set(MEAT).lerp(new THREE.Color(0x4a1a12), ss(T.dis, T.dis + 0.8, t));
    if (si === 3) { meatMat.opacity = 0.45; chunkCore.visible = true; chunkCore.material.color.set(0x4aa0e8).lerp(new THREE.Color(0x7ab03a), ss(T.curur - 0.5, T.curur, t));
      stink.forEach((p, i) => { const u = ((t - T.curur + 0.4 + i * 0.3) % 2.0); p.visible = t > T.curur - 0.4; p.position.set(RX + (i - 4) * 0.06, RY - 0.5 + u * 0.3, RZ + 0.35); p.scale.setScalar(0.12 + u * 0.08); p.material.opacity = 0.6 * Math.sin(u / 2.0 * Math.PI); });
      if (t > T.curur) mark(xMark, V(RX + 0.32, RY - 0.25, RZ + 0.35), 0.4, T.curur, t, camP); }
    if (si === 2) { yArrows.forEach((a, i) => { if (i > 2) return; arrow3(a, V(RX - 0.5 + i * 0.5, RY + 0.55, RZ + 0.3), V(0.3, -1, 0), ss(T.gunes, T.gunes + 0.4, t), 0.8); }); }
  }
  // S4 cutting strips on board
  if (si === 4) { boardMeat.visible = true; boardMeat.position.set(-0.5, 0.11, 0.85); boardMeat.scale.x = 1 - 0.7 * ss(T.ince, T.yuzey, t); knife.visible = true; knife.position.copy(hR).add(V(0.06, -0.02, 0.04)); knife.rotation.set(0, 0, -0.3); strips.forEach(s => s.visible = false);
    for (let i = 0; i < 4; i++) { const s = dryBits[i]; s.visible = t > T.ince + 0.3 + i * 0.3; s.scale.set(1.3, 1, 1); s.material = strips[0].userData.m; s.position.set(-0.6 + i * 0.09, 0.07, 0.75 + (i % 2) * 0.05); s.rotation.set(0, 1.4, 0); } }
  else dryBits.forEach(s => { s.material = mat(DRY); });
  // S5 evaporation
  if (si === 5) { steam.forEach((p, i) => { const u = ((t - T.yuzey + i * 0.25) % 2.0) / 2.0; const sx = i % NS; p.visible = t > T.yuzey + 0.3; p.position.copy(stripPos(sx)).add(V(0, u * 0.8, 0.05)); p.scale.setScalar(0.12 + u * 0.15); p.material.opacity = 0.75 * Math.sin(u * Math.PI); });
    wArrows.forEach((a, i) => arrow3(a, stripPos(i * 3).add(V(0.0, 0.15, 0.08)), V(0, 1, 0), ss(T.buhar - 0.2, T.buhar + 0.3, t), 0.8)); }
  // S6 flies + eggs
  if (si === 6) {
    flies.forEach((f, i) => { f.visible = true; const c = stripPos(2 + (i % 3)); const a = t * 3 + f.userData.ph; const land = i < 3 && t > T.yum - 0.6; f.position.copy(c).add(land ? V(-0.0 + (i - 1) * 0.02, -0.05 + i * 0.07, 0.02) : V(Math.cos(a) * 0.18, Math.sin(a * 1.3) * 0.15, 0.1 + Math.sin(a) * 0.06)); f.rotation.y = a; f.children[1].rotation.y = f.children[2].rotation.y = Math.sin(t * 60) * 0.5; });
    eggs.forEach((e, i) => { e.visible = t > T.yum + i * 0.08; const c = stripPos(2 + (i % 3)); e.position.copy(c).add(V(((i * 7) % 5 - 2) * 0.01, -0.12 + Math.floor(i / 3) * 0.04, 0.012)); });
    if (t > T.yum + 0.8) mark(xMark, V(RX + 0.45, 1.2, RZ + 0.1), 0.25, T.yum + 0.8, t, camP);
  }
  // S7 smoke + flies leave
  if (si === 7) {
    smoke.forEach((p, i) => { const u = ((t - T.ates + i * 0.17) % 2.6) / 2.6; p.visible = fireOn > 0.05; p.position.set(FIRE.x + Math.sin(u * 5 + i) * 0.25 + ((i % 5) - 2) * 0.1, 0.3 + u * 1.9, FIRE.z + 0.05); p.scale.setScalar(0.25 + u * 0.4); p.material.opacity = 0.55 * Math.sin(u * Math.PI) * fireOn; });
    flies.forEach((f, i) => { f.visible = true; const c = stripPos(i % NS); const a = t * 3 + f.userData.ph; const away = ss(T.duman, T.kovar + 0.6, t); f.position.copy(c).add(V(Math.cos(a) * 0.2 + away * (i % 2 ? 2.5 : -2.5), Math.sin(a * 1.3) * 0.15 + away * 1.2, 0.1)); f.scale.setScalar(1.6); });
    if (t > T.kurut - 0.2) yArrows.forEach((a, i) => { if (i > 2) return; arrow3(a, V(FIRE.x - 0.4 + i * 0.4, 0.5, FIRE.z + 0.3), V(0, 1, 0), ss(T.kurut - 0.2, T.kurut + 0.2, t), 0.9); });
  }
  // S9/S10 salt
  if (si === 9) { saltPouch.visible = true; saltPouch.position.copy(hR).add(V(0, 0.02, 0.03));
    saltBits.forEach((b, i) => { const u = ((t - T.tuz - 0.6 + i * 0.07) % 0.9); b.visible = t > T.tuz + 0.6; b.position.copy(hR).add(V(((i * 13) % 7 - 3) * 0.02, -0.03 - u * 0.7, ((i * 5) % 5 - 2) * 0.02)); }); }
  if (si === 10) {
    const sp = stripPos(1);
    saltBits.forEach((b, i) => { const r = rng(i * 9 + 1); b.visible = true; b.position.copy(sp).add(V((r() - 0.5) * 0.06, (r() - 0.5) * 0.45, 0.012)); b.scale.setScalar(0.7); });
    dropsS.forEach((d, i) => { const r = rng(i * 3 + 9); const side = i % 2 ? 1 : -1; const u = ((t - T.ozmoz + r()) % 1.6) / 1.6; d.visible = t > T.ozmoz; d.position.copy(sp).add(V(side * (0.01 + u * 0.12), (r() - 0.5) * 0.4 - u * u * 0.15, 0.015)); });
    bArrows.forEach((a, i) => { if (i > 3) return; const side = i % 2 ? 1 : -1; arrow3(a, sp.clone().add(V(side * 0.05, 0.12 - Math.floor(i / 2) * 0.22, 0.03)), V(side, 0, 0), ss(T.disari - 0.2, T.disari + 0.2, t), 0.25); });
  }
  // S12/S13 pemmican
  if (si === 12 || si === 13) {
    deer.visible = false; strips.forEach(s => s.visible = false);
    pounder.visible = true; pounder.position.copy(hR).add(V(0, -0.04, 0.02)); if (si === 13) pounder.position.copy(SL).add(V(-0.22, 0.04, 0.12));
    const pk = ss(T.dov, T.yag, t);
    dryBits.forEach((b, i) => { b.visible = pk < 0.9; b.position.copy(SL).add(V(-0.15 + i * 0.06, 0.012, (i % 2) * 0.06 - 0.03)); b.rotation.set(0, i, 0); b.scale.setScalar(1 - pk * 0.8); });
    pile.visible = pk > 0.05 && t < T.pem + 0.3; pile.position.copy(SL).add(V(0, 0.045 * pk, 0)); pile.scale.setScalar(Math.max(0.01, pk));
    fatBowl.visible = true; fatBowl.position.copy(SL).add(V(0.22, 0.04, 0.12));
    if (t > T.yag - 0.2 && t < T.pem) { fatBowl.rotation.z = 0.9 * ss(T.yag - 0.2, T.yag + 0.2, t); fatBowl.position.add(V(-0.05, 0.12, -0.05)); fatStream.visible = true; const a = fatBowl.position.clone().add(V(-0.12, 0.03, 0)), b = SL.clone().add(V(0, 0.05, 0)); fatStream.position.copy(a).lerp(b, 0.5); fatStream.scale.set(1, a.distanceTo(b), 1); fatStream.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize()); } else fatBowl.rotation.z = 0;
    if (si === 12 && t > T.dov - 0.2) { pile.material.color.set(0x6a3420); }
    cakes.forEach((c, i) => { const t0 = T.pem + i * 0.12; c.visible = t > t0; c.position.copy(SL).add(V(-0.13 + (i % 3) * 0.13, 0.025 + Math.floor(i / 3) * 0.05, -0.05 + Math.floor(i / 3) * 0.02)); c.scale.setScalar(pop(t, t0)); });
    if (si === 13 && t > T.yil) { mark(check, SL.clone().add(V(0.0, 0.28, 0.0)), 0.25, T.yil, t, camP); pounder.visible = false; }
  }
  // S14 final: full rack, deer at distance
  if (si === 14) {
    deer.visible = false; strips.forEach(s => s.visible = true);
    smoke.forEach((p, i) => { const u = ((t + i * 0.17) % 2.6) / 2.6; p.visible = fireOn > 0.05; p.position.set(FIRE.x + Math.sin(u * 5 + i) * 0.2, 0.3 + u * 1.6, FIRE.z + 0.05); p.scale.setScalar(0.2 + u * 0.3); p.material.opacity = 0.35 * Math.sin(u * Math.PI); });
    if (t > T.bir - 0.3) { deerLive.visible = true; const u = t - (T.bir - 0.3); deerLive.position.set(-2.3 + u * 0.3, 0, -2.2); deerLive.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(u * 7 + i * 1.6) * 0.35); }
  }
  if (si !== 0 && si !== 4) deer.visible = si === 2 || si === 7 || si === 9;

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
