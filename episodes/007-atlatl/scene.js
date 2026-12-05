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

// ================= EPISODE 007: mızrak ve atlatl =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-16, 30, -2.8, 0, -30, ZF, grassMat);
{
  const r = rng(71);
  for (let i = 0; i < 40; i++) { const x = -14 + r() * 42; const z = -4.5 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 25); }
  for (let i = 0; i < 12; i++) rock(-8 + r() * 16, 0.05, -1.4 - r() * 2.2, 0.08 + r() * 0.12, 0x8a857c, i + 290);
}

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const KN = { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55 };
Object.assign(P, {
  holdV: { la: [-0.2, 0.06], le: -0.2, ra: [-0.5, 0.1], re: -1.1, hdx: 0.0 },
  thrust: { la: [-1.2, -0.2], le: -0.5, ra: [-0.7, -0.3], re: -1.2, sp: 0.2, ll: -0.4, lk: 0.3, rl: 0.35, rk: 0.2, hy: -0.05, mouth: 'flat' },
  fall: { la: [-2.4, 0.6], le: -0.3, ra: [-2.4, 0.6], re: -0.3, mouth: 'o', ll: -0.8, lk: 0.6, rl: -0.4, rk: 0.6 },
  sitOw: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-0.3, 0.3], ra: [-0.9, -0.2], re: -2.1, sp: 0.1, hdz: 0.15, mouth: 'frown' },
  shrugF: { la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'frown' },
  happy: { la: [-0.4, 0.3], le: -1.6, ra: [-0.4, 0.3], re: -1.6, hdx: -0.1, mouth: 'smile' },
  show: { la: [-0.2, 0.06], le: -0.2, ra: [-1.3, 0.1], re: -0.9, hdx: 0.15, hdy: -0.3, mouth: 'smile' },
  kneelCarve: { ...KN, la: [-0.9, -0.2], ra: [-0.9, -0.2], le: -0.9, re: -0.9, sp: 0.35, hdx: 0.4 },
});
// throwing arm = ra (arms[1]); k: 0 windup -> 1 release
function throwPose(k, mouth = 'flat') {
  return { ra: [lerp(-3.75, -1.15, k), 0.05], re: lerp(-0.35, -0.05, k), la: [lerp(-1.3, -0.3, k), 0.15], le: -0.3,
    sp: lerp(-0.22, 0.3, k), hdx: lerp(-0.1, 0.1, k), ll: lerp(-0.45, -0.2, k), lk: 0.15, rl: lerp(0.4, 0.1, k), rk: lerp(0.3, 0.6, k), hy: -0.05, mouth };
}

// ---------- horse ----------
function horse(col, dark) {
  const D = new THREE.Group(); scene.add(D); const m = mat(col), dk = mat(dark);
  const body = mesh(new THREE.IcosahedronGeometry(1, 1), m); body.scale.set(0.75, 0.3, 0.27); add(D, body, 0, 1.05, 0);
  const neckG = add(D, new THREE.Group(), 0.6, 1.2, 0);
  const neck = mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.7, 7), m); neck.position.set(0.15, 0.25, 0); neck.rotation.z = -0.6; neckG.add(neck);
  const mane = mesh(new THREE.BoxGeometry(0.08, 0.7, 0.06), dk); mane.position.set(0.05, 0.32, 0); mane.rotation.z = -0.6; neckG.add(mane);
  const head = mesh(new THREE.BoxGeometry(0.5, 0.2, 0.2), m); head.position.set(0.48, 0.5, 0); head.rotation.z = -0.5; neckG.add(head);
  const nose = mesh(new THREE.BoxGeometry(0.12, 0.15, 0.17), dk); nose.position.set(0.7, 0.37, 0); nose.rotation.z = -0.5; neckG.add(nose);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.04, 0.13, 5), m); e.position.set(0.3, 0.72, s * 0.06); neckG.add(e);
    const ey = mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0x111111, { flatShading: false }), false, false); ey.position.set(0.45, 0.58, s * 0.1); neckG.add(ey); }
  const legs = [];
  for (const [x, z] of [[-0.48, 0.13], [-0.48, -0.13], [0.48, 0.13], [0.48, -0.13]]) {
    const l = add(D, new THREE.Group(), x, 0.95, z); const lm = mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.9, 6), m); lm.position.y = -0.45; l.add(lm);
    const hf = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 6), dk); hf.position.y = -0.9; l.add(hf); legs.push(l);
  }
  const tail = mesh(new THREE.ConeGeometry(0.08, 0.6, 6), dk); tail.rotation.z = -2.6; add(D, tail, -0.85, 0.95, 0);
  D.userData = { legs, neckG }; return D;
}
function horseAnim(D, t, mode, k = 0) {
  const { legs, neckG } = D.userData;
  legs.forEach(l => l.rotation.z = 0);
  neckG.rotation.z = 0;
  if (mode === 'graze') neckG.rotation.z = -0.9 + 0.08 * Math.sin(t * 2);
  if (mode === 'run') { legs.forEach((l, i) => l.rotation.z = Math.sin(t * 14 + (i < 2 ? 0 : 1.6) + (i % 2) * 0.5) * 0.6); neckG.rotation.z = 0.15; }
  if (mode === 'kick') { legs[0].rotation.z = -1.1 * k; legs[1].rotation.z = -1.0 * k; D.rotation.z = -0.25 * k; neckG.rotation.z = -0.3 * k; }
  if (mode === 'alert') neckG.rotation.z = 0.2;
}
const horses = [horse(0x9a5a2c, 0x3a2416), horse(0xc8a070, 0x5a3a20), horse(0x5a3a26, 0x24160c)];

// ---------- spear & atlatl ----------
function spearObj(len = 1.9) {
  const g = new THREE.Group();
  add(g, mesh(new THREE.CylinderGeometry(0.022, 0.026, len, 6), mat(0xb08850)), 0, len / 2, 0);
  add(g, mesh(new THREE.ConeGeometry(0.045, 0.22, 6), mat(0x8a7a6a)), 0, len + 0.1, 0);
  for (const s of [-1, 1]) { const f = mesh(new THREE.BoxGeometry(0.003, 0.18, 0.07), mat(0xd94a2c), false, false); f.rotation.y = s > 0 ? 0 : Math.PI / 2; add(g, f, 0, 0.12, 0); }
  g.userData.len = len; scene.add(g); return g;
}
function setSpear(s, butt, dir) { s.visible = true; s.position.copy(butt); s.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); }
const spear = spearObj(), spear2 = spearObj(), spearH = spearObj(1.6);
const atl = new THREE.Group(); { add(atl, mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.62, 6), mat(0x7a5530)), 0, 0.31, 0); const hk = mesh(new THREE.ConeGeometry(0.03, 0.1, 5), mat(0xe6d6b0)); hk.rotation.z = 1.2; add(atl, hk, 0.03, 0.6, 0); scene.add(atl); }
function setAtl(base, dir) { atl.visible = true; atl.position.copy(base); atl.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); }
function heroThrow(k, atlatl) {
  const hand = hero.handWorld(1); const el = V(0, 0, 0); hero.arms[1].el.getWorldPosition(el);
  const fdir = hand.clone().sub(el).normalize();
  const aim = V(1, lerp(0.05, 0.25, k), 0).normalize();
  if (atlatl) { setAtl(hand, fdir); const tip = hand.clone().add(fdir.clone().multiplyScalar(0.6)); setSpear(spear, tip, aim); return { hand, tip }; }
  setSpear(spear, hand.clone().sub(aim.clone().multiplyScalar(0.8)), aim); return { hand, tip: hand };
}
function flight(s, p0, v0, dt, groundY = 0) {
  const g = 9.8 * 0.55; const p = p0.clone().add(v0.clone().multiplyScalar(dt)); p.y -= 0.5 * g * dt * dt;
  const v = v0.clone(); v.y -= g * dt; let landed = false;
  const tipY = p.y + v.clone().normalize().y * s.userData.len;
  if (tipY < groundY - 0.25) { landed = true; }
  setSpear(s, p, v); return { p, v, landed };
}
// precompute landing: integrate until tip goes into ground, freeze
function flightClamped(s, p0, v0, dt) {
  let lastOk = 0; const step = 1 / 60;
  for (let u = 0; u <= dt; u += step) { const g = 9.8 * 0.55; const p = p0.clone().add(v0.clone().multiplyScalar(u)); p.y -= 0.5 * g * u * u; const v = v0.clone(); v.y -= g * u; const tipY = p.y + v.clone().normalize().y * s.userData.len; if (tipY < -0.2) break; lastOk = u; }
  return flight(s, p0, v0, Math.min(dt, lastOk));
}

// ---------- labels ----------
function label(text, col = '#ffffff', bg = 'rgba(20,14,10,0.75)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 20, 496, 120, 40); g.fill();
  g.fillStyle = col; g.font = 'bold 72px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 82);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.renderOrder = 30; s.scale.set(1.2, 0.375, 1); scene.add(s); return s;
}

// ---------- cross-section: Schöningen ----------
const finds = new THREE.Group(); scene.add(finds);
{ const wood = mat(0x8a6236), bone = mat(0xe8dcbc);
  for (const [x, y, rz, l] of [[-0.6, -1.25, 0.05, 1.7], [0.5, -1.45, -0.08, 1.5], [0.0, -1.05, 0.12, 1.3]]) { const s = mesh(new THREE.CylinderGeometry(0.025, 0.035, l, 6), wood, false, false); s.rotation.z = Math.PI / 2 + rz; add(finds, s, x, y, ZF + 0.02); const tp = mesh(new THREE.ConeGeometry(0.035, 0.15, 6), wood, false, false); tp.rotation.z = -Math.PI / 2 + rz; add(finds, tp, x + l / 2 + 0.05, y + rz * l / 2, ZF + 0.02); }
  const r = rng(9);
  for (let i = 0; i < 9; i++) { const b = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.25 + r() * 0.2, 6), bone, false, false); b.rotation.z = r() * 3; add(finds, b, -1.0 + r() * 2.2, -1.65 - r() * 0.5, ZF + 0.02); }
  const sk = mesh(new THREE.BoxGeometry(0.42, 0.14, 0.04), bone, false, false); sk.rotation.z = -0.3; add(finds, sk, 1.05, -1.9, ZF + 0.02);
  const lake = mesh(new THREE.BoxGeometry(3.2, 0.06, 0.02), mat(0x4a5a4a), false, false); add(finds, lake, 0.1, -0.85, ZF + 0.01);
}
finds.visible = false;

// ---------- zoom: atlatl hook ----------
const ZX = 30, ZY = 20;
const zAtl = new THREE.Group(); zAtl.position.set(ZX, ZY, 0); scene.add(zAtl);
{ const w = mat(0x7a5530); const sh = mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), w); sh.rotation.z = Math.PI / 2; add(zAtl, sh, -0.6, 0, 0);
  const hk = mesh(new THREE.ConeGeometry(0.13, 0.45, 6), mat(0xe6d6b0)); hk.rotation.z = -0.5; add(zAtl, hk, 0.95, 0.25, 0); }
const zSpear = new THREE.Group(); scene.add(zSpear);
{ const s = mesh(new THREE.CylinderGeometry(0.09, 0.1, 4, 8), mat(0xb08850)); s.rotation.z = Math.PI / 2; add(zSpear, s, 2.0, 0, 0);
  const cup = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8), mat(0x5a3a20)); cup.rotation.z = Math.PI / 2; add(zSpear, cup, 0.0, 0, 0);
  for (const s2 of [-1, 1]) { const f = mesh(new THREE.BoxGeometry(0.5, 0.02, 0.3), mat(0xd94a2c)); f.rotation.x = s2 > 0 ? 0 : Math.PI / 2; add(zSpear, f, 0.4, 0, 0); } }
// zoom: antler hook artifact
const antler = new THREE.Group(); antler.position.set(ZX + 12, ZY, 0); scene.add(antler);
{ const am = new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.75, flatShading: true });
  const base = mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 8), am); base.rotation.z = Math.PI / 2 + 0.1; add(antler, base, -0.4, -0.1, 0);
  const hook = mesh(new THREE.TorusGeometry(0.35, 0.13, 7, 12, Math.PI * 0.9), am); hook.rotation.z = 0.2; add(antler, hook, 0.55, 0.15, 0);
  const brk = mesh(new THREE.DodecahedronGeometry(0.25, 0), am); add(antler, brk, -1.2, -0.2, 0);
  for (let i = 0; i < 6; i++) { const n = mesh(new THREE.BoxGeometry(0.03, 0.18, 0.02), mat(0x8a7450), false, false); n.rotation.z = 0.4; add(antler, n, -0.9 + i * 0.18, -0.02, 0.26); } }
const reindeerLbl = label('~19.000 yıl', '#ffd23c');

// ---------- bars ----------
const BX = 14;
const barH = mesh(new THREE.BoxGeometry(0.5, 1, 0.5), mat(0xe0503a)); const barA = mesh(new THREE.BoxGeometry(0.5, 1, 0.5), mat(0xf0c030));
add(scene, barH, BX - 0.5, 0, 0); add(scene, barA, BX + 0.5, 0, 0);
const lblH = label('9,8 m/sn', '#ffffff'), lblA = label('16,2 m/sn', '#ffd23c'), lblP = label('+%65', '#3fd06a');
const iconSp = spearObj(1.0), iconSp2 = spearObj(1.0);

// guides
const yArrows = arrows(4, 0xffd23c, 0.3);
const rArrows = arrows(3, 0xff5a3c, 0.3);
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
const check = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, depthTest: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), m); a.position.set(-0.07, -0.03, 0); a.rotation.z = 0.7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.02), m); b.position.set(0.07, 0.05, 0); b.rotation.z = -0.55; a.renderOrder = b.renderOrder = 25; check.add(a, b); scene.add(check); }
function mark(o, p, s, t0, t, camP) { o.visible = t > t0; o.position.copy(p); o.scale.setScalar(s * pop(t, t0)); o.lookAt(camP); }
const dust = puffs(8, 0xc8b08a);
const joint = mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.9, depthTest: false }), false, false); joint.renderOrder = 22; scene.add(joint);
// arcs (built lazily)
let arcH = null, arcT = null;
function tubeFrom(pts, col) { const c = new THREE.CatmullRomCurve3(pts); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.025, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthTest: false })); m.renderOrder = 21; scene.add(m); return m; }
// distance line
const distLine = mesh(new THREE.BoxGeometry(1, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0xffd23c, depthTest: false }), false, false); distLine.renderOrder = 21; scene.add(distLine);
const distEnds = arrows(2, 0xffd23c, 0.3);

// ---------- looks ----------
const SKY_ZOOM = gradTex('#141018', '#221a22', '#2a2026');
function setLook(mode) {
  if (mode === 'day') { scene.background = SKY_DAY; scene.fog.color.set(0xd8e3ee); scene.fog.near = 18; scene.fog.far = 55; hemi.color.set(0xe8eeff); hemi.intensity = 1.25; sun.color.set(0xfff4e6); sun.intensity = 2.4; renderer.toneMappingExposure = 1.05; }
  if (mode === 'eve') { scene.background = SKY_DUSK; scene.fog.color.set(0xe0b090); scene.fog.near = 16; scene.fog.far = 50; hemi.color.set(0xffe0c8); hemi.intensity = 1.15; sun.color.set(0xffc08a); sun.intensity = 2.2; renderer.toneMappingExposure = 1.05; }
  if (mode === 'zoom' || mode === 'cut') { scene.background = SKY_ZOOM; scene.fog.color.set(0x221a22); scene.fog.near = 30; scene.fog.far = 80; hemi.color.set(0xe8eeff); hemi.intensity = 1.45; sun.color.set(0xfff4e6); sun.intensity = 2.2; renderer.toneMappingExposure = 1.05; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 69.6;
const H0 = V(-2.0, 0, 0.5);
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    yak: w('yaklaşman'), elinde: w('elinde'), sivri: w('sivri'), sapla: w('saplamak'), yaklasir: w('yaklaşırsın'), tekme: w('tekme'), serer: w('serer'),
    almanya: w('almanya'), schon: w('schöningen'), mizrak: w('mızraklar'), yan: w('yanlarında'), kemik: w('kemikleri'),
    uzak: w('uzaktan', 19), atma: w('atmayı'), ama: w('ama', 21), kolun: w('kolun', 21), yavas: w('yavaş'), kacar: w('kaçar'),
    cozum: w('çözüm'), uzat: w('uzatmak'), ucunda: w('ucunda'), kanca: w('kanca'), atlatl: w('atlatl', 29), mizragin: w('mızrağın', 30), oturur: w('oturur'),
    savur: w('savurduğunda'), eklem: w('eklem'), mizragin2: w('mızrağın', 38), uzun: w('uzun', 39), yay: w('yay', 40), hizli: w('hızlı', 41), firlar: w('fırlar'),
    deney: w('bir', 42.5), acemi: w('acemi'), atlatlla: w('atlatlla'), yuzde: w('yüzde'), uctu: w('uçtu'), kadin: w('kadınlarla'), kapandi: w('kapandı'),
    fransa: w('fransa'), ren: w('ren'), on: w('on', 58), kancasi: w('kancası'), bulundu: w('bulundu', 60),
    artik: w('artık', 61), uzaktasin: w('uzaktasın'), soru: w('soru'), uzaktan2: w('uzaktan', 67), vur: w('vurabileceğin'),
  });
  SHOTS = [
    [0, T.elinde, V(-0.2, 1.6, 7.5), V(0.0, 0.9, 0), V(-0.4, 1.5, 6.6), V(0.0, 0.9, 0), 46, 'day'],
    [T.elinde, T.almanya, V(0.0, 1.5, 6.4), V(0.15, 0.85, 0), V(0.1, 1.4, 5.8), V(0.15, 0.8, 0), 48, 'day'],
    [T.almanya, T.uzak, V(0.1, -1.3, 4.4), V(0.1, -1.4, ZF), V(0.1, -1.35, 3.9), V(0.1, -1.45, ZF), 42, 'cut'],
    [T.uzak, T.cozum, V(-6.6, 2.6, 2.2), V(1.6, 0.4, -0.5), V(-6.4, 2.7, 2.0), V(2.6, 0.4, -0.6), 46, 'day'],
    [T.cozum, T.mizragin, V(H0.x + 0.6, 1.35, H0.z + 3.0), V(H0.x + 0.1, 1.0, H0.z), V(H0.x + 0.4, 1.3, H0.z + 2.6), V(H0.x + 0.1, 1.0, H0.z), 42, 'day'],
    [T.mizragin, T.savur, V(ZX + 0.6, ZY + 0.6, 6.0), V(ZX + 0.6, ZY + 0.1, 0), V(ZX + 0.9, ZY + 0.5, 5.0), V(ZX + 0.9, ZY + 0.1, 0), 42, 'zoom'],
    [T.savur, T.deney, V(H0.x + 0.2, 1.4, H0.z + 6.2), V(H0.x + 0.2, 1.35, H0.z), V(H0.x + 0.2, 1.4, H0.z + 5.8), V(H0.x + 0.2, 1.35, H0.z), 42, 'day'],
    [T.deney, T.fransa, V(BX - 0.25, 1.5, 6.4), V(BX - 0.25, 1.05, 0), V(BX - 0.25, 1.4, 5.8), V(BX - 0.25, 1.05, 0), 42, 'day'],
    [T.fransa, T.artik, V(ZX + 12, ZY + 0.5, 5.2), V(ZX + 12, ZY + 0.2, 0), V(ZX + 12, ZY + 0.4, 4.4), V(ZX + 12, ZY + 0.2, 0), 42, 'zoom'],
    [T.artik, DUR, V(-8.8, 2.5, 1.6), V(0.0, 0.6, -0.4), V(-10.2, 5.4, 1.5), V(-0.5, 0.0, -0.6), 46, 'eve'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

function hideAll() {
  [...horses, spear, spear2, spearH, atl, finds, zAtl, zSpear, antler, reindeerLbl, barH, barA, lblH, lblA, lblP, iconSp, iconSp2, ...yArrows, ...rArrows, xMark, check, ...dust, joint, distLine, ...distEnds].forEach(o => o.visible = false);
  if (arcH) arcH.visible = false; if (arcT) arcT.visible = false;
  hero.root.visible = true; hero.root.rotation.set(0, 0, 0); hero.root.scale.setScalar(1);
  horses.forEach(h => h.rotation.set(0, 0, 0));
}
function placeHero(pos, ry, pose, t, rz = 0) { hero.root.position.copy(pos); hero.root.rotation.set(0, ry, rz); hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
function placeHorse(h, pos, ry) { h.visible = true; h.position.copy(pos); h.rotation.set(0, ry, 0); }
function dustAt(p, t0, t) { if (t < t0 || t > t0 + 1.2) return; dust.forEach((d, i) => { const u = (t - t0) / 1.2; d.visible = true; const a = i / dust.length * 6.28; d.position.set(p.x + Math.cos(a) * u * 0.5, 0.1 + u * 0.3, p.z + Math.sin(a) * u * 0.3); d.scale.setScalar(0.15 + u * 0.3); d.material.opacity = 0.6 * (1 - u); }); }

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();

  // S0 hook: hero with stick, horses grazing ahead
  if (si === 0) {
    placeHero(V(-1.0, 0, 0.6), 1.2, mixPose(P.holdV, { ...P.holdV, hdy: 0.3, mouth: 'flat' }, ss(1.0, 1.8, t)), t);
    const h = hero.handWorld(1); setSpear(spearH, h.clone().add(V(0, -0.75, 0)), V(0.05, 1, 0));
    placeHorse(horses[0], V(1.3, 0, -0.4), 0.2); horseAnim(horses[0], t, 'graze');
    placeHorse(horses[1], V(2.6, 0, -2.2), 2.8); horseAnim(horses[1], t + 1, 'graze');
    if (t > T.yak) { distLine.visible = true; const a = V(-0.9, 0.08, 0.2), b = V(0.4, 0.08, -0.2); distLine.position.copy(a).lerp(b, 0.5); distLine.scale.set(a.distanceTo(b) * ss(T.yak, T.yak + 0.6, t), 1, 1); distLine.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); }
  }
  // S1 approach, thrust, kick
  if (si === 1) {
    placeHorse(horses[0], V(1.2, 0, -0.1), 0); 
    const kk = ss(T.tekme - 0.1, T.tekme + 0.25, t) - ss(T.serer + 0.6, T.serer + 1.2, t);
    horseAnim(horses[0], t, t < T.tekme - 0.1 ? 'graze' : 'kick', kk);
    const app = ss(T.sapla - 0.5, T.yaklasir + 0.6, t);
    const hit = ss(T.tekme + 0.05, T.tekme + 0.45, t);
    const p = V(lerp(-1.4, -0.25, app) - hit * 0.5, 0, 0.25);
    let pose, rz = 0;
    if (t < T.sapla - 0.5) pose = mixPose(P.holdV, { ...P.holdV, mouth: 'smile' }, 1);
    else if (t < T.tekme + 0.05) pose = mixPose({ ...walkPose(t * 7), ...P.thrust, ll: walkPose(t * 7).ll * (1 - app), rl: walkPose(t * 7).rl * (1 - app) }, P.thrust, app);
    else if (t < T.serer + 0.3) { pose = P.fall; rz = 0.9 * hit; p.y = 0.25 * Math.sin(hit * Math.PI); }
    else pose = P.sitOw;
    placeHero(p, Math.PI / 2, pose, t, rz);
    const h = hero.handWorld(1);
    if (t < T.sapla - 0.5) setSpear(spearH, h.clone().add(V(0, -0.75, 0)), V(0.05, 1, 0));
    else if (t < T.tekme + 0.05) setSpear(spearH, h.clone().add(V(-0.7, -0.05, 0)), V(1, 0.05, 0));
    else { const f = ss(T.tekme + 0.05, T.tekme + 0.6, t); setSpear(spearH, V(lerp(h.x - 0.6, -2.4, f), lerp(h.y, 0.04, f), 0.6), V(1, lerp(0.05, 0.02, f), 0.2)); }
    if (t > T.tekme && t < T.tekme + 0.5) arrow3(rArrows[0], V(0.5, 0.75, 0.3), V(-1, 0.1, 0), ss(T.tekme, T.tekme + 0.15, t), 1.4);
    if (t > T.serer + 0.2) mark(xMark, V(-0.9, 1.5, 0.5), 0.55, T.serer + 0.2, t, camP);
  }
  // S2 cross-section finds
  if (si === 2) {
    hero.root.visible = false; finds.visible = true;
    if (t > T.mizrak - 0.3) arrow3(yArrows[0], V(-0.6, -0.85, ZF + 0.1), V(0, -1, 0), ss(T.mizrak - 0.3, T.mizrak + 0.1, t), 0.9);
    if (t > T.kemik - 0.3) { arrow3(yArrows[1], V(-0.2, -1.4, ZF + 0.1), V(0, -1, 0), ss(T.kemik - 0.3, T.kemik + 0.1, t), 0.9); arrow3(yArrows[2], V(0.9, -1.55, ZF + 0.1), V(0, -1, 0), ss(T.kemik - 0.1, T.kemik + 0.3, t), 0.9); }
  }
  // S3 hand throw: short, horse flees
  if (si === 3) {
    const rel = T.kolun + 0.4;
    const kk = ss(T.atma - 0.2, rel, t);
    const pose = t < T.atma - 0.2 ? P.holdV : t < rel ? throwPose(kk * kk) : mixPose(throwPose(1), P.shrugF, ss(T.kacar, T.kacar + 0.5, t));
    placeHero(H0, Math.PI / 2, pose, t);
    if (t < rel) { if (t < T.atma - 0.2) { const h = hero.handWorld(1); setSpear(spear, h.clone().add(V(0, -0.8, 0)), V(0.05, 1, 0)); } else heroThrow(kk * kk, false); }
    else { const h0 = V(H0.x + 0.3, 1.5, H0.z - 0.05); flightClamped(spear, h0, V(4.2, 1.6, -0.25), (t - rel) * 0.8); }
    const run = ss(T.kacar - 0.4, T.kacar + 2.0, t);
    placeHorse(horses[0], V(3.2 + run * 6, 0, -0.6), t > T.yavas + 0.4 ? 0 : 0.4); horseAnim(horses[0], t, t > T.kacar - 0.4 ? 'run' : (t > rel + 0.4 ? 'alert' : 'graze'));
    placeHorse(horses[1], V(4.6 + run * 6, 0, -1.6), 0); horseAnim(horses[1], t + 0.4, t > T.kacar - 0.4 ? 'run' : 'graze');
    if (t > T.kolun) rArrows.forEach((a, i) => { if (i > 0) return; arrow3(a, V(H0.x + 0.15, 1.95, H0.z + 0.2), V(1, 0, 0), ss(T.kolun, T.kolun + 0.3, t) * (1 - ss(T.kacar, T.kacar + 0.3, t)), 0.9); });
    if (t > T.kacar + 0.3) mark(xMark, V(0.6, 1.0, 0.2), 0.6, T.kacar + 0.3, t, camP);
  }
  // S4 making the atlatl
  if (si === 4) {
    const carve = t < T.kanca + 0.2;
    if (carve) { placeHero(H0, 0.35, mixPose(P.kneelCarve, { ...P.kneelCarve, ra: [-1.1, -0.1], re: -0.7 }, 0.5 + 0.5 * Math.sin(t * 9)), t);
      const h = hero.handWorld(1), h2 = hero.handWorld(0); setAtl(h2.clone().add(V(-0.05, 0, 0.05)), V(0.6, 0.15, 0.8)); atl.scale.setScalar(ss(T.cozum, T.ucunda, t) * 0.6 + 0.4);
      if (t > T.uzat - 0.3 && t < T.ucunda) arrow3(yArrows[0], V(H0.x + 0.6, 1.7, H0.z + 0.1), V(1, 0, 0), ss(T.uzat - 0.3, T.uzat, t), 0.9);
    } else {
      placeHero(H0, 0.35, P.show, t); atl.scale.setScalar(1);
      const h = hero.handWorld(1); setAtl(h, V(0.15, 1, 0.25));
      if (t > T.kanca) mark(check, h.clone().add(V(0.12, 0.95, 0.2)), 0.45, T.atlatl, t, camP);
    }
    if (t > T.kanca - 0.1 && t < T.kanca + 1.0 && !carve) arrow3(yArrows[1], hero.handWorld(1).add(V(0.35, 0.65, 0.15)), V(-1, -0.2, 0), 1, 0.8);
  } else atl.scale.setScalar(1);
  // S5 zoom: spear butt seats in hook
  if (si === 5) {
    hero.root.visible = false; zAtl.visible = true; zSpear.visible = true;
    const seat = ss(T.mizragin + 0.2, T.oturur + 0.2, t);
    zSpear.position.set(ZX + 0.95 + (1 - seat) * 1.4, ZY + 0.25 + (1 - seat) * 0.9, 0); zSpear.rotation.z = 0.08 + (1 - seat) * 0.25;
    if (t > T.oturur) mark(check, V(ZX + 1.0, ZY + 1.25, 0.3), 0.9, T.oturur + 0.15, t, camP);
    if (t > T.mizragin) arrow3(yArrows[0], V(ZX + 2.3, ZY + 1.4, 0.3), V(-1, -0.7, 0), ss(T.mizragin, T.mizragin + 0.3, t) * (1 - seat * 0.99), 1.4);
  }
  // S6 slow-motion atlatl throw with arcs
  if (si === 6) {
    const r0 = T.mizragin2 - 0.2, r1 = T.firlar;
    const kk = ss(r0, r1, t);
    const pose = t < T.savur + 0.4 ? mixPose(P.holdV, throwPose(0), ss(T.savur, T.savur + 0.4, t)) : throwPose(kk, t > r1 ? 'smile' : 'flat');
    placeHero(H0, Math.PI / 2, pose, t);
    if (!arcH) { const ph = [], pt = []; for (let i = 0; i <= 24; i++) { hero.pose(throwPose(i / 24), 0); hero.root.updateMatrixWorld(true); const r = heroThrow(i / 24, true); ph.push(r.hand.clone().add(V(0, 0, 0.15))); pt.push(r.tip.clone().add(V(0, 0, 0.15))); } arcH = tubeFrom(ph, 0xff5a3c); arcT = tubeFrom(pt, 0xffd23c); hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
    if (t < r1 + 0.05) { const r = heroThrow(t < T.savur + 0.4 ? 0 : kk, true);
      if (t > T.eklem - 0.2) { joint.visible = true; joint.position.copy(r.hand).add(V(0, 0, 0.15)); joint.scale.setScalar(pop(t, T.eklem - 0.2) * (1 + 0.2 * Math.sin(t * 8))); } }
    else { hero.pose(throwPose(1), t); hero.root.updateMatrixWorld(true); const h = hero.handWorld(1); const el = V(0, 0, 0); hero.arms[1].el.getWorldPosition(el); setAtl(h, h.clone().sub(el)); flight(spear, h.clone().add(V(0.4, 0.4, 0)), V(14, 2.0, 0), (t - r1)); }
    const show = ss(r0, r1, t);
    if (t > r0) { arcH.visible = arcT.visible = true; arcH.material.opacity = arcT.material.opacity = 0.95; const n = Math.floor(show * 60) * 6 * 6; arcH.geometry.setDrawRange(0, n); arcT.geometry.setDrawRange(0, n); }
    if (t > T.uzun) { const tip = arcT.geometry.parameters.path.getPoint(0.95); arrow3(yArrows[1], tip.clone().add(V(0.25, 0.25, 0)), V(0.6, -0.4, 0), ss(T.uzun, T.uzun + 0.3, t), 0.8); }
  }
  // S7 bars
  if (si === 7) {
    placeHero(V(BX - 1.1, 0, 1.3), 0.5, t > T.uctu ? P.happy : P.show, t);
    const g1 = ss(T.acemi, T.acemi + 1.0, t), g2 = ss(T.atlatlla, T.atlatlla + 1.2, t);
    const hH = 0.05 + 0.98 * g1, hA = 0.05 + 1.62 * g2;
    barH.visible = barA.visible = true; barH.scale.y = hH; barH.position.y = hH / 2; barA.scale.y = hA; barA.position.y = hA / 2;
    lblH.visible = g1 > 0.5; lblH.position.set(BX - 0.5, hH + 0.3, 0.3); lblH.scale.set(0.9, 0.28, 1);
    lblA.visible = g2 > 0.5; lblA.position.set(BX + 0.5, hA + 0.3, 0.3); lblA.scale.set(0.9, 0.28, 1);
    setSpear(iconSp, V(BX - 0.85, 0.06, 0.45), V(1, 0.02, 0)); iconSp.scale.setScalar(0.7);
    setSpear(iconSp2, V(BX + 0.15, 0.06, 0.45), V(1, 0.02, 0)); iconSp2.scale.setScalar(0.7);
    if (t > T.yuzde) { lblP.visible = true; lblP.position.set(BX + 0.05, 1.55, 0.4); lblP.scale.setScalar(0.85 * pop(t, T.yuzde)); lblP.scale.y *= 0.31; }
    if (t > T.kadin) { // two throwers equalized: two small figures, bars appear behind
      lblP.visible = false; lblH.visible = lblA.visible = false;
      const e = ss(T.kadin, T.kapandi + 0.5, t); const hh = 1.25 + 0.0 * e;
      barH.scale.y = lerp(hH, 1.45, e); barH.position.y = barH.scale.y / 2; barA.scale.y = lerp(hA, 1.62, e); barA.position.y = barA.scale.y / 2;
      barH.material = barH.material; 
      if (t > T.kapandi) mark(check, V(BX, 2.1, 0.3), 0.55, T.kapandi, t, camP);
    }
  }
  // S8 antler hook artifact
  if (si === 8) {
    hero.root.visible = false; antler.visible = true; antler.rotation.set(0.25, -0.5 + (t - T.fransa) * 0.12, 0); antler.scale.setScalar(pop(t, T.fransa, 0.5));
    if (t > T.on - 0.2) { reindeerLbl.visible = true; reindeerLbl.position.set(ZX + 12, ZY + 1.3, 0.5); reindeerLbl.scale.set(1.5 * pop(t, T.on - 0.2), 0.47 * pop(t, T.on - 0.2), 1); }
    if (t > T.kancasi - 0.2) arrow3(yArrows[0], V(ZX + 12.6, ZY + 0.85, 0.6), V(0, -1, 0), ss(T.kancasi - 0.2, T.kancasi + 0.2, t), 1.0);
  }
  // S9 final: long throw from afar
  if (si === 9) {
    const HP = V(-5.2, 0, 0.4);
    const r0 = T.artik + 0.1, r1 = T.uzaktasin + 0.3;
    const kk = ss(r0, r1, t);
    placeHero(HP, Math.PI / 2, t < r1 ? throwPose(kk) : mixPose(throwPose(1), P.happy, ss(r1 + 0.8, r1 + 1.6, t)), t);
    if (t < r1) heroThrow(kk, true); else { const h = hero.handWorld(1); if (t < r1 + 0.8) { const el = V(0, 0, 0); hero.arms[1].el.getWorldPosition(el); setAtl(h, h.clone().sub(el)); }
      flightClamped(spear, V(HP.x + 0.6, 2.0, HP.z - 0.05), V(5.5, 2.4, -0.55), (t - r1) * 0.85); }
    placeHorse(horses[0], V(2.4, 0, -0.8), Math.PI); horseAnim(horses[0], t, 'graze');
    placeHorse(horses[2], V(3.6, 0, -2.0), 2.6); horseAnim(horses[2], t + 2, 'graze');
    if (t > T.soru) { distLine.visible = true; const a = V(HP.x + 0.3, 0.06, 0.4), b = V(1.6, 0.06, -0.7); const e = ss(T.soru, T.soru + 1.2, t); const bb = a.clone().lerp(b, e); distLine.position.copy(a).lerp(bb, 0.5); distLine.scale.set(Math.max(0.01, a.distanceTo(bb)), 1.5, 1.5); distLine.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
      const dd = b.clone().sub(a).normalize(); arrow3(distEnds[0], bb.clone().add(V(0, 0, 0)), dd, e, 1.6); }
    if (t > T.vur + 0.4) mark(check, V(HP.x + 0.1, 2.5, HP.z), 0.6, T.vur + 0.4, t, camP);
  }

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
