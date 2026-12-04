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

// ================= EPISODE 006: gece kampı =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-14, 30, -2.8, 0, -30, ZF, grassMat);
{
  const r = rng(61);
  for (let i = 0; i < 40; i++) { const x = -12 + r() * 40; const z = -3.8 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 15); }
  for (let i = 0; i < 10; i++) rock(-5 + r() * 9, 0.05, -1.6 - r() * 2, 0.08 + r() * 0.12, 0x8a857c, i + 190);
}
tree(4.2, -1.4, 1.1, 88);

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const chimp = new Char({ skin: 0xc9a27e, shirt: 0x2e2218, pants: 0x2e2218, hair: 0x231a12, shoe: 0x2e2218, bareArms: false });
chimp.root.scale.setScalar(0.75);
const KN = { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55 };
const SIT = { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0 };
Object.assign(P, {
  lie: { la: [0, 0.1], ra: [0, 0.1], le: -0.3, re: -0.3, hdz: 0.0, mouth: 'flat' },
  lieSleep: { la: [-0.4, 0.1], ra: [-1.2, 0.1], le: -1.6, re: -1.2, hdz: 0.0, ll: -0.3, lk: 0.5, mouth: 'flat' },
  sitWeave: { ...SIT, la: [-1.2, -0.2], ra: [-1.2, -0.2], le: -1.0, re: -1.0, sp: 0.1, hdx: 0.3 },
  sitWeave2: { ...SIT, la: [-1.4, 0.3], ra: [-1.0, -0.4], le: -0.6, re: -1.4, sp: 0.1, hdx: 0.3 },
  sitHappy: { ...SIT, la: [-0.4, 0.3], ra: [-0.4, 0.3], le: -1.6, re: -1.6, hdx: -0.1, mouth: 'smile' },
  sitCold: { ...SIT, la: [-0.9, -0.35], ra: [-0.9, -0.35], le: -1.9, re: -1.9, sp: 0.25, hdx: 0.1, mouth: 'frown' },
  sitWarm: { ...SIT, la: [-1.2, 0.0], ra: [-1.2, 0.0], le: -0.3, re: -0.3, sp: 0.1, hdx: 0.15, mouth: 'smile' },
  fall: { la: [-2.6, 0.6], le: -0.3, ra: [-2.6, 0.6], re: -0.3, mouth: 'o', ll: -0.6, lk: 0.8, rl: 0.3, rk: 0.6 },
  kneelBlow: { ...KN, la: [-0.9, 0.05], ra: [-0.9, 0.05], le: -0.5, re: -0.5, sp: 0.45, hdx: 0.35, mouth: 'o' },
  kneelHappy: { ...KN, la: [-0.4, 0.3], le: -1.6, ra: [-0.4, 0.3], re: -1.6, hdx: -0.1, mouth: 'smile' },
  shrugF: { la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'frown' },
  lookUp: { la: [-0.2, 0.08], ra: [-0.2, 0.08], le: -0.2, re: -0.2, hdx: -0.35, mouth: 'flat' },
  carry: { la: [-1.3, 0.1], ra: [-1.3, 0.1], le: -0.9, re: -0.9, sp: 0.1, hdx: 0.2, mouth: 'flat' },
  place: { la: [-1.1, 0.0], le: -0.5, ra: [-1.1, 0.0], re: -0.5, sp: 0.35, hdx: 0.35 },
  happy: { la: [-0.4, 0.3], le: -1.6, ra: [-0.4, 0.3], re: -1.6, hdx: -0.1, mouth: 'smile' },
});

// ---------- animals ----------
const eyeM = new THREE.MeshBasicMaterial({ color: 0xfff27a, transparent: true });
function quad(col, dark, o = {}) {
  const D = new THREE.Group(); scene.add(D); const fur = mat(col), dk = mat(dark);
  const body = mesh(new THREE.IcosahedronGeometry(1, 1), fur); body.scale.set(0.5, 0.2, 0.18); body.rotation.z = o.slope || 0; add(D, body, 0, 0.55, 0);
  const hd = mesh(new THREE.IcosahedronGeometry(0.15, 1), fur); hd.scale.set(1.2, 0.95, 1); const HX = 0.58, HY = 0.62 + (o.slope || 0) * 0.6; add(D, hd, HX, HY, 0);
  const sn = mesh(new THREE.BoxGeometry(0.14, 0.09, 0.11), dk); add(D, sn, HX + 0.16, HY - 0.04, 0);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.045, 0.1, 5), fur); add(D, e, HX - 0.05, HY + 0.15, s * 0.08);
    const ey = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeM); add(D, ey, HX + 0.13, HY + 0.04, s * 0.06); }
  const legs = [];
  for (const [x, z] of [[-0.3, 0.1], [-0.3, -0.1], [0.32, 0.1], [0.32, -0.1]]) {
    const l = new THREE.Group(); add(D, l, x, 0.5, z); const m = mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.5, 5), fur); m.position.y = -0.25; l.add(m); legs.push(l);
    if (x > 0 && o.slope) l.scale.y = 1.15;
  }
  const tl = mesh(new THREE.CylinderGeometry(0.02, 0.03, o.tail || 0.4, 5), fur); tl.rotation.z = 1.0; add(D, tl, -0.62, 0.55, 0);
  if (o.spots) { const sm = mat(0x3a2a14); const r = rng(5); for (let i = 0; i < 16; i++) { const s = mesh(new THREE.SphereGeometry(0.03, 5, 4), sm, false, false); const a = r() * 6.28; add(D, s, (r() - 0.5) * 0.8, 0.55 + Math.sin(a) * 0.16, Math.cos(a) * 0.16 * (r() < 0.5 ? 1 : -1)); } }
  D.userData.legs = legs; return D;
}
function walk(D, t, sp = 7) { D.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(t * sp + i * 1.6) * 0.35); }
const leopard = quad(0xd9a441, 0xa07020, { spots: true, tail: 0.6 });
const hyena = quad(0x9a8a62, 0x4a3e2a, { slope: 0.18, tail: 0.25, spots: true });
hyena.scale.setScalar(0.9);
// floating eye pairs in the dark
const eyePairs = Array.from({ length: 4 }, () => { const g = new THREE.Group(); for (const s of [-1, 1]) add(g, new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM), s * 0.07, 0, 0); scene.add(g); return g; });

// ---------- nest trees ----------
function nestTree(x, z, seed) {
  const g = new THREE.Group(); const r = rng(seed); const bark = mat(0x5e4027);
  add(g, mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.5, 7), bark), 0, 1.25, 0);
  for (const s of [-1, 1]) { const b = mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.3, 6), bark); b.rotation.z = s * 0.7; add(g, b, s * 0.4, 2.85, -0.1); }
  const greens = [0x3f8f35, 0x4c9e3a, 0x37802f];
  for (let i = 0; i < 6; i++) { const f = mesh(new THREE.IcosahedronGeometry(0.7 + r() * 0.3, 0), mat(greens[i % 3])); f.position.set((i % 3 - 1) * 0.8 + (r() - 0.5) * 0.3, 3.6 + Math.floor(i / 3) * 0.5, -0.4 - r() * 0.4); f.rotation.set(r() * 3, r() * 3, 0); g.add(f); }
  const nest = new THREE.Group(); add(g, nest, 0, 2.45, 0.05);
  const n1 = mesh(new THREE.TorusGeometry(0.42, 0.13, 6, 12), mat(0x5a6a2a)); n1.rotation.x = Math.PI / 2; nest.add(n1);
  const n2 = mesh(new THREE.CylinderGeometry(0.47, 0.22, 0.5, 10), mat(0x6a5a2a)); n2.position.y = -0.25; nest.add(n2);
  for (let i = 0; i < 10; i++) { const tw = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), mat(0x7a6a34)); const a = i / 10 * 6.28; tw.position.set(Math.cos(a) * 0.45, 0.04, Math.sin(a) * 0.45); tw.rotation.set(0.3, -a, 1.4); nest.add(tw); }
  g.position.set(x, 0, z); scene.add(g); g.userData.nest = nest; return g;
}
const NT = V(-3.0, 0, -0.4), NT2 = V(-7.0, 0, -0.4);
const nt1 = nestTree(NT.x, NT.z, 11), nt2 = nestTree(NT2.x, NT2.z, 12);
const NESTY = 2.45;

// ---------- camp ----------
const C = V(0.6, 0, 0.1);
const FIRE = C.clone();
for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; rock(FIRE.x + Math.cos(a) * 0.3, 0.05, FIRE.z + Math.sin(a) * 0.3, 0.07, 0x6f6a62, i + 500); }
const logs = []; for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const l = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.4, 6), mat(0x5a3a1e)); l.position.set(FIRE.x + Math.cos(a) * 0.08, 0.13, FIRE.z + Math.sin(a) * 0.08); l.lookAt(FIRE.x, 0.4, FIRE.z); l.rotateX(Math.PI / 2); scene.add(l); logs.push(l); }
const flames = []; { const cols = [0xff6a1a, 0xff9a2a, 0xffd25a]; for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1 - i * 0.012, 0.38 - i * 0.05, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.92 })); f.userData.ph = i * 1.3; f.userData.off = V((i % 3 - 1) * 0.05, 0, ((i * 7) % 3 - 1) * 0.04); scene.add(f); flames.push(f); } }
const embers = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 8), new THREE.MeshBasicMaterial({ color: 0xff4a10 }), false, false); add(scene, embers, FIRE.x, 0.04, FIRE.z);
const fireLight = new THREE.PointLight(0xff8a3a, 0, 7, 1.4); fireLight.position.set(FIRE.x, 0.5, FIRE.z + 0.3); scene.add(fireLight);
function updFire(t, on, emb = 0) { flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 11 + f.userData.ph) + 0.12 * Math.sin(t * 23 + i); f.visible = on > 0.01; f.scale.set(on, k * on, on); f.position.set(FIRE.x + f.userData.off.x, 0.12 + (0.19 - i * 0.025) * k * on, FIRE.z + f.userData.off.z); f.rotation.y = t * 2 + i; }); fireLight.intensity = on * (4.5 + 0.8 * Math.sin(t * 13)) + emb * 1.2; logs.forEach(l => l.visible = on > 0.01 || emb > 0.01); embers.visible = emb > 0.01 || on > 0.01; }
const smoke = puffs(12, 0x9a9a9a);
const breath = puffs(6, 0xdfe8ff);
// wood pile
const woodPile = new THREE.Group(); for (let i = 0; i < 6; i++) { const l = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.6, 6), mat(0x6b4a2b)); l.rotation.z = Math.PI / 2; l.position.set(0, 0.05 + Math.floor(i / 3) * 0.09, (i % 3 - 1) * 0.1 + (i >= 3 ? 0.05 : 0)); woodPile.add(l); } woodPile.position.set(C.x + 0.85, 0, C.z - 0.5); scene.add(woodPile);
// thorn bushes
function thornBush(seed) {
  const g = new THREE.Group(); const r = rng(seed); const bm = mat(0x6e5a3a), tm = mat(0xd8cfb0), lm = mat(0x6f8a3a);
  for (let i = 0; i < 7; i++) { const b = mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.75, 4), bm); const a = r() * 6.28; b.position.set(Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12); b.rotation.set((r() - 0.5) * 1.6, r() * 3, (r() - 0.5) * 1.6); g.add(b);
    for (let j = 0; j < 4; j++) { const th = mesh(new THREE.ConeGeometry(0.012, 0.09, 4), tm, false, false); th.position.set(0, -0.3 + j * 0.18, 0); th.rotation.z = (j % 2 ? 1 : -1) * 1.2; b.add(th); } }
  for (let i = 0; i < 5; i++) { const l = mesh(new THREE.IcosahedronGeometry(0.1, 0), lm); l.position.set((r() - 0.5) * 0.4, 0.35 + r() * 0.3, (r() - 0.5) * 0.4); g.add(l); }
  scene.add(g); return g;
}
const RN = 16, RR = 1.55, GAP = RN - 1;
function ringPos(c, i, n = RN, rr = RR) { const a = i / n * Math.PI * 2 + 0.2; return V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.85); }
const ring = Array.from({ length: RN }, (_, i) => thornBush(i * 7 + 3));
// boma (pastoral) far away
const PX = 14; const PC = V(PX, 0, 0);
const plain = mesh(new THREE.BoxGeometry(8, 0.02, 3.6), mat(0xb9a066), false, true); add(scene, plain, PX, 0.012, 0.1);
const ring2 = Array.from({ length: 18 }, (_, i) => { const b = thornBush(i * 5 + 101); b.position.copy(ringPos(PC, i, 18, 1.8)); b.scale.setScalar(1.15); return b; });
function cow(x, z, ry, col) { const g = new THREE.Group(); const m = mat(col), dk = mat(0x2a2018), hm = mat(0xe8dcc4);
  const b = mesh(new THREE.BoxGeometry(0.75, 0.38, 0.32), m); add(g, b, 0, 0.62, 0);
  const h = mesh(new THREE.BoxGeometry(0.22, 0.2, 0.18), m); add(g, h, 0.47, 0.72, 0); add(g, mesh(new THREE.BoxGeometry(0.08, 0.12, 0.15), dk), 0.6, 0.66, 0);
  const hump = mesh(new THREE.IcosahedronGeometry(0.11, 0), m); add(g, hump, 0.25, 0.85, 0);
  for (const s of [-1, 1]) { const hn = mesh(new THREE.ConeGeometry(0.025, 0.2, 5), hm); hn.rotation.x = s * 0.6; add(g, hn, 0.45, 0.88, s * 0.1); }
  for (const [lx, lz] of [[-0.28, 0.11], [-0.28, -0.11], [0.28, 0.11], [0.28, -0.11]]) add(g, mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.45, 5), m), lx, 0.22, lz);
  g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; }
const cows = [cow(PX - 0.6, -0.3, 0.3, 0x8a5a3a), cow(PX + 0.5, 0.2, 2.6, 0xe0d6c4), cow(PX + 0.1, -0.9, 1.2, 0x3a2a20)];

// ---------- zoom: skull ----------
const ZX = 25, ZY = 20;
const skull = new THREE.Group(); skull.position.set(ZX, ZY, 0); scene.add(skull);
{ const bone = new THREE.MeshStandardMaterial({ color: 0xe6d6b0, roughness: 0.8, flatShading: true });
  const cr = mesh(new THREE.IcosahedronGeometry(0.8, 2), bone); cr.scale.set(1.15, 0.85, 0.9); skull.add(cr);
  const brow = mesh(new THREE.BoxGeometry(1.1, 0.14, 0.3), bone); add(skull, brow, 0.55, -0.05, 0).rotation.z = -0.1;
  for (const s of [-1, 1]) { const o = mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(0x2a1e16), false, false); add(skull, o, 0.78, -0.25, s * 0.25); }
  const face = mesh(new THREE.BoxGeometry(0.5, 0.45, 0.6), bone); add(skull, face, 0.75, -0.45, 0); }
const holes = [V(-0.3, 0.66, 0.2), V(-0.3, 0.66, -0.2)].map(p => { const h = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), mat(0x140c08), false, false); h.position.copy(p); h.rotation.z = 0.25; skull.add(h); return h; });
const fangs = new THREE.Group(); scene.add(fangs);
{ const jaw = mesh(new THREE.BoxGeometry(0.5, 0.18, 0.75), mat(0xd9a441)); jaw.position.y = 0.55; fangs.add(jaw);
  for (const z of [0.2, -0.2]) { const f = mesh(new THREE.ConeGeometry(0.065, 0.45, 8), mat(0xfaf6ea)); f.rotation.x = Math.PI; f.position.set(0, 0.25, z); fangs.add(f); } }
// ash layer on slab face
const ash = mesh(new THREE.BoxGeometry(1.4, 0.16, 0.02), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 1 }), false, false); add(scene, ash, 0.5, -1.25, ZF + 0.01);
const ashBits = Array.from({ length: 10 }, (_, i) => { const r = rng(i * 13 + 2); const m = mesh(new THREE.BoxGeometry(0.06 + r() * 0.06, 0.02, 0.02), mat(i % 2 ? 0x1a1a1a : 0xcfc6b0), false, false); m.rotation.z = r() * 3; add(scene, m, -0.1 + r() * 1.2, -1.25 + (r() - 0.5) * 0.1, ZF + 0.03); return m; });

// guides
const yArrows = arrows(4, 0xffd23c, 0.3);
const rArrows = arrows(3, 0xff5a3c, 0.3);
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
const check = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, depthTest: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), m); a.position.set(-0.07, -0.03, 0); a.rotation.z = 0.7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.02), m); b.position.set(0.07, 0.05, 0); b.rotation.z = -0.55; a.renderOrder = b.renderOrder = 25; check.add(a, b); scene.add(check); }
function mark(o, p, s, t0, t, camP) { o.visible = t > t0; o.position.copy(p); o.scale.setScalar(s * pop(t, t0)); o.lookAt(camP); }

// ---------- looks ----------
const SKY_ZOOM = gradTex('#141018', '#221a22', '#2a2026');
const SKY_NIGHT = gradTex('#0a1030', '#1b2a58', '#34467a');
const SKY_SET = gradTex('#2c3a7a', '#d0708a', '#ffb070');
function setLook(mode) {
  if (mode === 'dusk') { scene.background = SKY_SET; scene.fog.color.set(0xc88a8a); scene.fog.near = 14; scene.fog.far = 45; hemi.color.set(0xffd8c8); hemi.intensity = 1.0; sun.color.set(0xffb27a); sun.intensity = 1.7; renderer.toneMappingExposure = 1.05; }
  if (mode === 'night') { scene.background = SKY_NIGHT; scene.fog.color.set(0x1b2a58); scene.fog.near = 9; scene.fog.far = 32; hemi.color.set(0x8aa0e0); hemi.intensity = 0.75; sun.color.set(0xa8bcff); sun.intensity = 0.8; renderer.toneMappingExposure = 1.15; }
  if (mode === 'zoom') { scene.background = SKY_ZOOM; scene.fog.color.set(0x221a22); scene.fog.near = 30; scene.fog.far = 80; hemi.color.set(0xe8eeff); hemi.intensity = 1.4; sun.color.set(0xfff4e6); sun.intensity = 2.4; renderer.toneMappingExposure = 1.05; }
  if (mode === 'cut') { scene.background = SKY_ZOOM; scene.fog.color.set(0x221a22); scene.fog.near = 30; scene.fog.far = 80; hemi.color.set(0xe8eeff); hemi.intensity = 1.5; sun.color.set(0xfff4e6); sun.intensity = 2.0; renderer.toneMappingExposure = 1.05; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 68.6;
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    karan: w('karanlıkta'), uyan: w('uyanıyor'), guney: w('güney'), leo: w('leoparın'), dis: w('dişlerine'), iki: w('iki', 9), delik: w('delik'),
    gece: w('gece', 10), kolay: w('kolay'), bir: w('bir', 14), tirman: w('tırmanır'), dal: w('dalları'), yatak: w('yatak'), semp: w('şempanzeler'), akşam: w('akşam'),
    ama: w('ama', 21), donersen: w('dönersen'), duser: w('düşersin'), ustelik: w('üstelik'), isin: w('ısınabilir'), yemek: w('yemek'),
    asagi: w('aşağı'), ates: w('ateş', 28), alev: w('alevin'), urk: w('ürkütür'), guney2: w('güney', 33), mil2: w('milyon', 34), izler: w('izleri'),
    ama3: w('ama', 37), soner: w('söner'), karan2: w('karanlıkta', 39), sirtlan: w('sırtlan'), isigin: w('ışığın'), bekler: w('bekler'),
    dikenli: w('dikenli', 46), halka: w('halka'), girisi: w('girişi'), kapat: w('kapatırsın'), maasai: w('maasai'), korur: w('korur'),
    ates3: w('ateş', 58.5), diken3: w('dikenler'), odun: w('odun'), artik: w('artık', 62), tedirgin: w('tedirgin'), karan3: w('karanlıktakiler'),
  });
  SHOTS = [
    [0, T.guney, V(0.6, 1.5, 4.8), V(0.6, 1.0, 0), V(0.6, 1.45, 4.2), V(0.6, 0.95, 0), 42, 'dusk'],
    [T.guney, T.gece, V(ZX + 0.4, ZY + 2.6, 3.9), V(ZX - 0.1, ZY + 0.4, 0), V(ZX + 0.3, ZY + 2.4, 3.4), V(ZX - 0.1, ZY + 0.4, 0), 42, 'zoom'],
    [T.gece, T.bir, V(-0.7, 1.7, 4.8), V(-0.8, 0.4, 0.2), V(-0.7, 1.55, 4.3), V(-0.8, 0.4, 0.2), 42, 'night'],
    [T.bir, T.semp, V(NT.x + 0.9, 2.4, 3.8), V(NT.x, 2.2, NT.z), V(NT.x + 0.7, 2.45, 3.3), V(NT.x, 2.25, NT.z), 42, 'dusk'],
    [T.semp, T.ama, V(NT2.x + 0.3, 2.9, 3.4), V(NT2.x, 2.45, NT2.z), V(NT2.x + 0.1, 2.8, 2.9), V(NT2.x, 2.45, NT2.z), 42, 'dusk'],
    [T.ama, T.asagi, V(NT.x + 0.7, 3.1, 5.6), V(NT.x + 0.5, 1.5, NT.z), V(NT.x + 0.7, 2.2, 5.2), V(NT.x + 0.5, 1.1, NT.z), 42, 'night'],
    [T.asagi, T.guney2, V(C.x, 1.4, 4.4), V(C.x - 0.1, 0.7, C.z), V(C.x, 1.3, 3.8), V(C.x - 0.1, 0.65, C.z), 42, 'night'],
    [T.guney2, T.ama3, V(0.5, -1.15, 3.6), V(0.5, -1.25, ZF), V(0.5, -1.2, 3.1), V(0.5, -1.25, ZF), 42, 'cut'],
    [T.ama3, T.dikenli, V(C.x, 2.6, 5.4), V(C.x, 0.3, C.z), V(C.x + 0.2, 2.4, 4.8), V(C.x, 0.3, C.z), 42, 'night'],
    [T.dikenli, T.maasai, V(C.x, 3.8, 6.0), V(C.x, 0.2, C.z), V(C.x, 3.5, 5.4), V(C.x, 0.2, C.z), 42, 'night'],
    [T.maasai, T.ates3, V(PX, 2.8, 6.0), V(PX, 0.4, 0), V(PX + 0.3, 2.5, 5.2), V(PX, 0.4, 0), 42, 'dusk'],
    [T.ates3, T.artik, V(C.x, 4.2, 5.4), V(C.x, 0.1, C.z), V(C.x, 4.0, 5.0), V(C.x, 0.1, C.z), 42, 'night'],
    [T.artik, DUR, V(C.x - 0.2, 1.3, 3.6), V(C.x - 0.3, 0.6, C.z), V(C.x, 3.4, 6.6), V(C.x, 0.4, C.z), 42, 'night'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

function hideAll() {
  [leopard, hyena, ...eyePairs, chimp.root, skull, fangs, ash, ...ashBits, ...ring, ...smoke, ...breath, woodPile, ...yArrows, ...rArrows, xMark, check].forEach(o => o.visible = false);
  hero.root.visible = true; hero.root.rotation.set(0, 0, 0); hero.root.scale.setScalar(1);
}
function placeHero(pos, ry, pose, t, rz = 0) { hero.root.position.copy(pos); hero.root.rotation.set(0, ry, rz); hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
function lying(t, pose) { hero.root.position.set(C.x + 1.0, 0.2, C.z + 0.6); hero.root.rotation.set(0, 0, Math.PI / 2); hero.pose(pose, t); }

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();
  const campFire = si >= 6 && si !== 7 && si !== 10;
  const ringOn = si === 9 || si === 11 || si === 12;
  let fon = 0, emb = 0;
  if (si === 6) fon = ss(T.ates - 0.2, T.ates + 0.5, t);
  if (si === 8) { fon = 1 - ss(T.soner - 0.4, T.soner + 0.6, t); emb = 1; }
  if (si === 9) { fon = 0.3 + 0.7 * ss(T.dikenli, T.dikenli + 1, t); emb = 1; }
  if (si >= 11) fon = 1;
  updFire(t, campFire ? fon : 0, campFire ? emb : 0);
  if (campFire && fon > 0.05) smoke.forEach((p, i) => { const u = ((t + i * 0.21) % 2.6) / 2.6; p.visible = true; p.position.set(FIRE.x + Math.sin(u * 5 + i) * 0.15, 0.35 + u * 1.5, FIRE.z); p.scale.setScalar(0.18 + u * 0.3); p.material.opacity = 0.3 * Math.sin(u * Math.PI) * fon; });
  woodPile.visible = si >= 8 && si !== 10;
  ring.forEach((b, i) => { b.visible = ringOn; b.position.copy(ringPos(C, i)); b.scale.setScalar(1); });

  // S0 sunset, eyes appear in forest
  if (si === 0) {
    placeHero(V(C.x, 0, 0.3), 0.15, mixPose(P.stand, P.lookUp, ss(T.karan, T.karan + 0.6, t)), t);
    eyePairs.forEach((e, i) => { const t0 = T.karan + 0.4 + i * 0.35; e.visible = t > t0 && i < 3; e.position.set(-1.8 + i * 1.7, 0.7 + (i % 2) * 0.25, -4.2 - (i % 2)); e.scale.setScalar(1.6 * pop(t, t0)); });
  }
  // S1 skull zoom
  if (si === 1) {
    hero.root.visible = false; skull.visible = true; skull.rotation.y = -0.5;
    skull.updateMatrixWorld(true);
    const hw = holes.map(h => h.getWorldPosition(V(0, 0, 0)));
    const down = ss(T.leo, T.dis + 0.3, t) - ss(T.delik, T.delik + 0.5, t);
    fangs.visible = t > T.leo - 0.3; fangs.rotation.y = skull.rotation.y; fangs.position.copy(hw[0]).lerp(hw[1], 0.5).add(V(0, -0.1 + (1 - down) * 0.9, 0));
    if (t > T.delik - 0.2) rArrows.forEach((a, i) => { if (i > 1) return; const p = hw[i]; arrow3(a, p.clone().add(V(0.55, 0.45, 0.2)), V(-1, -0.8, -0.2), ss(T.delik - 0.2, T.delik + 0.2, t), 1.2); });
  }
  // S2 lying in the open, leopard approaches
  if (si === 2) {
    hero.root.position.set(0.3, 0.2, 0.6); hero.root.rotation.set(0, 0, Math.PI / 2); hero.pose(P.lieSleep, t);
    const u = ss(T.gece, T.kolay + 0.5, t); leopard.visible = true; leopard.position.set(-3.0 + u * 1.5, 0, -0.6); leopard.rotation.y = 0.35; walk(leopard, t * (1 - ss(T.kolay, T.kolay + 0.5, t)));
    if (t > T.kolay + 0.3) mark(xMark, V(-0.5, 1.0, 0.6), 0.55, T.kolay + 0.3, t, camP);
  }
  // S3 climbing / weaving nest
  if (si === 3) {
    const climb = ss(T.bir, T.dal, t); const p = NT.clone().add(V(0.25 * (1 - climb), lerp(0.2, NESTY - 0.1, climb), 0.15 + 0.15 * (1 - climb)));
    let pose = t < T.dal ? mixPose(P.jump, P.sitWeave, climb) : mixPose(P.sitWeave, P.sitWeave2, 0.5 + 0.5 * Math.sin((t - T.dal) * 6));
    if (t > T.yatak + 0.6) pose = P.sitHappy;
    placeHero(p, 0, pose, t); nt1.userData.nest.scale.setScalar(clamp(0.3 + ss(T.dal, T.yatak + 0.4, t) * 0.7));
  } else nt1.userData.nest.scale.setScalar(1);
  // S4 chimp in nest
  if (si === 4) { hero.root.visible = false; chimp.root.visible = true; chimp.root.position.copy(NT2).add(V(0, NESTY - 0.08 + 0.15, 0.15)); chimp.root.rotation.y = 0.2; chimp.pose(mixPose(P.sitWeave, P.sitWeave2, 0.5 + 0.5 * Math.sin(t * 5)), t); }
  // S5 roll and fall, cold, hungry
  if (si === 5) {
    const f = ss(T.duser - 0.2, T.duser + 0.35, t);
    const top = NT.clone().add(V(0, NESTY - 0.1, 0.15)), bot = NT.clone().add(V(0.9, 0, 0.8));
    const p = top.clone().lerp(bot, f); p.y = lerp(top.y, 0, f * f);
    let pose = t < T.duser - 0.2 ? mixPose(P.sitHappy, P.fall, ss(T.donersen, T.duser - 0.2, t)) : t < T.duser + 0.35 ? P.fall : P.sitCold;
    let rz = t < T.duser - 0.2 ? -0.6 * ss(T.donersen, T.duser - 0.2, t) : -0.6 * (1 - f);
    placeHero(p, 0.2, pose, t, t < T.duser + 0.35 ? rz : 0);
    if (t > T.duser + 0.4) mark(xMark, V(NT.x + 1.6, 1.3, 0.8), 0.4, T.duser + 0.4, t, camP);
    if (t > T.isin) breath.forEach((b, i) => { const u = ((t - T.isin + i * 0.35) % 1.8) / 1.8; b.visible = true; b.position.copy(hero.root.position).add(V(0.15 + u * 0.3, 0.95 + u * 0.2, 0.3)); b.scale.setScalar(0.1 + u * 0.15); b.material.opacity = 0.6 * Math.sin(u * Math.PI); });
    if (t > T.isin) hero.root.position.x += Math.sin(t * 40) * 0.008;
  }
  // S6 fire lit, eyes retreat
  if (si === 6) {
    placeHero(C.clone().add(V(-0.6, 0, 0.3)), 0.9, t < T.alev ? P.kneelBlow : P.kneelHappy, t);
    const back = ss(T.urk - 0.3, T.urk + 1.0, t);
    leopard.visible = back < 0.98; leopard.position.set(C.x - 2.2 - back * 2.0, 0, C.z - 1.0 - back * 1.5); leopard.rotation.y = back > 0.05 ? Math.PI + 0.4 : 0.3; walk(leopard, t * back);
    if (t > T.urk - 0.2) yArrows.forEach((a, i) => { if (i > 2) return; const d = V(Math.cos(2.0 + i * 0.6), 0.15, Math.sin(2.0 + i * 0.6) * 0.5); arrow3(a, FIRE.clone().add(V(0, 0.4, 0)).add(d.clone().multiplyScalar(0.45)), d, ss(T.urk - 0.2, T.urk + 0.3, t), 1.0); });
  }
  // S7 ash layer cross-section
  if (si === 7) { hero.root.visible = false; ash.visible = true; ashBits.forEach(b => b.visible = true);
    if (t > T.izler - 0.6) yArrows.forEach((a, i) => { if (i > 0) return; arrow3(a, V(0.5, -0.95, ZF + 0.1), V(0, -1, 0), ss(T.izler - 0.6, T.izler, t), 0.9); }); }
  // S8 sleeping, fire fades, hyena circles
  if (si === 8) {
    lying(t, P.lieSleep);
    hyena.visible = true;
    const stop = T.isigin; const ang = 3.3 + (Math.min(t, stop) - T.karan2) * 0.38; const R = 1.95;
    hyena.position.set(C.x + Math.cos(ang) * R, 0, C.z + Math.sin(ang) * R * 0.75);
    hyena.rotation.y = t < stop ? Math.atan2(-Math.cos(ang) * 0.75, -Math.sin(ang)) : Math.atan2(-(C.z - hyena.position.z), C.x - hyena.position.x);
    hyena.visible = t > T.karan2 - 0.3; walk(hyena, t < stop ? t : 0);
    if (t > T.bekler) mark(xMark, C.clone().add(V(0.0, 1.0, 0.6)), 0.45, T.bekler, t, camP);
  }
  // S9 building the ring
  if (si === 9) {
    const n0 = T.dikenli + 0.4, n1 = T.halka + 0.6;
    ring.forEach((b, i) => { if (i === GAP) return; const t0 = lerp(n0, n1, i / (RN - 2)); b.visible = t > t0; b.scale.setScalar(pop(t, t0)); });
    const g = ring[GAP]; const gp = ringPos(C, GAP); const out = gp.clone().sub(C).multiplyScalar(0.7); const sl = ss(T.kapat - 0.4, T.kapat + 0.3, t);
    g.visible = t > T.girisi - 0.3; g.position.copy(gp).add(out.multiplyScalar(1 - sl));
    const hp = t < T.girisi ? C.clone().add(V(-0.3, 0, 0.6)) : gp.clone().add(gp.clone().sub(C).multiplyScalar(0.5)).add(V(0.1 + (1 - sl) * 0.5, 0, 0));
    placeHero(hp, t < T.girisi ? 0.4 : -1.6, t < T.girisi ? mixPose(P.stand, P.place, 0.5 + 0.5 * Math.sin((t - T.dikenli) * 4)) : P.carry, t);
    if (t > T.kapat + 0.4) mark(check, gp.clone().add(V(0, 1.1, 0)), 0.5, T.kapat + 0.4, t, camP);
  }
  // S10 pastoral boma
  if (si === 10) { hero.root.visible = false; cows.forEach((c, i) => c.rotation.y += 0); eyePairs.forEach((e, i) => { if (i > 1) return; e.visible = t > T.korur - 1.2; e.position.set(PX - 2.8 + i * 5.6, 0.6, -0.8); e.scale.setScalar(1.6); }); }
  // S11 overview with arrows
  if (si === 11) {
    placeHero(C.clone().add(V(-0.55, 0, 0.35)), 0.9, P.sitWarm, t);
    const tg = [[FIRE.clone().add(V(0, 0.75, 0)), T.ates3], [ringPos(C, 4).add(V(0, 1.0, 0)), T.diken3], [woodPile.position.clone().add(V(0, 0.6, 0)), T.odun]];
    tg.forEach(([p, t0], i) => arrow3(yArrows[i], p, V(0, -1, 0), ss(t0 - 0.1, t0 + 0.3, t), 1.2));
  }
  // S12 final
  if (si === 12) {
    placeHero(C.clone().add(V(-0.55, 0, 0.35)), 0.9, mixPose(P.sitWarm, P.sitHappy, ss(T.tedirgin - 0.5, T.tedirgin, t)), t);
    hyena.visible = true; const back = ss(T.karan3 - 0.2, T.karan3 + 1.2, t);
    hyena.position.set(C.x - 2.4 - back * 1.5, 0, C.z - 1.4 - back * 0.8); hyena.rotation.y = back > 0.05 ? Math.PI + 0.5 : -0.5; walk(hyena, t * (back > 0.05 ? 1 : 0));
  }

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
