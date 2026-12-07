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

// ================= EPISODE 009: ilk çömlek =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-16, 30, -2.8, 0, -30, ZF, grassMat);
{
  const r = rng(91);
  for (let i = 0; i < 40; i++) { const x = -14 + r() * 42; const z = -4.5 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 61); }
  for (let i = 0; i < 8; i++) rock(-3 + r() * 2.5, 0.05, -1.4 - r() * 2.2, 0.08 + r() * 0.12, 0x8a857c, i + 430);
}
tree(-1.5, -1.3, 1.25, 7);
// stream along z
const STX = 1.55;
const stream = mesh(new THREE.BoxGeometry(0.9, 0.04, 34), new THREE.MeshStandardMaterial({ color: 0x4a9ad8, roughness: 0.15, metalness: 0.1 }), false, true); stream.position.set(STX, 0.005, -15); scene.add(stream);
const bank = mesh(new THREE.BoxGeometry(1.3, 0.03, 34), mat(0x8a6a4a), false, true); bank.position.set(STX, 0.0, -15); scene.add(bank);
for (let i = 0; i < 8; i++) rock(STX + (i % 2 ? 0.55 : -0.55), 0.04, 1.4 - i * 1.6, 0.07, 0x7a756c, i + 500);

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const KN = { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55 };
Object.assign(P, {
  cupK: { ...KN, la: [-1.0, -0.3], ra: [-1.0, -0.3], le: -1.0, re: -1.0, sp: 0.25, hdx: 0.35, mouth: 'frown' },
  kneelWork: { ...KN, la: [-0.9, -0.1], ra: [-0.9, -0.1], le: -0.7, re: -0.7, sp: 0.45, hdx: 0.4 },
  sprinkle: { ...KN, la: [-0.5, 0.1], le: -0.5, ra: [-1.3, -0.1], re: -0.6, sp: 0.35, hdx: 0.45 },
  drinkK: { ...KN, la: [-1.3, -0.25], ra: [-1.3, -0.25], le: -1.7, re: -1.7, sp: 0.0, hdx: -0.15, mouth: 'smile' },
  shrugF: { la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'frown' },
  happy: { la: [-0.4, 0.3], le: -1.6, ra: [-0.4, 0.3], re: -1.6, hdx: -0.1, mouth: 'smile' },
  show: { la: [-0.2, 0.06], le: -0.2, ra: [-1.3, 0.1], re: -0.9, hdx: 0.15, hdy: -0.3, mouth: 'smile' },
  dig: { la: [-1.2, 0.05], le: -0.5, ra: [-1.2, 0.05], re: -0.5, sp: 0.55, hdx: 0.4, ll: -0.3, lk: 0.4, rl: 0.2, rk: 0.2, hy: -0.06, mouth: 'flat' },
});

// ---------- pot ----------
const CLAY_WET = new THREE.Color(0x8a6a52), CLAY_DRY = new THREE.Color(0xc9a982), CLAY_MUD = new THREE.Color(0x6a5040), CLAY_FIRED = new THREE.Color(0xb8573a), CLAY_HOT = new THREE.Color(0xff7a30);
function potObj() {
  const prof = [[0.001, 0], [0.1, 0], [0.15, 0.05], [0.165, 0.13], [0.14, 0.21], [0.115, 0.255], [0.13, 0.28]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.MeshStandardMaterial({ color: CLAY_WET, roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
  const o = mesh(new THREE.LatheGeometry(prof, 11), m); o.userData.m = m; scene.add(o); return o;
}
const pots = [potObj(), potObj(), potObj()];
const potWater = mesh(new THREE.CircleGeometry(0.115, 12), new THREE.MeshStandardMaterial({ color: 0x4a9ad8, roughness: 0.15 }), false, false); potWater.rotation.x = -Math.PI / 2; scene.add(potWater);
function setPot(o, pos, col, s = 1) { o.visible = true; o.position.copy(pos); o.userData.m.color.copy(col); o.scale.setScalar(s); o.rotation.set(0, 0, 0); }
const lump = mesh(new THREE.DodecahedronGeometry(0.16, 0), mat(0x8a6a52)); lump.scale.y = 0.6; scene.add(lump);
const flatStone = mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.06, 7), mat(0x8a857c)); scene.add(flatStone);
const shards = Array.from({ length: 10 }, (_, i) => { const s = mesh(new THREE.TetrahedronGeometry(0.06 + (i % 3) * 0.02, 0), mat(0xc9a982), false, false); scene.add(s); return s; });
const grains = Array.from({ length: 16 }, (_, i) => { const s = mesh(new THREE.DodecahedronGeometry(0.018, 0), mat(i % 2 ? 0xd8c690 : 0x9a9690), false, false); scene.add(s); return s; });
const drops = Array.from({ length: 10 }, () => { const d = mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5aa8ff, roughness: 0.2 }), false, false); scene.add(d); return d; });
const sunBall = mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: 0xffd25a }), false, false); scene.add(sunBall);
const steam = puffs(14, 0xffffff), smoke = puffs(14, 0xb8b0a8), moist = puffs(12, 0xcfe6ff), dust = puffs(10, 0xc9a982);

// fire / pit
let FIRE = V(0.7, 0, -0.2);
const fireLight = new THREE.PointLight(0xff8a3a, 0, 6); scene.add(fireLight);
const flames = []; { const cols = [0xff6a1a, 0xff9a2a, 0xffd25a]; for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.11 - (i % 5) * 0.012, 0.42 - (i % 5) * 0.04, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.92 })); f.userData.ph = i * 1.3; f.userData.off = V(((i % 3) - 1) * 0.09, 0, (((i * 7) % 3) - 1) * 0.08); scene.add(f); flames.push(f); } }
function updFire(t, on = 1, y0 = 0.1) {
  flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 11 + f.userData.ph) + 0.12 * Math.sin(t * 23 + i); f.visible = on > 0.01; f.scale.set(on, k * on, on); f.position.set(FIRE.x + f.userData.off.x, y0 + (0.2 - i * 0.02) * k * on, FIRE.z + f.userData.off.z); f.rotation.y = t * 2 + i; });
  fireLight.position.set(FIRE.x, 0.6, FIRE.z + 0.4); fireLight.intensity = on * (2.2 + 0.5 * Math.sin(t * 13));
}
const firewood = Array.from({ length: 6 }, (_, i) => { const b = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 5), mat(0x5a3a20)); scene.add(b); return b; });
const pit = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 12), mat(0x2e1d10), false, true); scene.add(pit);
const pitRim = mesh(new THREE.TorusGeometry(0.45, 0.07, 5, 12), mat(0x6e4826)); pitRim.rotation.x = Math.PI / 2; scene.add(pitRim);

// ---------- zoom: clay wall ----------
const ZX = 40, ZY = 20;
const clayM = new THREE.MeshStandardMaterial({ color: 0x9a6a48, roughness: 0.95, flatShading: true });
const wallL = mesh(new THREE.BoxGeometry(1.4, 2.6, 0.6), clayM, false, false); scene.add(wallL);
const wallR = mesh(new THREE.BoxGeometry(1.4, 2.6, 0.6), clayM, false, false); scene.add(wallR);
const wDrops = Array.from({ length: 9 }, () => { const d = mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5aa8ff, roughness: 0.2 }), false, false); scene.add(d); return d; });
const zGrains = Array.from({ length: 9 }, (_, i) => { const d = mesh(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.04, 0), mat(0x9a9690), false, false); scene.add(d); return d; });
const crack = mesh(new THREE.BoxGeometry(1, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x1a0e08 }), false, false); scene.add(crack);

// ---------- cross-section finds ----------
const finds = new THREE.Group(); scene.add(finds);
{ const r = rng(9); const sm = mat(0xa0583a);
  for (let i = 0; i < 6; i++) { const b = mesh(new THREE.BoxGeometry(0.22 + r() * 0.12, 0.16 + r() * 0.08, 0.04), sm, false, false); b.rotation.z = (r() - 0.5) * 1.2; add(finds, b, -0.9 + i * 0.36 + r() * 0.1, -1.3 - r() * 0.5, ZF + 0.03); }
  for (let i = 0; i < 8; i++) { const s = mesh(new THREE.TetrahedronGeometry(0.05 + r() * 0.04, 0), mat(0x8a857c), false, false); add(finds, s, -1.2 + r() * 2.4, -0.6 - r() * 1.6, ZF + 0.03); } }
const figur = new THREE.Group(); scene.add(figur);
{ const fm = mat(0x7a5238); const body = mesh(new THREE.SphereGeometry(0.18, 8, 6), fm, false, false); body.scale.set(1, 1.5, 0.6); add(figur, body, 0, 0, 0);
  add(figur, mesh(new THREE.SphereGeometry(0.1, 8, 6), fm, false, false), 0, 0.33, 0);
  const legs = mesh(new THREE.ConeGeometry(0.12, 0.3, 6), fm, false, false); legs.rotation.z = Math.PI; add(figur, legs, 0, -0.33, 0);
  figur.position.set(0, -1.55, ZF + 0.05); figur.scale.setScalar(0.75); }

// ---------- labels & marks ----------
function label(text, col = '#ffffff', bg = 'rgba(20,14,10,0.75)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 20, 496, 120, 40); g.fill();
  g.fillStyle = col; g.font = 'bold 72px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 82);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.renderOrder = 30; s.scale.set(1.2, 0.375, 1); scene.add(s); return s;
}
const lbl600 = label('~600 °C', '#ffb03c'), lbl20 = label('~20.000 yıl', '#ffd23c'), lbl26 = label('~26.000 yıl', '#ffd23c');
function showLbl(l, p, w, t0, t) { l.visible = t > t0; const k = pop(t, t0); l.position.copy(p); l.scale.set(w * k, w * 0.3125 * k, 1); }
const yArrows = arrows(6, 0xffd23c, 0.3);
const rArrows = arrows(6, 0xff5a3c, 0.3);
const wArrows = arrows(6, 0xffffff, 0.3);
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
const check = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, depthTest: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), m); a.position.set(-0.07, -0.03, 0); a.rotation.z = 0.7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.02), m); b.position.set(0.07, 0.05, 0); b.rotation.z = -0.55; a.renderOrder = b.renderOrder = 25; check.add(a, b); scene.add(check); }
function mark(o, p, s, t0, t, camP) { o.visible = t > t0; o.position.copy(p); o.scale.setScalar(s * pop(t, t0)); o.lookAt(camP); }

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
const HS = V(0.75, 0, 0.5); // hero kneeling by stream
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    yok: w('yok'), avuc: w('avucuna'), akip: w('akıp'), dere: w('dere'), kilden: w('kilden'), kap: w('kap', 7), yogur: w('yoğurursun'),
    gunes: w('güneşte'), kurur: w('kurur'), icine: w('içine', 10), camur: w('çamura'), doner: w('döner', 12),
    kabi: w('kabı', 13), ates: w('ateşe'), cat: w('çatırtı'), patlar: w('patlar'),
    kilin: w('kilin'), buhar: w('buhara'), cikacak: w('çıkacak'), duvar: w('duvarı'), parca: w('parçaladı'),
    bukez: w('bu', 23), kum: w('kum'), tas: w('taş', 25), bu2: w('bu', 26.3), buzul: w('büzülmeyi'), catlak: w('çatlakların'), durdur: w('durdurur'),
    yeni: w('yeni', 31), gunler: w('günlerce'), kurut: w('kurutursun'), nem: w('nem'), cikar: w('çıkar', 37.6),
    sonra: w('sonra', 38), cukur: w('çukur'), kabi2: w('kabı', 40), kenar: w('kenarında', 41), ardindan: w('ardından'), odun: w('odunlarla'), ort: w('örtersin'),
    yaklas: w('yaklaşık', 45), alti: w('altı', 46), deger: w('değişir'), artik: w('artık', 49.5), erimeyen: w('erimeyen'), seramik: w('seramiktir'),
    cin: w('çin'), yirmi: w('yirmi', 55.5), cekya: w('çekya'), yirmi2: w('yirmi', 58.5), heykel: w('heykelcikler'),
    su2: w('su', 62), akmiyor: w('akmıyor'), kendi: w('kendi', 65), duruyor: w('duruyor'),
  });
  SHOTS = [
    [0, T.dere, V(0.2, 1.4, 4.3), V(0.9, 0.6, 0), V(0.4, 1.25, 3.6), V(0.95, 0.55, 0), 44, 'day'],
    [T.dere, T.gunes, V(-0.2, 1.4, 4.3), V(0.5, 0.55, 0.2), V(0.0, 1.3, 3.8), V(0.5, 0.5, 0.2), 44, 'day'],
    [T.gunes, T.kabi, V(0.1, 1.7, 4.6), V(0.3, 0.9, 0), V(0.2, 1.6, 4.2), V(0.3, 0.85, 0), 44, 'day'],
    [T.kabi, T.kilin, V(-0.3, 1.5, 4.4), V(0.3, 0.75, 0), V(-0.1, 1.4, 4.0), V(0.3, 0.7, 0), 44, 'eve'],
    [T.kilin, T.bukez, V(ZX, ZY + 0.2, 5.6), V(ZX, ZY, 0), V(ZX, ZY + 0.1, 4.9), V(ZX, ZY, 0), 42, 'zoom'],
    [T.bukez, T.bu2, V(-0.2, 1.4, 4.3), V(0.5, 0.55, 0.2), V(0.0, 1.3, 3.8), V(0.5, 0.5, 0.2), 44, 'day'],
    [T.bu2, T.yeni, V(ZX, ZY + 0.2, 7.0), V(ZX, ZY, 0), V(ZX + 0.1, ZY + 0.1, 6.4), V(ZX, ZY, 0), 42, 'zoom'],
    [T.yeni, T.sonra, V(-0.1, 1.9, 5.2), V(-0.1, 0.9, -0.3), V(0.1, 1.7, 4.6), V(-0.1, 0.85, -0.3), 46, 'day'],
    [T.sonra, T.yaklas, V(0.0, 1.8, 4.6), V(0.4, 0.6, -0.1), V(0.2, 1.6, 4.1), V(0.5, 0.55, -0.1), 44, 'eve'],
    [T.yaklas, T.artik, V(0.6, 1.4, 3.4), V(0.7, 0.5, -0.2), V(0.7, 1.25, 2.9), V(0.7, 0.45, -0.2), 42, 'eve'],
    [T.artik, T.cin, V(0.9, 1.0, 3.0), V(1.4, 0.35, 0.2), V(1.0, 0.9, 2.6), V(1.45, 0.3, 0.2), 40, 'day'],
    [T.cin, T.cekya, V(0.0, -1.2, 4.7), V(0.0, -1.3, ZF), V(0.0, -1.25, 4.2), V(0.0, -1.35, ZF), 42, 'cut'],
    [T.cekya, T.su2, V(0.0, -1.2, 4.6), V(0.0, -1.3, ZF), V(0.0, -1.25, 4.1), V(0.0, -1.35, ZF), 42, 'cut'],
    [T.su2, DUR, V(0.3, 1.3, 3.9), V(0.9, 0.75, 0.2), V(-0.2, 1.8, 5.4), V(0.8, 0.8, 0.1), 46, 'eve'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

const ALL = () => [...pots, potWater, lump, flatStone, ...shards, ...grains, ...drops, sunBall, ...steam, ...smoke, ...moist, ...dust, ...flames, ...firewood, pit, pitRim, wallL, wallR, ...wDrops, ...zGrains, crack, finds, figur, lbl600, lbl20, lbl26, ...yArrows, ...rArrows, ...wArrows, xMark, check];
function hideAll() { ALL().forEach(o => o.visible = false); fireLight.intensity = 0; hero.root.visible = true; }
function placeHero(pos, ry, pose, t) { hero.root.position.copy(pos); hero.root.rotation.set(0, ry, 0); hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
function rise(list, t, base, n, spd, spread, size, op, h = 1.4) { list.forEach((s, i) => { if (i >= n) return; const u = ((t * spd + i / n) % 1); s.visible = true; s.position.set(base.x + Math.sin(i * 2.3 + t) * spread * u, base.y + u * h, base.z + Math.cos(i * 1.7) * spread * 0.5 * u); s.scale.setScalar(size * (0.5 + u)); s.material.opacity = op * Math.sin(u * Math.PI); }); }
function handsMid() { return hero.handWorld(0).lerp(hero.handWorld(1), 0.5); }
function dripFrom(p, t, n = 8, speed = 1.4) { drops.forEach((d, i) => { if (i >= n) return; const u = ((t * speed + i / n) % 1); d.visible = true; d.position.set(p.x + Math.sin(i * 2.1) * 0.05, p.y - u * (p.y - 0.02), p.z + Math.cos(i * 1.3) * 0.05); }); }
function wallZoom(t, gap, rot) {
  wallL.visible = wallR.visible = true; clayM.color.set(0x9a6a48);
  wallL.position.set(ZX - 0.7 - gap, ZY, 0); wallR.position.set(ZX + 0.7 + gap, ZY, 0);
  wallL.rotation.set(0, 0, rot); wallR.rotation.set(0, 0, -rot);
}
const DP = [[-0.8, 0.7], [0.3, 0.9], [0.9, 0.2], [-0.3, 0.1], [0.6, -0.6], [-0.9, -0.5], [0.0, -0.9], [-0.5, 0.95], [0.95, -1.0]];

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();
  FIRE = V(0.7, 0, -0.2);

  // S0: no container; water slips through fingers
  if (si === 0) {
    placeHero(HS, 1.1, t < T.avuc ? { ...P.cupK, la: [-0.5, -0.1], ra: [-0.5, -0.1], le: -0.5, re: -0.5, mouth: 'flat' } : P.cupK, t);
    if (t > T.avuc) dripFrom(handsMid(), t, 10, 1.6);
    if (t > T.akip) arrow3(rArrows[0], handsMid().add(V(0.0, -0.05, 0.25)), V(0, -1, 0), ss(T.akip, T.akip + 0.3, t), 0.9);
    if (t > T.akip + 0.3) mark(xMark, handsMid().add(V(0.0, 0.55, 0.2)), 0.45, T.akip + 0.3, t, camP);
  }
  // S1: knead clay into a pot by the stream
  if (si === 1) {
    const sw = Math.sin(t * 6);
    placeHero(V(0.2, 0, 0.75), 0.6, { ...P.kneelWork, ra: [-0.9 + sw * 0.15, -0.1], la: [-0.9 - sw * 0.15, -0.1] }, t);
    flatStone.visible = true; flatStone.position.set(0.55, 0.03, 1.05);
    const g = ss(T.kap, T.yogur + 0.8, t);
    if (g < 0.5) { lump.visible = true; lump.position.set(0.55, 0.12, 1.05); lump.scale.set(1, 0.6 + sw * 0.05, 1); }
    if (g > 0.2) setPot(pots[0], V(0.55, 0.06, 1.05), CLAY_WET, clamp(g * 1.4) * 0.95);
    if (t > T.kilden) arrow3(yArrows[0], V(STX - 0.2, 0.35, 0.9), V(-1, -0.25, 0), ss(T.kilden, T.kilden + 0.3, t) * (1 - ss(T.kap, T.kap + 0.3, t)), 0.9);
  }
  // S2: dries in sun, water turns it to mud
  if (si === 2) {
    sunBall.visible = true; sunBall.position.set(1.6, 3.4, -2.2);
    const dry = ss(T.gunes, T.kurur + 0.6, t), mud = ss(T.camur - 0.4, T.doner + 0.2, t);
    const pp = V(0.55, 0.0, 0.5);
    setPot(pots[0], pp, CLAY_WET.clone().lerp(CLAY_DRY, dry).lerp(CLAY_MUD, mud));
    pots[0].scale.set(1 + mud * 0.35, 1 - mud * 0.6, 1 + mud * 0.35);
    [0, 1].forEach(i => { if (t < T.icine) arrow3(yArrows[i], V(1.25 - i * 0.4, 2.5, -1.0), V(-0.35, -1, 0.4), ss(T.gunes, T.gunes + 0.4, t), 1.0); });
    placeHero(V(-0.15, 0, 0.55), 0.55, t > T.icine ? (t > T.camur ? P.shrugF : { ...P.kneelWork, hy: 0, ll: 0, lk: 0, rl: 0, rk: 0, sp: 0.35, ra: [-1.3, 0.1], re: -0.4, mouth: 'flat' }) : P.stand, t);
    if (t > T.icine && t < T.camur + 0.3) dripFrom(V(0.55, 0.55, 0.5), t, 8, 2.0);
    if (t > T.doner) mark(xMark, V(0.55, 0.85, 0.5), 0.45, T.doner, t, camP);
  }
  // S3: into the fire -> crack -> explodes
  if (si === 3) {
    updFire(t, 0.8); firewood.forEach((b, i) => { if (i > 3) return; b.visible = true; b.position.set(FIRE.x, 0.04, FIRE.z); b.rotation.set(Math.PI / 2, i * 0.8, 0.25); });
    const pp = V(FIRE.x, 0.08, FIRE.z + 0.02);
    const ex = t > T.patlar ? clamp((t - T.patlar) / 1.0) : 0;
    if (t < T.patlar) { const sh = t > T.cat ? Math.sin(t * 60) * 0.015 : 0; setPot(pots[0], pp.clone().add(V(sh, 0, 0)), CLAY_DRY); }
    else shards.forEach((s, i) => { s.visible = true; const a = i / 10 * 6.28; const v = V(Math.cos(a) * 1.4, 2.2 + (i % 3) * 0.5, Math.sin(a) * 0.8 + 0.4); s.position.set(pp.x + v.x * ex, Math.max(0.03, pp.y + 0.15 + v.y * ex - 4.0 * ex * ex), pp.z + v.z * ex); s.rotation.set(t * 5 + i, t * 3, 0); });
    if (t > T.patlar) rise(dust, t, V(FIRE.x, 0.3, FIRE.z), 10, 0.6, 0.6, 0.45, 0.8 * (1 - ex * 0.5), 0.9);
    placeHero(V(-0.25, 0, 0.5), 0.6, t > T.patlar ? P.jump : P.stand, t);
    if (t > T.cat && t < T.patlar) mark(xMark, V(FIRE.x, 0.75, FIRE.z + 0.2), 0.35, T.cat, t, camP);
  }
  // S4: zoom — trapped water becomes steam, wall breaks
  if (si === 4) {
    hero.root.visible = false;
    const st = ss(T.buhar, T.buhar + 0.8, t);
    const br = ss(T.duvar, T.duvar + 0.4, t);
    wallZoom(t, br * 0.35, br * 0.25);
    DP.forEach(([x, y], i) => { const d = wDrops[i]; d.visible = st < 0.98; d.position.set(ZX + x * 0.9, ZY + y, 0.34); d.scale.setScalar(1 - st); });
    if (st > 0.02) steam.forEach((s, i) => { if (i >= 9) return; const [x, y] = DP[i]; s.visible = true; const sh = Math.sin(t * 9 + i) * 0.04; s.position.set(ZX + x * 0.9 + sh, ZY + y, 0.4); s.scale.setScalar(0.25 + st * 0.35 + ss(T.cikacak, T.duvar, t) * 0.2); s.material.opacity = 0.9 * st * (1 - br * 0.6); });
    if (t > T.cikacak) DP.slice(0, 6).forEach(([x, y], i) => arrow3(wArrows[i], V(ZX + x * 0.9, ZY + y, 0.6), V(x, y, 0), ss(T.cikacak, T.cikacak + 0.3, t), 1.0));
    if (t > T.parca) mark(xMark, V(ZX + 1.2, ZY + 1.6, 0.6), 0.8, T.parca, t, camP);
  }
  // S5: add sand and crushed stone
  if (si === 5) {
    const sw = Math.sin(t * 6);
    flatStone.visible = true; flatStone.position.set(0.55, 0.03, 1.05);
    lump.visible = true; lump.position.set(0.55, 0.12, 1.05); lump.scale.set(1.2, 0.6, 1.2);
    const pour = t > T.kum - 0.2 && t < T.bu2;
    placeHero(V(0.2, 0, 0.75), 0.6, pour ? P.sprinkle : { ...P.kneelWork, ra: [-0.9 + sw * 0.15, -0.1], la: [-0.9 - sw * 0.15, -0.1] }, t);
    if (pour) { const h = hero.handWorld(1); grains.forEach((g, i) => { const u = ((t * 1.5 + i / 16) % 1); g.visible = true; g.material.color.set(t > T.tas - 0.2 ? 0x9a9690 : 0xd8c690); g.position.set(lerp(h.x, 0.55, u) + Math.sin(i) * 0.04, lerp(h.y - 0.05, 0.2, u), lerp(h.z, 1.05, u) + Math.cos(i) * 0.04); g.scale.setScalar(t > T.tas - 0.2 ? 1.6 : 1); }); }
    if (t > T.kum) arrow3(yArrows[0], V(0.55, 0.75, 1.05), V(0, -1, 0), ss(T.kum, T.kum + 0.3, t), 0.8);
  }
  // S6: zoom — grains reduce shrinkage, stop crack
  if (si === 6) {
    hero.root.visible = false; wallZoom(t, -0.0, 0);
    DP.forEach(([x, y], i) => { const g = zGrains[i]; g.visible = true; g.position.set(ZX + x * 0.85, ZY + y * 0.95, 0.32); g.rotation.set(i, i * 2, 0); g.scale.setScalar(pop(t, T.bu2 + i * 0.08)); });
    const sk = ss(T.buzul, T.buzul + 0.4, t) * (1 - ss(T.catlak - 0.3, T.catlak, t));
    [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([x, y], i) => arrow3(rArrows[i], V(ZX + x * 1.2, ZY + y * 1.75, 0.5), V(-x, -y, 0), sk, 1.0));
    // crack from left edge stops at grain (-0.3,0.1)
    const cl = ss(T.catlak, T.catlak + 0.8, t);
    if (cl > 0) { crack.visible = true; const x0 = ZX - 1.4, x1 = ZX - 0.3 * 0.85 - 0.22; const len = (x1 - x0) * cl; crack.scale.set(len, 2.2, 1); crack.position.set(x0 + len / 2, ZY + 0.1 * 0.95 + Math.sin(len * 9) * 0.02, 0.33); }
    if (t > T.durdur) mark(check, V(ZX + 0.0, ZY + 1.0, 0.7), 0.9, T.durdur, t, camP);
  }
  // S7: slow drying in the shade, days pass
  if (si === 7) {
    [-0.55, -0.1, 0.35].forEach((x, i) => setPot(pots[i], V(x, 0, -0.55 + (i % 2) * 0.2), CLAY_WET.clone().lerp(CLAY_DRY, ss(T.gunler, T.cikar, t))));
    const day = (t - T.yeni) * 0.9; const a = (day % 1) * Math.PI;
    sunBall.visible = true; sunBall.position.set(-3.2 + 6.4 * (day % 1), 2.6 + Math.sin(a) * 1.4, -4.0);
    placeHero(V(0.55, 0, 0.45), -0.5, P.sitWait, t);
    if (t > T.nem - 0.3) [-0.55, -0.1, 0.35].forEach((x, i) => moist.forEach((s, j) => { if (j % 3 !== i) return; const u = ((t * 0.25 + j / 12) % 1); s.visible = true; s.position.set(x + Math.sin(j + t) * 0.06, 0.3 + u * 0.8, -0.55 + (i % 2) * 0.2); s.scale.setScalar(0.12 + u * 0.15); s.material.opacity = 0.8 * Math.sin(u * Math.PI); }));
    if (t > T.nem) [-0.55, 0.35].forEach((x, i) => arrow3(wArrows[i], V(x, 0.45, -0.4), V(0, 1, 0), ss(T.nem, T.nem + 0.4, t), 0.7));
  }
  // S8: dig a pit, preheat pot at fire edge, cover with wood
  if (si === 8) {
    FIRE = V(0.6, 0, -0.3);
    pit.visible = pitRim.visible = true; pit.position.set(FIRE.x, 0.012, FIRE.z); pitRim.position.set(FIRE.x, 0.02, FIRE.z);
    const dug = ss(T.cukur, T.cukur + 0.6, t);
    pit.scale.setScalar(Math.max(0.05, dug)); pitRim.scale.setScalar(Math.max(0.05, dug));
    if (t < T.kabi2) { const sw = Math.sin(t * 8); placeHero(V(-0.2, 0, 0.1), 0.9, { ...P.dig, la: [-1.2 + sw * 0.3, 0.05], ra: [-1.2 + sw * 0.3, 0.05] }, t); rise(dust, t, V(FIRE.x, 0.1, FIRE.z), 8, 0.8, 0.4, 0.25, 0.6, 0.5); }
    else {
      placeHero(V(-0.3, 0, 0.35), 0.7, t > T.ardindan ? P.show : P.stand, t);
      if (t < T.ardindan) { updFire(t, 0.55, 0.05); firewood.slice(0, 3).forEach((b, i) => { b.visible = true; b.position.set(FIRE.x, 0.04, FIRE.z); b.rotation.set(Math.PI / 2, i * 1.0, 0.2); });
        setPot(pots[0], V(FIRE.x + 0.5, 0.02, FIRE.z + 0.4), CLAY_DRY);
        if (t > T.kenar) [0, 1].forEach(i => arrow3(rArrows[i], V(FIRE.x + 0.15, 0.2 + i * 0.12, FIRE.z + 0.2), V(1, 0.1, 0.5), ss(T.kenar, T.kenar + 0.3, t), 0.6)); }
      else {
        setPot(pots[0], V(FIRE.x, 0.0, FIRE.z), CLAY_DRY);
        firewood.forEach((b, i) => { const k2 = ss(T.odun + i * 0.15, T.odun + i * 0.15 + 0.4, t); b.visible = k2 > 0; const a = i / 6 * 6.28; b.position.set(FIRE.x + Math.cos(a) * 0.12, 0.2 + (1 - k2) * 0.8, FIRE.z + Math.sin(a) * 0.12); b.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9 + 0.001); });
        if (t > T.ort) { updFire(t, ss(T.ort, T.ort + 0.6, t), 0.25); rise(smoke, t, V(FIRE.x, 0.7, FIRE.z), 10, 0.35, 0.4, 0.35, 0.7); }
      }
    }
  }
  // S9: fire > 600 °C, pot glows
  if (si === 9) {
    FIRE = V(0.6, 0, -0.3);
    pit.visible = pitRim.visible = true; pit.position.set(FIRE.x, 0.012, FIRE.z); pitRim.position.set(FIRE.x, 0.02, FIRE.z); pit.scale.setScalar(1); pitRim.scale.setScalar(1);
    const g = ss(T.alti, T.deger + 0.3, t);
    setPot(pots[0], V(FIRE.x, 0.0, FIRE.z), CLAY_DRY.clone().lerp(CLAY_HOT, g));
    pots[0].userData.m.emissive = new THREE.Color(0xff4a10); pots[0].userData.m.emissiveIntensity = g * 0.6;
    updFire(t, 0.9, 0.05);
    firewood.slice(0, 4).forEach((b, i) => { b.visible = true; const a = i / 4 * 6.28 + 0.4; b.position.set(FIRE.x + Math.cos(a) * 0.3, 0.05, FIRE.z + Math.sin(a) * 0.3); b.rotation.set(Math.PI / 2, -a, 0); });
    rise(smoke, t, V(FIRE.x, 0.9, FIRE.z), 10, 0.35, 0.4, 0.3, 0.6);
    hero.root.visible = false;
    if (t > T.alti - 0.2) showLbl(lbl600, V(FIRE.x, 1.05, FIRE.z + 0.4), 0.75, T.alti - 0.2, t);
  } else { pots[0].userData.m.emissiveIntensity = 0; }
  // S10: fired pot in the stream — does not dissolve
  if (si === 10) {
    setPot(pots[0], V(STX - 0.1, -0.02, 0.2), CLAY_FIRED);
    potWater.visible = true; potWater.position.set(STX - 0.1, 0.23, 0.2);
    rise(moist, t, V(STX - 0.1, 0.05, 0.25), 8, 0.6, 0.35, 0.12, 0.5, 0.25);
    hero.root.visible = false;
    if (t > T.erimeyen) mark(check, V(STX - 0.1, 0.7, 0.3), 0.32, T.erimeyen, t, camP);
  }
  // S11: China cave shards in section
  if (si === 11) {
    hero.root.visible = false; finds.visible = true;
    if (t > T.yirmi - 0.2) showLbl(lbl20, V(0, -0.85, ZF + 0.4), 0.55, T.yirmi - 0.2, t);
    if (t > T.cin + 0.6) [[-0.9, -1.3], [0.18, -1.5], [0.9, -1.4]].forEach(([x, y], i) => arrow3(yArrows[i], V(x, y + 0.35, ZF + 0.15), V(0, -1, 0), ss(T.cin + 0.6 + i * 0.15, T.cin + 1.0 + i * 0.15, t), 0.6));
  }
  // S12: fired clay figurine (Czechia)
  if (si === 12) {
    hero.root.visible = false; figur.visible = true;
    const r = rng(9); finds.visible = false;
    if (t > T.yirmi2 - 0.2) showLbl(lbl26, V(0, -0.85, ZF + 0.4), 0.55, T.yirmi2 - 0.2, t);
    if (t > T.heykel - 0.2) arrow3(yArrows[0], V(0.42, -1.3, ZF + 0.15), V(-1, -0.4, 0), ss(T.heykel - 0.2, T.heykel + 0.2, t), 0.6);
  }
  // S13: drinking from the fired pot by the stream
  if (si === 13) {
    placeHero(HS, 1.1, t > T.kendi ? P.drinkK : P.cupK, t);
    const m = handsMid();
    if (t < T.kendi) { setPot(pots[0], m.clone().add(V(0.02, -0.12, 0.0)), CLAY_FIRED, 0.9); potWater.visible = true; potWater.position.copy(m).add(V(0.02, 0.12, 0)); }
    else { setPot(pots[0], m.clone().add(V(0.0, -0.2, 0.0)), CLAY_FIRED, 0.9); pots[0].rotation.set(0, 0, 0); }
    if (t > T.duruyor - 0.3) mark(check, V(HS.x + 0.2, 1.65, HS.z + 0.2), 0.4, T.duruyor - 0.3, t, camP);
  }

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
