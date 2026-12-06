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


// ================= EPISODE 008: deri giysi ve tabaklama =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
grassMat.color.set(0x7a9a5a);
slabBox(-16, 30, -2.8, 0, -30, ZF, grassMat);
{
  const r = rng(81);
  for (let i = 0; i < 40; i++) { const x = -14 + r() * 42; const z = -4.5 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 41); }
  for (let i = 0; i < 10; i++) rock(-8 + r() * 16, 0.05, -1.4 - r() * 2.2, 0.08 + r() * 0.12, 0x8a857c, i + 330);
}

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const KN = { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55 };
Object.assign(P, {
  shiver: { la: [-0.5, -0.35], le: -1.7, ra: [-0.5, -0.35], re: -1.7, sp: 0.15, hdx: 0.1, mouth: 'frown' },
  holdBack: { la: [-0.3, 0.5], le: -1.9, ra: [-0.3, 0.5], re: -1.9, mouth: 'smile' },
  sniff: { la: [-0.3, 0.5], le: -1.9, ra: [-0.9, -0.2], re: -2.1, hdy: 0.5, hdz: 0.15, mouth: 'frown' },
  bend: { la: [-1.0, 0.1], le: -0.6, ra: [-1.0, 0.1], re: -0.6, sp: 0.2, hdx: 0.3, mouth: 'flat' },
  shrugF: { la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'frown' },
  kneelWork: { ...KN, la: [-0.9, -0.1], ra: [-0.9, -0.1], le: -0.7, re: -0.7, sp: 0.45, hdx: 0.4 },
  pull: { la: [-1.2, 0.5], le: -0.3, ra: [-1.2, 0.5], re: -0.3, sp: -0.1, ll: -0.3, lk: 0.2, rl: 0.3, rk: 0.1, mouth: 'flat' },
  happy: { la: [-0.4, 0.3], le: -1.6, ra: [-0.4, 0.3], re: -1.6, hdx: -0.1, mouth: 'smile' },
  show: { la: [-0.2, 0.06], le: -0.2, ra: [-1.3, 0.1], re: -0.9, hdx: 0.15, hdy: -0.3, mouth: 'smile' },
});

// ---------- hide (low-poly deer skin outline) ----------
function hideShape(s = 1) {
  const pts = [[0, 0.55], [0.18, 0.5], [0.32, 0.62], [0.42, 0.55], [0.36, 0.38], [0.45, 0.1], [0.62, 0.0], [0.45, -0.12], [0.4, -0.42], [0.55, -0.62], [0.35, -0.6], [0.2, -0.45], [0, -0.5]];
  const sh = new THREE.Shape(); const all = [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  all.forEach(([x, y], i) => i ? sh.lineTo(x * s, y * s) : sh.moveTo(x * s, y * s)); sh.closePath(); return sh;
}
const HIDE_RAW = new THREE.Color(0x9a5a3e), HIDE_STIFF = new THREE.Color(0xcfae7c), HIDE_SOFT = new THREE.Color(0xe2c79a), HIDE_SMOKE = new THREE.Color(0xb88a52);
function hideObj(s) {
  const m = new THREE.MeshStandardMaterial({ color: HIDE_RAW, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  const o = mesh(new THREE.ExtrudeGeometry(hideShape(s), { depth: 0.025, bevelEnabled: false }), m); o.userData.m = m; scene.add(o); return o;
}
const hideA = hideObj(1.0);     // on ground / log / frame
const hideB = hideObj(1.0); // crack second half
const cape = hideObj(0.75);    // worn on back
function setHide(o, col) { o.visible = true; o.userData.m.color.copy(col); }

// ---------- props ----------
const sunBall = mesh(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshBasicMaterial({ color: 0xffd25a }), false, false); scene.add(sunBall);
const sunRays = arrows(6, 0xffd23c, 0.5);
const logBeam = mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.0, 8), mat(0x7a5532)); logBeam.rotation.z = 1.25; scene.add(logBeam);
const scraper = mesh(new THREE.DodecahedronGeometry(0.08, 0), mat(0x8c8f8c)); scraper.scale.set(1.4, 0.6, 1); scene.add(scraper);
const bowl = mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0x6b4a2b, { side: THREE.DoubleSide })); scene.add(bowl);
const brainM = mesh(new THREE.IcosahedronGeometry(0.11, 1), mat(0xe8a0a0)); brainM.scale.y = 0.7; scene.add(brainM);
const frame = new THREE.Group(); scene.add(frame);
{ const w = mat(0x6b4a2b); for (const [x, y, l, rz] of [[-0.75, 0.95, 1.9, 0], [0.75, 0.95, 1.9, 0], [0, 1.85, 1.7, Math.PI / 2], [0, 0.22, 1.7, Math.PI / 2]]) { const b = mesh(new THREE.CylinderGeometry(0.04, 0.045, l, 6), w); b.rotation.z = rz; add(frame, b, x, y, 0); }
  const cord = mat(0xd8c090); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; const c = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 4), cord, false, false); c.position.set(Math.cos(a) * 0.55, 1.03 + Math.sin(a) * 0.62, 0.0); c.rotation.z = a + Math.PI / 2; frame.add(c); } }
const FIRE = V(1.0, 0, -0.2);
const fireLight = new THREE.PointLight(0xff8a3a, 0, 6); scene.add(fireLight);
const flames = []; { const cols = [0xff6a1a, 0xff9a2a, 0xffd25a]; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1 - i * 0.012, 0.4 - i * 0.04, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.92 })); f.userData.ph = i * 1.3; f.userData.off = V((i % 3 - 1) * 0.06, 0, ((i * 7) % 3 - 1) * 0.05); scene.add(f); flames.push(f); } }
function updFire(t, on = 1) {
  flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 11 + f.userData.ph) + 0.12 * Math.sin(t * 23 + i); f.visible = on > 0.01; f.scale.set(on, k * on, on); f.position.set(FIRE.x + f.userData.off.x, 0.1 + (0.2 - i * 0.02) * k * on, FIRE.z + f.userData.off.z); f.rotation.y = t * 2 + i; });
  fireLight.position.set(FIRE.x, 0.6, FIRE.z + 0.4); fireLight.intensity = on * (2.2 + 0.5 * Math.sin(t * 13));
}
const tent = new THREE.Group(); scene.add(tent);
{ for (let i = 0; i < 3; i++) { const p = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.7, 5), mat(0x6b4a2b)); const a = i / 3 * 6.28; p.position.set(Math.cos(a) * 0.3, 0.8, Math.sin(a) * 0.3); p.rotation.set(-Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35); tent.add(p); }
  const c = mesh(new THREE.ConeGeometry(0.42, 1.1, 7, 1, true), new THREE.MeshStandardMaterial({ color: HIDE_SOFT, roughness: 0.95, flatShading: true, side: THREE.DoubleSide })); c.position.y = 1.0; tent.add(c); tent.userData.m = c.material; }
const firewood = []; for (let i = 0; i < 3; i++) { const b = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 5), mat(0x5a3a20)); b.rotation.set(Math.PI / 2, i * 1.05, 0.3); scene.add(b); firewood.push(b); }
const smoke = puffs(14, 0xb8b0a8);
const stink = puffs(10, 0x9ac040);
const snow = puffs(60, 0xffffff);
const drops = Array.from({ length: 10 }, () => { const d = mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5aa8ff, roughness: 0.2 }), false, false); scene.add(d); return d; });
const flecks = puffs(10, 0xd04a3a);

// ---------- zoom: fibers ----------
const ZX = 40, ZY = 20;
const fibers = []; const coats = [];
{ const r = rng(5); for (let i = 0; i < 7; i++) {
  const pts = []; for (let j = 0; j <= 8; j++) pts.push(V(-1.6 + j * 0.4, Math.sin(j * 1.3 + i) * 0.06, 0));
  const f = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 6), new THREE.MeshStandardMaterial({ color: 0xd8a080, roughness: 0.6, flatShading: true }), false, false); scene.add(f); fibers.push(f);
  const c = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xffd23c, transparent: true, opacity: 0.45, roughness: 0.3, depthWrite: false }), false, false); c.renderOrder = 5; scene.add(c); coats.push(c);
  f.userData.ph = r() * 6; f.userData.z = (r() - 0.5) * 0.4; } }
const oil = Array.from({ length: 14 }, () => { const d = mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffd23c, roughness: 0.3 }), false, false); scene.add(d); return d; });
function fiberY(i, mode) { const spread = (i - 3) * 0.36; return mode === 'stuck' ? (i - 3) * 0.15 : spread; }
function updFibers(t, stick, coat, slide) {
  fibers.forEach((f, i) => { f.visible = true; const y = lerp((i - 3) * 0.36, (i - 3) * 0.145, stick) + Math.sin(t * 2 + f.userData.ph) * 0.03 * (1 - stick) + Math.sin(t * 3 + i) * 0.05 * slide;
    f.position.set(ZX + Math.sin(t * 2.5 + i * 1.7) * 0.12 * slide, ZY + y, f.userData.z * (1 - stick));
    f.material.color.set(0xd8a080).lerp(new THREE.Color(0xa87850), stick);
    coats[i].visible = coat > 0.01; coats[i].position.copy(f.position); coats[i].material.opacity = 0.45 * coat; });
}

// ---------- zoom: microbes on wet hide ----------
const MX = 60, MY = 20;
const wetHide = mesh(new THREE.BoxGeometry(5, 0.5, 2), new THREE.MeshStandardMaterial({ color: HIDE_RAW, roughness: 0.4, flatShading: true })); wetHide.position.set(MX, MY - 0.75, 0); scene.add(wetHide);
const bugs = swarm(10, [MX - 1.4, MX + 1.4, MY - 0.5, MY + 0.6, -0.4, 0.6], 2.2, 13);

// ---------- cross-section: lissoir finds ----------
const finds = new THREE.Group(); scene.add(finds);
{ const bone = mat(0xe8dcbc);
  for (const [x, y, rz, l] of [[-0.5, -1.2, 0.12, 0.9], [0.55, -1.55, -0.2, 0.75], [0.1, -1.95, 0.05, 0.6]]) { const b = mesh(new THREE.BoxGeometry(l, 0.12, 0.05), bone, false, false); b.rotation.z = rz; add(finds, b, x, y, ZF + 0.03); const tip = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), bone, false, false); tip.rotation.x = Math.PI / 2; add(finds, tip, x + Math.cos(rz) * l / 2, y + Math.sin(rz) * l / 2, ZF + 0.03); }
  const r = rng(4); for (let i = 0; i < 8; i++) { const s = mesh(new THREE.TetrahedronGeometry(0.05 + r() * 0.04, 0), mat(0x8a857c), false, false); add(finds, s, -1.2 + r() * 2.4, -0.7 - r() * 1.5, ZF + 0.03); } }
finds.visible = false;

// ---------- Ötzi-like figure (iceman: generic, fur hat) ----------
const ice = new Char({ skin: 0xd9a27a, shirt: 0x7a5a3a, pants: 0x8a6a48, hair: 0x3a2a1a, shoe: 0x4a3220, belt: 0x3a2618, bareArms: false });
const hat = mesh(new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x4a3020)); add(ice.head, hat, 0, 0.27, 0);
const stripes = []; for (let i = 0; i < 4; i++) { const s = mesh(new THREE.CylinderGeometry(0.175 + 0.0 * i, 0.19, 0.08, 8), mat(i % 2 ? 0xc8a878 : 0x5a3a24)); add(ice.spine, s, 0, 0.14 + i * 0.13, 0); stripes.push(s); }
const mountain = []; { const r = rng(17); for (let i = 0; i < 5; i++) { const m = mesh(new THREE.ConeGeometry(2.5 + r() * 2, 4 + r() * 3, 6), mat(0x9aa4b0)); m.position.set(90 - 8 + i * 4, 1.6, -9 - r() * 4); scene.add(m); const c = mesh(new THREE.ConeGeometry(1.0, 1.4, 6), mat(0xffffff)); c.position.set(m.position.x, m.position.y + m.geometry.parameters.height / 2 - 0.55, m.position.z); scene.add(c); mountain.push(m, c); } }
const snowGround = mesh(new THREE.BoxGeometry(14, 0.06, 10), mat(0xf0f4f8)); snowGround.position.set(90, 0.03, -2); scene.add(snowGround);
const IX = 90;
const animalIcons = [0xf0ece0, 0x8a6a48, 0x3a2a1a, 0x5a3a24, 0xb07a4a].map(c => { const m = mesh(new THREE.IcosahedronGeometry(0.13, 0), mat(c), false, false); scene.add(m); return m; });

// ---------- labels ----------
function label(text, col = '#ffffff', bg = 'rgba(20,14,10,0.75)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 20, 496, 120, 40); g.fill();
  g.fillStyle = col; g.font = 'bold 72px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 82);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.renderOrder = 30; s.scale.set(1.2, 0.375, 1); scene.add(s); return s;
}
const lbl50 = label('~50.000 yıl', '#ffd23c'), lbl53 = label('~5.300 yıl', '#ffd23c'), lbl5 = label('5+ hayvan', '#ffffff');

const yArrows = arrows(6, 0xffd23c, 0.3);
const rArrows = arrows(4, 0xff5a3c, 0.3);
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
const check = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, depthTest: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), m); a.position.set(-0.07, -0.03, 0); a.rotation.z = 0.7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.02), m); b.position.set(0.07, 0.05, 0); b.rotation.z = -0.55; a.renderOrder = b.renderOrder = 25; check.add(a, b); scene.add(check); }
function mark(o, p, s, t0, t, camP) { o.visible = t > t0; o.position.copy(p); o.scale.setScalar(s * pop(t, t0)); o.lookAt(camP); }

// ---------- looks ----------
const SKY_ZOOM = gradTex('#141018', '#221a22', '#2a2026');
const SKY_COLD = gradTex('#7f8fa6', '#b9c4d2', '#dde3ea');
function setLook(mode) {
  if (mode === 'day') { scene.background = SKY_DAY; scene.fog.color.set(0xd8e3ee); scene.fog.near = 18; scene.fog.far = 55; hemi.color.set(0xe8eeff); hemi.intensity = 1.25; sun.color.set(0xfff4e6); sun.intensity = 2.4; renderer.toneMappingExposure = 1.05; }
  if (mode === 'cold') { scene.background = SKY_COLD; scene.fog.color.set(0xc8d2de); scene.fog.near = 12; scene.fog.far = 45; hemi.color.set(0xdde8ff); hemi.intensity = 1.3; sun.color.set(0xe0ecff); sun.intensity = 1.6; renderer.toneMappingExposure = 1.0; }
  if (mode === 'eve') { scene.background = SKY_DUSK; scene.fog.color.set(0xe0b090); scene.fog.near = 16; scene.fog.far = 50; hemi.color.set(0xffe0c8); hemi.intensity = 1.15; sun.color.set(0xffc08a); sun.intensity = 2.2; renderer.toneMappingExposure = 1.05; }
  if (mode === 'zoom' || mode === 'cut') { scene.background = SKY_ZOOM; scene.fog.color.set(0x221a22); scene.fog.near = 30; scene.fog.far = 80; hemi.color.set(0xe8eeff); hemi.intensity = 1.45; sun.color.set(0xfff4e6); sun.intensity = 2.2; renderer.toneMappingExposure = 1.05; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 70.9;
const H0 = V(0, 0, 0.4);
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    soguk: w('soğuktan'), yok: w('yok'), avlad: w('avladığın'), postu: w('postunu'), sirt: w('sırtına'), ama: w('ama', 7), kok: w('kokmaya'), curu: w('çürüyor'),
    nemli: w('nemli'), bakteri: w('bakteriler'), gunes: w('güneşte'), kurut: w('kurutmayı'), tahta: w('tahta'), sert: w('sertleşir'), egince: w('eğince'), catlar: w('çatlar'),
    cunku: w('çünkü'), kuruyan: w('kuruyan'), yapisti: w('yapıştı'), once: w('önce', 22), et: w('et', 24.5), kazi: w('kazıyıcıyla'), temiz: w('temizlersin'),
    sonra: w('sonra', 28), beyin: w('beynini'), ezip: w('ezip'), yedir: w('yedirirsin'), beyindeki: w('beyindeki'), kaplar: w('kaplar'),
    deriK: w('deri', 35), gerer: w('gerer'), ova: w('ovalarsın'), lifler: w('lifler', 38), yapisamaz: w('yapışamaz'), yumusak: w('yumuşak', 40),
    son: w('son', 41.5), duman: w('dumanda'), tutsu: w('tütsülersin'), islansa: w('ıslansa'), sertlesmez: w('sertleşmez'),
    fransa: w('fransa'), elli: w('elli'), kaburga: w('kaburgasından'), bulundu: w('bulundu'),
    alp: w('alplerdeki'), bes: w('beş', 56), buz: w('buz'), giysi: w('giysileri'), enaz: w('en', 60), sapka: w('şapkası'),
    kis2: w('kış', 64), bukez: w('bu', 66.5), kendi: w('kendi', 67), var: w('var', 69),
  });
  const HC = (dx, dy, dz, ly) => V(H0.x + dx, dy, H0.z + dz);
  SHOTS = [
    [0, T.avlad, V(0.3, 1.5, 5.2), V(0, 1.0, 0), V(0.1, 1.35, 4.2), V(0, 0.95, 0), 44, 'cold'],
    [T.avlad, T.nemli, V(0.9, 1.5, 4.4), V(0.1, 1.0, 0), V(0.6, 1.4, 3.9), V(0.1, 0.95, 0), 44, 'cold'],
    [T.nemli, T.gunes, V(MX, MY + 0.3, 5.2), V(MX, MY - 0.1, 0), V(MX, MY + 0.2, 4.4), V(MX, MY - 0.1, 0), 42, 'zoom'],
    [T.gunes, T.cunku, V(0.2, 2.4, 4.9), V(0.3, 0.8, -0.3), V(0.1, 2.0, 4.4), V(0.2, 0.75, -0.3), 46, 'day'],
    [T.cunku, T.once, V(ZX, ZY + 0.2, 5.6), V(ZX, ZY, 0), V(ZX, ZY + 0.1, 4.8), V(ZX, ZY, 0), 42, 'zoom'],
    [T.once, T.sonra, V(-0.6, 1.5, 4.6), V(0.2, 0.6, 0), V(-0.4, 1.4, 4.1), V(0.2, 0.6, 0), 44, 'day'],
    [T.sonra, T.beyindeki, V(0.7, 1.5, 4.6), V(0.1, 0.6, 0.2), V(0.5, 1.4, 4.1), V(0.1, 0.6, 0.2), 44, 'day'],
    [T.beyindeki, T.deriK, V(ZX, ZY + 0.2, 5.6), V(ZX, ZY, 0), V(ZX - 0.3, ZY + 0.1, 4.6), V(ZX, ZY, 0), 42, 'zoom'],
    [T.deriK, T.lifler, V(0.2, 1.3, 4.6), V(0.0, 1.0, 0), V(0.1, 1.25, 4.1), V(0.0, 1.0, 0), 44, 'day'],
    [T.lifler, T.son, V(ZX, ZY + 0.2, 5.0), V(ZX, ZY, 0), V(ZX + 0.3, ZY + 0.1, 4.4), V(ZX, ZY, 0), 42, 'zoom'],
    [T.son, T.fransa, V(-0.2, 1.6, 4.8), V(0.4, 0.8, -0.2), V(0.0, 1.5, 4.2), V(0.4, 0.8, -0.2), 44, 'eve'],
    [T.fransa, T.alp, V(0.0, -1.4, 4.6), V(0.0, -1.5, ZF), V(0.0, -1.45, 4.0), V(0.0, -1.55, ZF), 42, 'cut'],
    [T.alp, T.kis2, V(IX + 0.2, 1.5, 4.6), V(IX, 1.05, -0.4), V(IX + 0.1, 1.4, 4.0), V(IX, 1.05, -0.4), 44, 'cold'],
    [T.kis2, DUR, V(0.2, 1.45, 4.6), V(0, 1.0, 0), V(-0.3, 1.9, 6.0), V(0, 0.95, 0), 46, 'eve'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

const ALL = () => [hideA, hideB, cape, sunBall, ...sunRays, logBeam, scraper, bowl, brainM, frame, tent, ...firewood, ...smoke, ...stink, ...snow, ...drops, ...flecks, ...fibers, ...coats, ...oil, wetHide, ...bugs, finds, ice.root, lbl50, lbl53, lbl5, ...animalIcons, ...yArrows, ...rArrows, xMark, check, ...flames, snowGround, ...mountain];
function hideAll() {
  ALL().forEach(o => o.visible = false); fireLight.intensity = 0;
  hero.root.visible = true; hero.root.rotation.set(0, 0, 0); hero.root.scale.setScalar(1);
  [hideA, hideB, cape].forEach(o => { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
}
function placeHero(pos, ry, pose, t, rz = 0) { hero.root.position.copy(pos); hero.root.rotation.set(0, ry, rz); hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
function wearCape(col) { // hide hangs on hero's back
  setHide(cape, col); const p = V(0, 0, 0); hero.spine.getWorldPosition(p);
  cape.position.set(p.x, p.y + 0.38, p.z - 0.2); cape.rotation.set(0.12, Math.PI, 0); cape.scale.set(0.85, 1.05, 1);
}
function snowfall(t, cx, cz, n = 60, k = 1) { snow.forEach((s, i) => { if (i >= n) return; const r = (i * 0.618) % 1, q = (i * 0.377) % 1; s.visible = true; const y = 3.2 - ((t * 0.45 + r * 3.2) % 3.2); s.position.set(cx - 2.2 + q * 4.4 + Math.sin(t + i) * 0.1, y, cz - 1.5 + r * 2.6); s.scale.setScalar(0.06); s.material.opacity = 0.9 * k; }); }
function rise(list, t, base, n, spd, spread, size, op) { list.forEach((s, i) => { if (i >= n) return; const u = ((t * spd + i / n) % 1); s.visible = true; s.position.set(base.x + Math.sin(i * 2.3 + t) * spread * u, base.y + u * 1.4, base.z + Math.cos(i * 1.7) * spread * 0.5 * u); s.scale.setScalar(size * (0.5 + u)); s.material.opacity = op * Math.sin(u * Math.PI); }); }

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();

  // S0: winter, nothing to wear — shivering
  if (si === 0) {
    const sh = Math.sin(t * 40) * 0.03;
    placeHero(H0, 0.15, { ...P.shiver, hdz: sh, sz: sh * 0.5 }, t);
    snowfall(t, 0, 0.3);
    if (t > T.soguk) { [0, 1].forEach(i => arrow3(rArrows[i], V(-0.6 + i * 1.2, 1.3, 0.5), V(i ? -1 : 1, -0.2, 0), ss(T.soguk, T.soguk + 0.3, t), 0.9)); }
  }
  // S1: hide on back -> stinks, rots
  if (si === 1) {
    const on = ss(T.postu, T.sirt + 0.4, t);
    let pose = t < T.postu ? P.shiver : (t < T.kok ? P.holdBack : P.sniff);
    placeHero(H0, 0.15 + (t > T.kok ? 0.3 : 0), pose, t);
    snowfall(t, 0, 0.3, 30);
    if (t > T.postu) { wearCape(HIDE_RAW.clone().lerp(new THREE.Color(0x6a7a3a), ss(T.kok, T.curu + 0.5, t) * 0.6)); cape.position.y += (1 - on) * 0.8; cape.position.z += (1 - on) * 0.6; }
    if (t > T.kok) rise(stink, t, V(H0.x + 0.1, 0.9, H0.z + 0.1), 10, 0.5, 0.6, 0.35, 1.0);
    if (t > T.curu) mark(xMark, V(H0.x + 0.65, 1.85, H0.z + 0.2), 0.5, T.curu, t, camP);
  }
  // S2: zoom microbes on wet hide
  if (si === 2) {
    hero.root.visible = false; wetHide.visible = true;
    updSwarm(bugs, t, ss(T.nemli, T.nemli + 0.6, t), 0, 1 + 0.15 * ss(T.bakteri, T.bakteri + 1.5, t));
  }
  // S3: drying in the sun -> stiff, cracks
  if (si === 3) {
    sunBall.visible = true; sunBall.position.set(1.8, 3.2, -2.0);
    sunRays.forEach((a, i) => { if (i > 2) return; arrow3(a, V(1.4 - i * 0.55, 2.4, -1.2 + i * 0.2), V(-0.35, -1, 0.3), ss(T.kurut, T.kurut + 0.4, t), 1.0); });
    const stiff = ss(T.tahta - 0.5, T.sert + 0.3, t);
    if (t < T.egince) {
      setHide(hideA, HIDE_RAW.clone().lerp(HIDE_STIFF, stiff)); hideA.position.set(0.3, 0.03, -0.3); hideA.rotation.set(-Math.PI / 2, 0, 0.3);
      placeHero(V(-0.55, 0, 0.4), 0.6, t > T.tahta ? P.shrugF : P.stand, t);
    } else {
      const c = ss(T.catlar - 0.1, T.catlar + 0.25, t);
      placeHero(V(0.3, 0, 0.6), 0, P.bend, t);
      const h0 = hero.handWorld(0), h1 = hero.handWorld(1);
      const mid = h0.clone().lerp(h1, 0.5).add(V(0, 0, 0.12));
      setHide(hideA, HIDE_STIFF); setHide(hideB, HIDE_STIFF);
      hideA.scale.set(0.36, 0.36, 1); hideB.scale.set(0.36, 0.36, 1);
      hideA.position.copy(mid).add(V(-0.02 - c * 0.15, -0.02 * c, 0)); hideA.rotation.set(0, 0, 0.6 * c);
      hideB.position.copy(mid).add(V(0.02 + c * 0.15, -0.02 * c, 0.005)); hideB.rotation.set(0, 0, -0.6 * c);
      if (t > T.catlar) mark(xMark, mid.clone().add(V(0.42, 0.5, 0)), 0.45, T.catlar, t, camP);
    }
  }
  // S4: fibers glue together
  if (si === 4) {
    hero.root.visible = false;
    const st = ss(T.kuruyan, T.yapisti + 0.3, t);
    updFibers(t, st, 0, 0);
    if (t > T.kuruyan) { arrow3(yArrows[0], V(ZX + 1.9, ZY + 1.4, 0.3), V(0, -1, 0), ss(T.kuruyan, T.kuruyan + 0.3, t) * (1 - st * 0.7), 1.2); arrow3(yArrows[1], V(ZX + 1.9, ZY - 1.4, 0.3), V(0, 1, 0), ss(T.kuruyan, T.kuruyan + 0.3, t) * (1 - st * 0.7), 1.2); }
    if (t > T.yapisti + 0.3) mark(xMark, V(ZX + 1.3, ZY + 0.9, 0.5), 0.8, T.yapisti + 0.3, t, camP);
  }
  // S5: scraping on a log
  if (si === 5) {
    logBeam.visible = true; logBeam.position.set(0.5, 0.35, 0); logBeam.rotation.set(0, 0, 1.25);
    setHide(hideA, HIDE_RAW); hideA.position.set(0.62, 0.62, 0.15); hideA.rotation.set(-0.35, 0, 1.25 - Math.PI / 2 + Math.PI / 2); hideA.scale.set(0.55, 0.55, 1);
    const sw = Math.sin(t * 7);
    placeHero(V(-0.15, 0, 0.75), 0.5, { ...P.kneelWork, ra: [-1.0 + sw * 0.15, -0.05], re: -0.6 - sw * 0.2 }, t);
    const h = hero.handWorld(1); scraper.visible = true; scraper.position.copy(h).add(V(0.05, -0.05, 0.02));
    if (t > T.et - 0.2) flecks.forEach((f, i) => { const u = ((t * 1.3 + i / 10) % 1); f.visible = true; f.position.set(h.x + 0.1 + u * 0.4 * Math.cos(i), h.y - u * 0.5, h.z + 0.1 + u * 0.3 * Math.sin(i * 2)); f.scale.setScalar(0.06); f.material.opacity = 0.9 * (1 - u); });
    if (t > T.kazi) arrow3(yArrows[0], h.clone().add(V(0.0, 0.45, 0.05)), V(0, -1, 0), ss(T.kazi, T.kazi + 0.3, t), 0.9);
    if (t > T.temiz + 0.3) mark(check, V(0.4, 1.4, 0.4), 0.5, T.temiz + 0.3, t, camP);
  }
  // S6: brain worked into hide
  if (si === 6) {
    logBeam.visible = true; logBeam.position.set(0.5, 0.35, 0); logBeam.rotation.set(0, 0, 1.25);
    const sm = ss(T.yedir - 0.3, T.yedir + 1.0, t);
    setHide(hideA, HIDE_STIFF.clone().lerp(new THREE.Color(0xd8b8a0), sm)); hideA.position.set(0.62, 0.62, 0.15); hideA.rotation.set(-0.35, 0, 1.25); hideA.scale.set(0.55, 0.55, 1);
    bowl.visible = true; bowl.position.set(-0.55, 0.16, 0.9); bowl.rotation.set(Math.PI, 0, 0);
    const rub = t > T.yedir - 0.3; const sw = Math.sin(t * 5);
    placeHero(V(-0.15, 0, 0.75), 0.5, rub ? { ...P.kneelWork, ra: [-1.0 + sw * 0.2, -0.1 + sw * 0.1], re: -0.6, la: [-1.0 - sw * 0.2, -0.1], le: -0.6 } : { ...P.kneelWork, ra: [-0.6, -0.3], re: -0.9 }, t);
    brainM.visible = true;
    if (t < T.ezip + 0.2) brainM.position.set(-0.55, 0.2, 0.9); else { const h = hero.handWorld(1); brainM.position.copy(h); brainM.scale.set(1 - sm * 0.7, 0.5, 1 - sm * 0.7); }
    if (t < T.ezip + 0.2) brainM.scale.set(1, 0.7, 1);
    if (t > T.beyin && t < T.ezip + 0.6) arrow3(yArrows[0], V(-0.55, 0.65, 0.9), V(0, -1, 0), ss(T.beyin, T.beyin + 0.3, t), 0.9);
  } else brainM.scale.set(1, 0.7, 1);
  // S7: oil coats fibers
  if (si === 7) {
    hero.root.visible = false;
    const c = ss(T.yaglar ?? T.beyindeki + 0.6, T.kaplar + 0.3, t);
    updFibers(t, 0, c, 0);
    oil.forEach((d, i) => { const u = clamp((t - T.beyindeki - i * 0.08) / 1.4); d.visible = u > 0 && u < 1; const tx = ZX - 1.4 + (i % 7) * 0.45, ty = ZY + (i % 7 - 3) * 0.36; d.position.set(tx, lerp(ZY + 2.2 + (i % 3) * 0.3, ty, u), 0.2); d.scale.setScalar(1 - u * 0.6); });
    if (t > T.kaplar + 0.2) mark(check, V(ZX + 1.5, ZY + 1.5, 0.5), 0.8, T.kaplar + 0.2, t, camP);
  }
  // S8: stretching on a frame
  if (si === 8) {
    frame.visible = true; frame.position.set(0.25, 0, -0.35);
    setHide(hideA, new THREE.Color(0xd8b8a0).lerp(HIDE_SOFT, ss(T.deriK, T.lifler, t))); hideA.position.set(0.25, 1.03, -0.36); hideA.scale.set(0.95, 0.95, 1);
    const sw = Math.sin(t * 6);
    placeHero(V(-0.35, 0, 0.35), -0.2, t > T.ova - 0.1 ? { ...P.bend, ra: [-1.2 + sw * 0.15, 0.1], re: -0.5, la: [-1.2 - sw * 0.15, 0.1], le: -0.5 } : P.pull, t);
    if (t > T.gerer - 0.2) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y], i) => arrow3(yArrows[i], V(0.25 + x * 0.32, 1.03 + y * 0.42, 0.0), V(x, y, 0), ss(T.gerer - 0.2, T.gerer + 0.2, t) * (1 - ss(T.ova + 0.3, T.ova + 0.6, t)), 0.8));
  }
  // S9: fibers stay apart, soft
  if (si === 9) {
    hero.root.visible = false;
    updFibers(t, 0, 1, ss(T.lifler, T.lifler + 0.6, t));
    if (t > T.yapisamaz) { arrow3(yArrows[0], V(ZX - 2.0, ZY + 0.3, 0.3), V(-1, 0, 0), ss(T.yapisamaz, T.yapisamaz + 0.3, t), 0.9); arrow3(yArrows[1], V(ZX + 2.0, ZY - 0.3, 0.3), V(1, 0, 0), ss(T.yapisamaz, T.yapisamaz + 0.3, t), 0.9); }
    if (t > T.yumusak) mark(check, V(ZX + 1.4, ZY + 1.5, 0.5), 0.8, T.yumusak, t, camP);
  }
  // S10: smoking over a fire, rain doesn't stiffen it
  if (si === 10) {
    tent.visible = true; tent.position.copy(FIRE); tent.userData.m.color.copy(HIDE_SOFT).lerp(HIDE_SMOKE, ss(T.duman, T.islansa, t));
    updFire(t, 0.6); firewood.forEach((b, i) => { b.visible = true; b.position.set(FIRE.x, 0.05, FIRE.z); });
    rise(smoke, t, V(FIRE.x, 1.4, FIRE.z), 14, 0.35, 0.35, 0.35, 0.85);
    placeHero(V(-0.1, 0, 0.6), 0.7, t > T.islansa ? P.show : P.stand, t);
    if (t > T.islansa) drops.forEach((d, i) => { const u = ((t * 1.2 + i * 0.1) % 1); d.visible = true; d.position.set(FIRE.x - 0.5 + (i % 5) * 0.25, 2.4 - u * 1.4, FIRE.z + 0.3 + (i % 2) * 0.2); });
    if (t > T.sertlesmez) mark(check, V(FIRE.x, 2.25, FIRE.z + 0.3), 0.5, T.sertlesmez, t, camP);
  }
  // S11: cross-section finds (lissoirs)
  if (si === 11) {
    hero.root.visible = false; finds.visible = true;
    if (t > T.elli - 0.2) { lbl50.visible = true; lbl50.position.set(0, -1.32, ZF + 0.4); lbl50.scale.set(0.5 * pop(t, T.elli - 0.2), 0.156 * pop(t, T.elli - 0.2), 1); }
    if (t > T.kaburga - 0.2) [[-0.5, -1.2], [0.55, -1.55], [0.1, -1.95]].forEach(([x, y], i) => arrow3(yArrows[i], V(x - 0.4, y + 0.1, ZF + 0.15), V(1, -0.2, 0), ss(T.kaburga - 0.2 + i * 0.15, T.kaburga + 0.2 + i * 0.15, t), 0.7));
  }
  // S12: iceman in the snowy Alps
  if (si === 12) {
    hero.root.visible = false; snowGround.visible = true; mountain.forEach(m => m.visible = true);
    ice.root.visible = true; ice.root.position.set(IX, 0.06, 0); ice.root.rotation.set(0, 0.25, 0); ice.pose({ ...P.stand, hdy: Math.sin(t) * 0.1 }, t); ice.root.updateMatrixWorld(true);
    snowfall(t, IX, 0, 40, 0.7);
    if (t > T.bes - 0.2) { lbl53.visible = true; lbl53.position.set(IX, 2.62, 0.2); lbl53.scale.set(1.1 * pop(t, T.bes - 0.2), 0.34 * pop(t, T.bes - 0.2), 1); }
    if (t > T.enaz - 0.2) { lbl53.visible = false; lbl5.visible = true; lbl5.position.set(IX, 2.5, 0.2); lbl5.scale.set(1.1 * pop(t, T.enaz - 0.2), 0.34 * pop(t, T.enaz - 0.2), 1);
      animalIcons.forEach((a, i) => { a.visible = t > T.enaz + i * 0.18; a.position.set(IX + [-0.7, -0.7, 0.7, 0.7, 0.7][i], [1.4, 1.0, 1.4, 1.0, 0.6][i], 0.3); a.scale.setScalar(pop(t, T.enaz + i * 0.18)); a.rotation.y = t; }); }
    if (t > T.sapka - 0.1) { animalIcons.forEach(a => a.visible = false); lbl5.visible = false; const hp = V(0, 0, 0); hat.getWorldPosition(hp); arrow3(yArrows[0], hp.clone().add(V(0.0, 0.62, 0.1)), V(0, -1, 0), ss(T.sapka - 0.1, T.sapka + 0.2, t), 1.0); }
    ice.root.visible = true;
  }
  // S13: final — winter again, warm in soft hide
  if (si === 13) {
    placeHero(H0, 0.15, t > T.kendi ? P.happy : P.stand, t);
    wearCape(HIDE_SMOKE); cape.scale.set(1.0, 1.15, 1);
    snowfall(t, 0, 0.3, 50);
    if (t > T.var - 0.3) mark(check, V(H0.x + 0.6, 2.0, H0.z + 0.2), 0.5, T.var - 0.3, t, camP);
  }

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
