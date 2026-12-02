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


// ================= EPISODE 003: barınak =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-14, 52, -2.8, 0, -30, ZF, grassMat);
// hill (yokuş) on the right
const HX0 = 1.0, HX1 = 4.2, HH = 1.25;
{
  const sh = new THREE.Shape(); sh.moveTo(HX0, 0); sh.lineTo(HX1, HH); sh.lineTo(HX1 + 3, HH); sh.lineTo(HX1 + 3, 0); sh.lineTo(HX0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 12, bevelEnabled: false });
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(2, 1), roughness: 1 });
  const m = mesh(g, [front, grassMat], false, true); m.position.z = ZF - 12; scene.add(m);
}
const hillY = x => clamp((x - HX0) / (HX1 - HX0)) * HH;
{
  const r = rng(42);
  for (let i = 0; i < 46; i++) { const x = -12 + r() * 60, z = -3.5 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 5); }
  for (let i = 0; i < 18; i++) { const x = -9 + r() * 14, z = -0.9 - r() * 4; if (x > -3 && x < 1.2) continue; rock(x, 0.05, z, 0.1 + r() * 0.2, 0x8a857c, i + 90); }
}
const bigTree = tree(-4.35, -0.35, 1.35, 77);

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });

Object.assign(P, {
  hug: { la: [-0.9, -0.55], le: -1.9, ra: [-0.9, -0.55], re: -1.9, sp: 0.12, hdx: 0.1, mouth: 'frown' },
  cover: { la: [-2.6, 0.3], le: -1.6, ra: [-2.6, 0.3], re: -1.6, sp: 0.1, hdx: 0.15, mouth: 'frown' },
  lookUp: { la: [-0.2, 0.1], le: -0.3, ra: [-0.2, 0.1], re: -0.3, hdx: -0.45, mouth: 'frown' },
  dig: { la: [-0.9, 0.05], le: -0.7, ra: [-0.7, -0.05], re: -0.5, sp: 0.4, hdx: 0.4, ll: -0.2, lk: 0.3, rl: 0.1, rk: 0.2, hy: -0.04 },
  sitWarm: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-0.9, 0.0], ra: [-0.9, 0.0], le: -0.5, re: -0.5, sp: -0.05, hdx: -0.05, mouth: 'smile' },
  lie: { ll: -0.8, lk: 1.4, rl: -0.65, rk: 1.3, la: [-1.0, 0.1], le: -1.5, ra: [-0.4, 0.2], re: -0.6, hdx: 0.0, mouth: 'smile' },
});

// ---------- shelter (lean-to) ----------
const Z0 = -0.7, Z1 = 0.9;
const R = { H: 1.6, F: 2.6 };              // ridge height, foot distance (flat start)
const FLAT = { H: 1.6, F: 2.6 }, STEEP = { H: 2.15, F: 1.55 };
const roofPt = (u, z = 0) => V(-R.F * (1 - u), R.H * u, z);
const roofY = x => R.H * clamp(1 + x / R.F);
const posts = [0, 1].map(() => { const g = new THREE.Group(); const p = mesh(new THREE.CylinderGeometry(0.05, 0.06, 1, 6), mat(0x6b4a2b)); g.add(p); scene.add(g); return g; });
const prongs = [0, 1, 2, 3].map(() => { const m = mesh(new THREE.CylinderGeometry(0.03, 0.04, 1, 5), mat(0x6b4a2b)); scene.add(m); return m; });
const ridge = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), mat(0x7a5532)); scene.add(ridge);
const NST = 7; const sticks = Array.from({ length: NST }, () => { const m = mesh(new THREE.CylinderGeometry(0.03, 0.04, 1, 5), mat(0x6e4a2a)); scene.add(m); return m; });
const stickZ = i => lerp(Z0 + 0.05, Z1 - 0.05, i / (NST - 1));
const NROW = 7, NSEG = 5; const leafCols = [0x5f8a34, 0x6f9a3a, 0x7a8a34, 0x557d2e, 0x8a8a3a];
const rows = Array.from({ length: NROW }, (_, i) => Array.from({ length: NSEG }, (_, j) => { const m = mesh(new THREE.BoxGeometry(1, 0.045, (Z1 - Z0 + 0.3) / NSEG * 1.15), mat(leafCols[(i * 2 + j) % 5])); scene.add(m); return m; }));
const bed = mesh(new THREE.BoxGeometry(1.5, 0.08, 1.1), mat(0x9a7a3a)); add(scene, bed, -0.55, 0.04, 0.15);

function seg(o, a, b) { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, 0.5); o.scale.set(1, d.length(), 1); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.visible = true; }
function layoutShelter(t, postK, ridgeK, stickN, rowN) {
  const H = R.H;
  [Z0, Z1].forEach((z, i) => { const k = postK; posts[i].visible = k > 0.01; posts[i].position.set(0, 0, z); posts[i].children[0].scale.set(1, H * k, 1); posts[i].children[0].position.y = H * k / 2;
    const top = V(0, H * k, z); seg(prongs[i * 2], top.clone().add(V(0, -0.05, 0)), top.clone().add(V(-0.12, 0.18, 0))); seg(prongs[i * 2 + 1], top.clone().add(V(0, -0.05, 0)), top.clone().add(V(0.12, 0.18, 0))); prongs[i * 2].visible = prongs[i * 2 + 1].visible = k > 0.95; });
  ridge.visible = ridgeK > 0.01; if (ridge.visible) { seg(ridge, V(0, H + 0.04, Z0 - 0.2), V(0, H + 0.04, lerp(Z0 - 0.2, Z1 + 0.2, ridgeK))); }
  sticks.forEach((s, i) => { const k = clamp(stickN - i); s.visible = k > 0.01; if (s.visible) { const z = stickZ(i); const a = roofPt(1.06, z).add(V(0, 0.07, 0)), b = roofPt(-0.03, z); seg(s, a, a.clone().lerp(b, k)); } });
  const len = Math.hypot(R.F, R.H), ang = Math.atan2(R.H, R.F);
  const nrm = V(-R.H, R.F, 0).normalize();
  rows.forEach((row, i) => { const k = clamp(rowN - i); row.forEach((m, j) => { m.visible = k > 0.01; if (!m.visible) return;
    const u = (i + 0.55) / NROW; const z = lerp(Z0 - 0.15, Z1 + 0.15, (j + 0.5) / NSEG);
    const p = roofPt(u, z).addScaledVector(nrm, 0.07 + 0.02 * (i % 2)); m.position.copy(p); m.rotation.set(0, 0, ang + 0.1 + ((i * 7 + j * 3) % 5 - 2) * 0.015);
    m.scale.set(len / NROW * 1.45 * Math.max(0.05, pop(t, 0, 1) * k), 1, 1); }); });
}

// ---------- rain ----------
const rainMat = new THREE.MeshBasicMaterial({ color: 0xe6f0fb, transparent: true, opacity: 0.6, depthWrite: false });
const rainGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.36, 4);
const RAIN = Array.from({ length: 420 }, (_, i) => { const m = new THREE.Mesh(rainGeo, rainMat); const r = rng(i * 104729 + 1234567); r(); m.userData = { x: r() - 0.5, z: r(), ph: r(), sp: 0.85 + r() * 0.3 }; scene.add(m); return m; });
const dropMat = new THREE.MeshStandardMaterial({ color: 0x5aa8ff, roughness: 0.15, transparent: true, opacity: 0.9 });
const drips = Array.from({ length: 10 }, () => { const m = mesh(new THREE.SphereGeometry(0.035, 8, 6), dropMat, false, false); m.scale.y = 1.5; scene.add(m); return m; });
const bigDrop = mesh(new THREE.SphereGeometry(0.06, 12, 8), dropMat, false, false); scene.add(bigDrop);
const pools = [0, 1, 2].map(() => { const m = mesh(new THREE.SphereGeometry(0.28, 12, 6), new THREE.MeshStandardMaterial({ color: 0x2f8fff, roughness: 0.1, transparent: true, opacity: 0.8 }), false, false); m.scale.y = 0.12; scene.add(m); return m; });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x4a90e0, roughness: 0.1, transparent: true, opacity: 0.85 });
const puddle = mesh(new THREE.CylinderGeometry(1, 1, 0.01, 24), waterMat, false, false); scene.add(puddle);
const streamG = mesh(new THREE.BoxGeometry(1, 0.012, 0.32), waterMat, false, false); scene.add(streamG);
const streamH = mesh(new THREE.BoxGeometry(1, 0.012, 0.32), waterMat, false, false); scene.add(streamH);
const TX = 0.62; // trench x
const trench = mesh(new THREE.BoxGeometry(0.26, 0.02, 1), mat(0x3a2412), false, true); scene.add(trench);
const trenchW = mesh(new THREE.BoxGeometry(0.18, 0.02, 1), waterMat, false, false); scene.add(trenchW);
const digStick = mesh(new THREE.CylinderGeometry(0.025, 0.03, 1, 6), mat(0x7a5532)); scene.add(digStick);
const dirtBits = Array.from({ length: 8 }, () => { const m = mesh(new THREE.DodecahedronGeometry(0.035, 0), mat(0x4f321a), false, false); scene.add(m); return m; });
const blueArrows = arrows(6, 0x2f8fff, 0.35);
const downArrows = arrows(4, 0x2f8fff, 0.3);
const goodArrows = arrows(4, 0x3fd06a, 0.35);
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }

// ---------- Ohalo II (lake shore) ----------
const OX = 40;
const lake = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 1), new THREE.MeshStandardMaterial({ color: 0x3f7fb8, roughness: 0.2, transparent: true, opacity: 0.82 })); scene.add(lake);
const sand = mesh(new THREE.BoxGeometry(14, 0.02, 4), mat(0xd8c08a), false, true); add(scene, sand, OX, 0.01, -0.6);
const huts = [], remains = [];
[[-1.5, 0.2, 0.75], [0.3, -0.5, 0.95], [1.7, 0.5, 0.7]].forEach(([x, z, s], k) => {
  const g = new THREE.Group(); const r = rng(k + 50);
  const dome = mesh(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xb89a5a)); dome.scale.set(1, 0.95, 1); g.add(dome);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + r() * 0.3; const b = mesh(new THREE.CylinderGeometry(0.02, 0.03, 1.25, 4), mat(0x6b4a2b)); b.position.set(Math.cos(a) * 0.55, 0.6, Math.sin(a) * 0.55); b.lookAt(0, 2.2, 0); b.rotateX(Math.PI / 2); g.add(b); }
  const door = mesh(new THREE.BoxGeometry(0.4, 0.5, 0.1), mat(0x2a1a10)); door.position.set(0, 0.25, 0.93); g.add(door);
  g.scale.setScalar(s); g.position.set(OX + x, 0, z); scene.add(g); huts.push(g);
  const rm = new THREE.Group(); const fl = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.02, 16), mat(0x3a2a1a), false, true); fl.position.y = 0.01; rm.add(fl);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const st = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12 + r() * 0.1, 4), mat(0x1e140c)); st.position.set(Math.cos(a) * 0.95, 0.06, Math.sin(a) * 0.95); rm.add(st); }
  rm.scale.setScalar(s); rm.position.set(OX + x, 0, z); scene.add(rm); remains.push(rm);
});

// ---------- looks ----------
const SKY_RAIN = gradTex('#5f6c7c', '#8d99a7', '#b5bec8');
function setLook(mode) {
  if (mode === 'rain') { scene.background = SKY_RAIN; scene.fog.color.set(0x9aa5b2); scene.fog.near = 10; scene.fog.far = 38; hemi.color.set(0xd8e2f0); hemi.groundColor.set(0x4a4030); hemi.intensity = 1.35; sun.color.set(0xdfe8f5); sun.intensity = 1.1; renderer.toneMappingExposure = 1.05; }
  if (mode === 'day') { scene.background = SKY_DAY; scene.fog.color.set(0xd8e3ee); scene.fog.near = 18; scene.fog.far = 55; hemi.color.set(0xe8eeff); hemi.groundColor.set(0x5b4a33); hemi.intensity = 1.25; sun.color.set(0xfff4e6); sun.intensity = 2.4; renderer.toneMappingExposure = 1.05; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 75.0;
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    bir: w('bir'), ama: w('ama'), sen: w('sen', 10), iki: w('iki'), sirik: w('sırık'), egik: w('eğik'), ama2: w('ama', 15), yag2: w('yağmur', 17), bu: w('bu', 20),
    asag: w('aşağıdan'), her: w('her', 27), ama3: w('ama', 31), su: w('su', 33), icer: w('içeri', 35), cat: w('çatıyı'), dik: w('dik', 38), sonra: w('sonra'), yok: w('yokuştan'),
    bir2: w('bir', 48), akan: w('akan'), bin: w('binlerce'), yirmi: w('yirmi'), cek: w('çekilince'), son: w('sen', 66), yag3: w('yağmur', 69), ama4: w('ama', 71),
  });
  SHOTS = [
    [0, T.bir, V(-1.9, 1.45, 5.2), V(-2.0, 1.05, 0.6), V(-1.95, 1.35, 4.3), V(-2.0, 1.05, 0.6), 42, 'rain'],
    [T.bir, T.ama, V(-2.6, 1.6, 6.0), V(-2.7, 1.2, 0.5), V(-3.7, 1.7, 5.8), V(-3.9, 1.3, 0.4), 42, 'rain'],
    [T.ama, T.sen, V(-3.5, 2.1, 4.6), V(-4.0, 1.75, 0.4), V(-3.6, 2.0, 4.0), V(-4.0, 1.75, 0.4), 42, 'rain'],
    [T.sen, T.ama2, V(-0.6, 2.0, 10.0), V(-0.7, 1.1, 0.0), V(-0.6, 1.9, 9.2), V(-0.7, 1.1, 0.0), 42, 'rain'],
    [T.ama2, T.bu, V(-4.0, 3.8, 3.4), V(-0.9, 0.6, 0.1), V(-3.6, 3.4, 3.1), V(-0.9, 0.6, 0.1), 42, 'rain'],
    [T.bu, T.her, V(-3.9, 3.0, 4.8), V(-1.0, 0.6, 0.0), V(-3.4, 2.6, 4.6), V(-1.0, 0.6, 0.0), 42, 'rain'],
    [T.her, T.ama3, V(-1.2, 1.35, 3.7), V(-1.3, 0.8, 0.9), V(-1.25, 1.25, 3.3), V(-1.3, 0.78, 0.9), 42, 'rain'],
    [T.ama3, T.cat, V(-1.0, 2.9, 5.0), V(-1.0, 0.8, 0.0), V(-1.0, 2.6, 4.5), V(-1.0, 0.8, 0.0), 42, 'rain'],
    [T.cat, T.sonra, V(-0.8, 1.6, 5.9), V(-0.8, 1.05, 0.2), V(-0.8, 1.5, 5.3), V(-0.8, 1.0, 0.2), 42, 'rain'],
    [T.sonra, T.bir2, V(2.4, 2.4, 5.6), V(0.3, 0.5, 0.2), V(2.2, 2.2, 5.0), V(0.3, 0.45, 0.2), 42, 'rain'],
    [T.bir2, T.bin, V(2.5, 2.3, 5.4), V(0.4, 0.5, 0.5), V(2.2, 2.1, 5.0), V(0.4, 0.45, 0.5), 42, 'rain'],
    [T.bin, T.son, V(OX, 2.2, 7.0), V(OX, 0.6, -0.4), V(OX, 3.0, 6.0), V(OX, 0.2, -0.2), 42, 'day'],
    [T.son, DUR, V(-0.6, 1.25, 4.6), V(-0.6, 0.65, 0.2), V(-0.8, 1.7, 6.4), V(-0.8, 0.8, 0.2), 42, 'rain'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

function hideAll() {
  [...posts, ...prongs, ridge, ...sticks, ...rows.flat(), bed, ...drips, bigDrop, ...pools, puddle, streamG, streamH, trench, trenchW, digStick, ...dirtBits, xMark, lake, sand, ...huts, ...remains].forEach(o => o.visible = false);
  [...blueArrows, ...downArrows, ...goodArrows].forEach(a => a.visible = false);
  hero.root.visible = true; hero.root.rotation.set(0, 0, 0);
}

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();

  // ---- roof shape
  const st = ss(T.cat + 0.1, T.cat + 1.4, t); R.H = lerp(FLAT.H, STEEP.H, st); R.F = lerp(FLAT.F, STEEP.F, st);
  // ---- shelter build state
  let postK = 0, ridgeK = 0, stickN = 0, rowN = 0;
  if (si >= 3 && si !== 11) {
    postK = si === 3 ? ss(T.iki, T.iki + 0.5, t) : 1; ridgeK = si === 3 ? ss(T.sirik, T.sirik + 0.5, t) : 1;
    stickN = si === 3 ? NST * ss(T.egik, T.ama2 - 0.15, t) : NST;
    rowN = si < 5 ? 0 : si === 5 ? NROW * clamp((t - T.bu - 0.9) / (T.her - T.bu - 1.4)) : NROW;
    layoutShelter(t, postK, ridgeK, stickN, rowN);
  }
  const roofed = u => rowN > u * NROW + 0.3;

  // ---- hero
  let pose = P.stand, pos = V(-2.0, 0, 0.6), ry = 0;
  if (si === 0) { pose = mixPose(P.lookUp, P.hug, ss(1.3, 2.2, t)); pose.sz = Math.sin(t * 38) * 0.015 * ss(1.5, 2.2, t); }
  else if (si === 1) { const q = ss(T.bir, T.ama - 0.3, t); pos.set(lerp(-2.0, -4.0, q), 0, lerp(0.6, 0.45, q)); ry = q < 0.98 ? -Math.PI / 2 : lerp(-Math.PI / 2, 0, ss(T.ama - 0.3, T.ama, t)); const wp = walkPose(t * 13); pose = mixPose(P.cover, { ...wp, la: P.cover.la, le: P.cover.le, ra: P.cover.ra, re: P.cover.re, mouth: 'frown' }, q < 0.98 ? 1 : 0); }
  else if (si === 2) { pos.set(-4.0, 0, 0.45); pose = mixPose(P.lookUp, P.cover, ss(T.ama + 1.6, T.ama + 2.2, t)); pose.mouth = t > T.ama + 1.6 ? 'frown' : 'o'; }
  else if (si === 3) { pos.set(0.45, 0, 1.55); ry = -0.6; pose = mixPose(P.stand, P.place, 0.5 + 0.5 * Math.sin(t * 3)); pose.mouth = 'smile'; }
  else if ([4, 7, 8, 9].includes(si)) { pos.set(-0.42, 0, 0.15); pose = si === 4 ? { ...P.sitWait, mouth: 'frown' } : P.sit; if (si === 7) pose = mixPose(P.sit, { ...P.sitWait, mouth: 'frown' }, ss(T.icer + 0.2, T.icer + 0.7, t)); if (si === 8) pose = { ...P.sitWarm, mouth: 'smile' }; if (si === 9) pose = mixPose(P.sitWarm, { ...P.sitWait, mouth: 'o', hdx: 0.5 }, ss(T.sonra, T.sonra + 0.6, t)); }
  else if (si === 5) { pos.set(-2.3, 0, 1.35); ry = Math.PI * 0.8; pose = mixPose(P.place, { ...P.place, la: [-1.6, 0], ra: [-1.6, 0] }, 0.5 + 0.5 * Math.sin(t * 4)); }
  else if (si === 6) { hero.root.visible = false; }
  else if (si === 10) { pos.set(TX + 0.35, 0, 1.15); ry = -0.75; const dg = Math.sin(t * 6); pose = mixPose(P.dig, { ...P.dig, la: [-0.6, 0.05], ra: [-0.45, -0.05], sp: 0.5 }, 0.5 + 0.5 * dg); if (t > T.akan) pose = mixPose(pose, { ...P.stand, mouth: 'smile' }, ss(T.akan, T.akan + 0.6, t)); }
  else if (si === 11) { hero.root.visible = false; }
  else if (si === 12) { pos.set(0.8, 0.3, 0.2); pose = P.lie; }
  if (hero.root.visible) { hero.root.position.copy(pos); hero.root.rotation.y = ry; if (si === 12) hero.root.rotation.set(0, 0, Math.PI / 2); hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
  bed.visible = si === 12 || si === 9 || si === 10 || si === 8; 
  const hd = V(0, 0, 0); hero.head.getWorldPosition(hd);

  // ---- rain
  const rainOn = si !== 11;
  RAIN.forEach((d, i) => { const u = d.userData; if (!rainOn) { d.visible = false; return; }
    const x = camL.x + u.x * 7, z = camL.z - 3.5 + u.z * 5.3; const y = 5.5 - ((t * 9 * u.sp + u.ph * 5.5) % 5.5);
    d.position.set(x + 0.15 * (5.5 - y) * 0.05, y, z); d.rotation.z = 0.05; let vis = y > (x > HX0 ? hillY(x) : 0) && !(z > ZF && y < 0.1);
    // canopy blocks
    if (Math.hypot(x - bigTree.position.x, z - bigTree.position.z) < 1.15 && y < 3.0) vis = false;
    if (x > -R.F && x < 0.05 && z > Z0 - 0.2 && z < Z1 + 0.2 && y < roofY(x) + 0.1) { const uu = 1 + x / R.F; if (roofed(uu)) vis = false; else if (stickN > 0 && (si < 4)) vis = vis; }
    d.visible = vis; });

  // ---- tree drips (si 2)
  if (si === 2) {
    drips.forEach((d, i) => { const r = rng(i * 7 + 3); const ph = ((t - T.ama) * 0.9 + i / drips.length) % 1; d.visible = i < 6 && t > T.ama + 0.2; d.position.set(hd.x + (r() - 0.5) * 0.35, lerp(2.7, hd.y + 0.15, ph), hd.z + (r() - 0.5) * 0.2); });
    downArrows.forEach((a, i) => { if (i > 1) return; const ph = ((t - T.ama) * 0.7 + i * 0.5) % 1; arrow3(a, V(hd.x + (i ? 0.32 : -0.32), lerp(2.55, 2.1, ph), hd.z + 0.1), V(0, -1, 0), ss(T.ama + 0.5, T.ama + 0.9, t) * (1 - ph * 0.5), 0.9); });
  }
  // ---- gaps (si 4): rain through gaps onto hero
  if (si === 4) {
    downArrows.forEach((a, i) => { const z = (stickZ(i + 1) + stickZ(i + 2)) / 2 - 0.0; const x = -0.6 - (i % 2) * 0.5; const ph = ((t - T.ama2) * 0.8 + i * 0.27) % 1; arrow3(a, V(x, roofY(x) + 0.35 - ph * 0.6, z), V(0, -1, 0), ss(T.yag2 - 0.4, T.yag2, t) * (1 - ph), 0.9); });
    drips.forEach((d, i) => { const r = rng(i * 11 + 1); const ph = ((t - T.ama2) * 1.4 + i / drips.length) % 1; d.visible = t > T.yag2 - 0.3; d.position.set(-0.4 + (r() - 0.5) * 0.9, lerp(roofY(-0.5), 0.3, ph), (stickZ(i % 6) + stickZ(i % 6 + 1)) / 2); });
    if (t > T.ama2 + 0.3 && t < T.yag2) { xMark.visible = true; xMark.position.set(-0.9, roofY(-0.9) + 0.25, 0.2); xMark.scale.setScalar(pop(t, T.ama2 + 0.3)); xMark.lookAt(camP); }
  }
  // ---- slope geometry
  const sdir = V(-R.F, -R.H, 0).normalize(); const nrm = V(-R.H, R.F, 0).normalize();
  // ---- shingle drop (si 6)
  if (si === 6) {
    const ph = ((t - T.her) * 0.3) % 1; const u = 1 - ph * 1.05; const step = (u * NROW) % 1;
    bigDrop.visible = true; bigDrop.position.copy(roofPt(u, Z1 + 0.12)).addScaledVector(nrm, 0.13 + 0.05 * step);
    if (u < 0) { bigDrop.position.copy(roofPt(0, Z1 + 0.12)).add(V(-0.1, (u) * 4, 0)); }
    blueArrows.forEach((a, i) => { if (i > 2) return; const uu = 0.85 - i * 0.3; arrow3(a, roofPt(uu, Z1 + 0.15).addScaledVector(nrm, 0.3), sdir, ss(T.her + 0.4, T.her + 0.8, t), 0.8); });
  }
  // ---- flat roof: pools & seep (si 7)
  if (si === 7) {
    pools.forEach((p, i) => { p.visible = true; const uu = 0.25 + i * 0.25; p.position.copy(roofPt(uu, -0.1 + i * 0.35)).addScaledVector(nrm, 0.09); p.rotation.set(0, 0, Math.atan2(R.H, R.F)); p.scale.set(ss(T.su, T.su + 2.0, t) * (1 + i * 0.2) + 0.01, 0.12, ss(T.su, T.su + 2.0, t) + 0.01); });
    blueArrows.forEach((a, i) => { if (i > 1) return; const ph = ((t - T.ama3) * 0.25 + i * 0.5) % 1; arrow3(a, roofPt(0.85 - ph * 0.5, Z1 + 0.2).addScaledVector(nrm, 0.3), sdir, ss(T.ama3 + 0.3, T.ama3 + 0.7, t) * (1 - ss(T.su + 0.5, T.su + 1.2, t)), 0.6); });
    drips.forEach((d, i) => { if (i > 4) return; const r = rng(i * 5 + 9); const ph = ((t - T.icer) * 1.2 + i / 5) % 1; d.visible = t > T.icer; const x = -0.25 - r() * 0.5; d.position.set(x, lerp(roofY(x) - 0.08, 0.25, ph), hd.z + (r() - 0.5) * 0.4); });
    if (t > T.icer) downArrows.forEach((a, i) => { if (i > 1) return; const x = -0.6 + i * 0.35; arrow3(a, V(x, roofY(x) - 0.05 - ((t * 0.6 + i * 0.5) % 1) * 0.25, Z1 + 0.15), V(0, -1, 0), ss(T.icer, T.icer + 0.3, t), 0.6); });
  }
  // ---- steep roof: fast flow (si 8, 12)
  if (si === 8 || si === 12) {
    const on = si === 8 ? ss(T.dik, T.dik + 0.4, t) : 0.8;
    blueArrows.forEach((a, i) => { const ph = ((t - T.cat) * 1.1 + i / 6) % 1; arrow3(a, roofPt(1 - ph, Z1 + 0.2).addScaledVector(nrm, 0.3), sdir, on * Math.sin(ph * Math.PI), 0.7); });
    if (si === 8 && t > T.dik) { goodArrows.forEach((a, i) => { if (i > 0) return; }); }
  }
  // ---- water from hill (si 9) & trench (si 10)
  if (si === 9 || si === 10) {
    const fl = si === 9 ? ss(T.yok, T.yok + 1.2, t) : 1;
    const hillA = V(HX1 - 0.2, hillY(HX1 - 0.2) + 0.012, 0.35), hillB = V(HX0, 0.012, 0.35);
    const flatEnd = si === 9 ? V(-0.4, 0.012, 0.35) : V(TX, 0.012, 0.35);
    streamG.visible = fl > 0.01; { const a = hillA, b = hillA.clone().lerp(hillB, Math.min(1, fl * 1.6)); const d = b.clone().sub(a); streamG.position.copy(a).addScaledVector(d, 0.5); streamG.scale.set(d.length(), 1, 1); streamG.rotation.set(0, 0, Math.atan2(d.y, d.x)); }
    const k2 = clamp(fl * 1.6 - 1); streamH.visible = k2 > 0.01; { const a = hillB, b = hillB.clone().lerp(flatEnd, k2); const d = b.clone().sub(a); streamH.position.copy(a).addScaledVector(d, 0.5); streamH.scale.set(Math.max(0.01, d.length()), 1, 1); }
    blueArrows.forEach((a, i) => { const ph = ((t - S[0]) * 0.6 + i / 6) % 1; const p = ph < 0.5 ? hillA.clone().lerp(hillB, ph * 2) : hillB.clone().lerp(flatEnd, (ph - 0.5) * 2); const dir = ph < 0.5 ? hillB.clone().sub(hillA) : flatEnd.clone().sub(hillB); arrow3(a, p.add(V(0, 0.22, 0.1)), dir, fl * Math.sin(ph * Math.PI) * (si === 10 ? ss(T.akan, T.akan + 0.4, t) : 1), 0.7); });
    if (si === 9) { const pk = ss(T.yok + 1.0, T.yok + 3.0, t); puddle.visible = pk > 0.01; puddle.position.set(-0.5, 0.09, 0.2); puddle.scale.set(0.95 * pk, 1, 0.65 * pk); }
    if (si === 10) {
      const dk = ss(T.bir2 + 0.6, T.akan - 0.2, t); trench.visible = true; const z0 = -3.5, z1 = lerp(-0.6, ZF - 0.005, dk); trench.position.set(TX, 0.008, (z0 + z1) / 2); trench.scale.set(1, 1, z1 - z0);
      const pk = 1 - ss(T.akan, T.akan + 2.5, t); puddle.visible = pk > 0.02; puddle.position.set(-0.5, 0.09, 0.2); puddle.scale.set(0.95 * pk, 1, 0.65 * pk);
      // stick in hands to trench
      const hm = hero.handWorld(0).add(hero.handWorld(1)).multiplyScalar(0.5); const tip = V(TX, 0.02, hm.z + 0.2);
      if (t < T.akan + 0.3) { seg(digStick, hm.clone().add(V(0.05, 0.25, 0)), tip); }
      dirtBits.forEach((b, i) => { const ph = ((t * 1.5) + i / 8) % 1; b.visible = t < T.akan; const r = rng(i * 3 + 1); b.position.set(TX + 0.1 + ph * 0.4 * (0.5 + r()), 0.03 + Math.sin(ph * Math.PI) * 0.25, tip.z + (r() - 0.5) * 0.4); });
      const wk = ss(T.akan + 0.2, T.akan + 1.4, t); trenchW.visible = wk > 0.01; { const zz1 = lerp(0.35, ZF - 0.01, wk); trenchW.position.set(TX, 0.014, (-3.5 + zz1) / 2); trenchW.scale.set(1, 1, zz1 + 3.5); }
      goodArrows.forEach((a, i) => { const ph = ((t - T.akan) * 0.7 + i / 4) % 1; arrow3(a, V(TX, 0.3, lerp(-1.5, 1.9, ph)), V(0, 0, 1), ss(T.akan + 0.8, T.akan + 1.2, t) * Math.sin(ph * Math.PI), 0.7); });
      streamH.visible = false;
    }
  }
  if (si === 12) { trench.visible = true; trench.position.set(TX, 0.008, (-3.5 + ZF) / 2); trench.scale.set(1, 1, ZF + 3.5); trenchW.visible = true; trenchW.position.copy(trench.position).setY(0.014); trenchW.scale.set(1, 1, ZF + 3.5); }

  // ---- Ohalo
  if (si === 11) {
    hero.root.visible = false; sand.visible = true; lake.visible = true;
    const sub = ss(T.yirmi - 0.3, T.yirmi + 0.6, t); const drain = ss(T.cek, T.cek + 1.4, t);
    huts.forEach((h, i) => { h.visible = sub < 0.99; h.scale.setScalar([0.75, 0.95, 0.7][i] * Math.max(0.001, 1 - sub)); });
    remains.forEach(r => r.visible = sub > 0.01);
    const front = lerp(-1.6, 1.6, sub * (1 - drain)); const lvl = lerp(0.04, 0.2, sub * (1 - drain));
    lake.position.set(OX, lvl - 0.15, (-14 + front) / 2); lake.scale.set(1, 1, front + 14);
  }

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
