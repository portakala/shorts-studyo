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


// ---------- ground slab ----------
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-14, 30, -2.8, 0, -30, ZF, grassMat);
const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 1 });
slabBox(32, 52, -2.8, 0, -30, ZF, snowMat);
{
  const r = rng(42);
  for (let i = 0; i < 40; i++) { const x = -12 + r() * 40, z = -2.8 - r() * 16; tree(x, z, 0.8 + r() * 0.7, i + 5); }
  for (let i = 0; i < 20; i++) { const x = -8 + r() * 30, z = -0.8 - r() * 5; if (Math.abs(x) < 2.5) continue; rock(x, 0.05, z, 0.12 + r() * 0.25, 0x8a857c, i + 90); }
  // mountains for the Alps scene
  for (let i = 0; i < 7; i++) { const h = 4 + r() * 4; const m = mesh(new THREE.ConeGeometry(2.5 + r() * 1.5, h, 6), mat(0x8b93a3)); add(scene, m, 34 + i * 2.6, h / 2 - 0.2, -9 - r() * 5); const cap = mesh(new THREE.ConeGeometry((2.5) * 0.42, h * 0.4, 6), mat(0xffffff)); add(scene, cap, m.position.x, h - 0.2 - h * 0.2 + 0.02, m.position.z); }
}

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
const otzi = new Char({ skin: 0xd6a27a, shirt: 0x6e5a3c, pants: 0x5a4a34, hair: 0x3a2a1c, shoe: 0x3b2a1c, belt: 0x2e2216 });

// ---------- poses ----------
const KN = { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55 };
Object.assign(P, {
  hug: { la: [-0.9, -0.55], le: -1.9, ra: [-0.9, -0.55], re: -1.9, sp: 0.12, hdx: 0.1, mouth: 'frown' },
  rub: { ...KN, la: [-0.85, -0.15], le: -0.7, ra: [-0.85, -0.15], re: -0.7, sp: 0.3, hdx: 0.35 },
  drill: { ...KN, la: [-0.75, -0.32], le: -0.75, ra: [-0.75, -0.32], re: -0.75, sp: 0.38, hdx: 0.45 },
  bow: { ...KN, la: [-0.8, -0.25], le: -0.9, ra: [-0.6, 0.15], re: -0.9, sp: 0.38, hdx: 0.45 },
  blow: { ...KN, la: [-0.5, 0.1], le: -0.4, ra: [-0.5, 0.1], re: -0.4, sp: 0.75, hdx: 0.35, hy: -0.42, mouth: 'o' },
  look: { ...KN, la: [-0.6, -0.2], le: -1.2, ra: [-0.6, -0.2], re: -1.2, sp: 0.2, hdx: 0.2, mouth: 'frown' },
  sitWarm: { hy: -0.62, ll: -1.35, lk: 1.0, rl: -1.35, rk: 1.0, la: [-0.9, 0.0], ra: [-0.9, 0.0], le: -0.5, re: -0.5, sp: -0.05, hdx: -0.05, mouth: 'smile' },
});

// ---------- camp layout ----------
const HP = V(0, 0, 0.9), HRY = Math.PI / 2; // hero kneels facing +x
function handsMid(pose) { hero.root.position.copy(HP); hero.root.rotation.y = HRY; hero.pose(pose, 0); hero.root.updateMatrixWorld(true); return hero.handWorld(0).add(hero.handWorld(1)).multiplyScalar(0.5); }
const DM = handsMid(P.drill);
const BASE = V(DM.x, 0.07, DM.z); // spindle tip point on board
const board = mesh(new THREE.BoxGeometry(0.16, 0.05, 0.7), mat(0xb48a58)); add(scene, board, BASE.x, 0.025, BASE.z - 0.1);
const notch = mesh(new THREE.CylinderGeometry(0.0, 0.05, 0.051, 3), mat(0x2a1c10)); notch.rotation.y = Math.PI / 2; add(scene, notch, BASE.x + 0.06, 0.026, BASE.z); notch.visible = false;
const leafM = mat(0x6f8a3a); const leaf = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.008, 8), leafM); add(scene, leaf, BASE.x + 0.15, 0.004, BASE.z);
const pileM = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 1, flatShading: true, emissive: 0xff4a10, emissiveIntensity: 0 });
const pile = mesh(new THREE.ConeGeometry(0.05, 0.05, 8), pileM); add(scene, pile, BASE.x + 0.11, 0.03, BASE.z); pile.visible = false;
const spindle = mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 7), mat(0xc79a62)); scene.add(spindle);
const stripe = mesh(new THREE.BoxGeometry(0.008, 0.25, 0.04), mat(0x5a3a1e), false, false); scene.add(stripe);
const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0, depthWrite: false })); scene.add(tipGlow);
const topStone = mesh(new THREE.DodecahedronGeometry(0.07, 0), mat(0x7d7870)); topStone.scale.y = 0.6; scene.add(topStone);
const bowStick = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), mat(0x7a5532)); scene.add(bowStick);
const strA = mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), mat(0xe8dcc0), false, false); scene.add(strA);
const strB = strA.clone(); scene.add(strB);
const stickA = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 6), mat(0x7a5532)); scene.add(stickA);
const stickB = stickA.clone(); scene.add(stickB);
function seg(o, a, b) { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, 0.5); o.scale.set(1, d.length(), 1); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.visible = true; }
const blisters = [0, 1].map(() => { const m = mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff5a5a, roughness: 0.3 }), false, false); scene.add(m); return m; });

// nest
const NEST = V(BASE.x + 0.15, 0.04, BASE.z + 0.42);
const nest = new THREE.Group(); scene.add(nest);
{ const r = rng(19); const cols = [0xd8c070, 0xc9a85a, 0xe5d08a, 0x9a7a48]; for (let i = 0; i < 34; i++) { const s = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18 + r() * 0.08, 3), mat(cols[i % 4]), true, true); const a = r() * 6.28, rr = 0.06 + r() * 0.06; s.position.set(Math.cos(a) * rr, 0.02 + r() * 0.05, Math.sin(a) * rr); s.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.5, a + Math.PI / 2 + (r() - 0.5) * 0.6, 0); nest.add(s); } }
nest.position.copy(NEST);
const ember = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff5010, emissiveIntensity: 2 })); scene.add(ember);
const logs = new THREE.Group(); scene.add(logs);
for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 6), mat(0x5a3a1e)); l.position.set(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12); l.lookAt(0, 0.5, 0); l.rotateX(Math.PI / 2); logs.add(l); }
for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const rk = mesh(new THREE.DodecahedronGeometry(0.08, 0), mat(0x6f6a62)); rk.scale.y = 0.7; rk.position.set(Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36); logs.add(rk); }
logs.position.set(NEST.x, 0, NEST.z);

// fire
const flames = []; { const cols = [0xff6a1a, 0xff9a2a, 0xffd25a]; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12 - i * 0.015, 0.5 - i * 0.05, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.92 })); f.userData.ph = i * 1.3; f.userData.off = V((i % 3 - 1) * 0.07, 0, ((i * 7) % 3 - 1) * 0.06); scene.add(f); flames.push(f); } }
const fireLight = new THREE.PointLight(0xff8a3a, 0, 7, 1.6); scene.add(fireLight);
function updFire(t, on, c, size) {
  fireLight.position.set(c.x, c.y + 0.5, c.z + 0.3);
  flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 11 + f.userData.ph) + 0.12 * Math.sin(t * 23 + i); f.visible = on > 0.01; const s = on * size; f.scale.set(s, k * s, s); f.position.set(c.x + f.userData.off.x * size, c.y + (0.25 - i * 0.02) * k * s, c.z + f.userData.off.z * size); f.rotation.y = t * 2 + i; });
  fireLight.intensity = on * (2.6 + 0.6 * Math.sin(t * 13) + 0.3 * Math.sin(t * 29)) * Math.min(1.4, size + 0.3);
}

// particles
const smoke = puffs(12, 0x9a9a9a);
const breath = puffs(4, 0xffffff);
const dusts = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.008 + (i % 3) * 0.003, 5, 4), new THREE.MeshStandardMaterial({ color: 0x2a1a10, emissive: 0xff5a10, emissiveIntensity: 0 })); scene.add(m); return m; });
const heatArrows = arrows(6, 0xff5a1a, 0.3);
const inArrows = arrows(4, 0xffa030, 0.28);
const airArrows = arrows(3, 0x8fd8ff, 0.3);
const downArrow = arrow(0xffffff, 0.35);
const ringBg = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0, depthTest: false })); ringBg.renderOrder = 30; scene.add(ringBg);

// ---------- Ötzi scene ----------
const OX = 42;
const pouch = mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), mat(0x8a6a44)); scene.add(pouch);
const fungus = new THREE.Group(); scene.add(fungus);
{ const cap = mesh(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x8a6a4a)); cap.scale.y = 0.5; fungus.add(cap); const band = mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 20), mat(0xd8c8a8)); band.rotation.x = Math.PI / 2; band.position.y = 0.01; fungus.add(band); const bark = mesh(new THREE.BoxGeometry(0.5, 0.06, 0.08), mat(0x5a3a1e)); bark.position.set(0, -0.03, -0.18); fungus.add(bark); const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.85 })); disc.position.set(0, 0.0, -0.25); fungus.add(disc); }
const snowFlakes = []; { const r = rng(4); for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.015, 4, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.userData = { x: OX - 2 + r() * 4, z: -0.5 + r() * 2.5, ph: r() * 4, sp: 0.3 + r() * 0.3 }; scene.add(m); snowFlakes.push(m); } }

// ---------- looks ----------
const SKY_NIGHT = gradTex('#0e1530', '#2b2f5a', '#5a4a6a');
const SKY_ICE = gradTex('#7f9cc4', '#c8d8ea', '#eef3f8');
function setLook(mode) {
  if (mode === 'dusk') { scene.background = SKY_DUSK; scene.fog.color.set(0xd9a08a); scene.fog.near = 12; scene.fog.far = 45; hemi.color.set(0xa8acd8); hemi.groundColor.set(0x4a3020); hemi.intensity = 1.0; sun.color.set(0xffa060); sun.intensity = 1.8; renderer.toneMappingExposure = 1.05; }
  if (mode === 'night') { scene.background = SKY_NIGHT; scene.fog.color.set(0x2b2f5a); scene.fog.near = 10; scene.fog.far = 35; hemi.color.set(0x7a86c8); hemi.groundColor.set(0x2a2018); hemi.intensity = 0.7; sun.color.set(0x8a9ad8); sun.intensity = 0.6; renderer.toneMappingExposure = 1.1; }
  if (mode === 'ice') { scene.background = SKY_ICE; scene.fog.color.set(0xdfe8f2); scene.fog.near = 14; scene.fog.far = 40; hemi.color.set(0xeef4ff); hemi.groundColor.set(0x8a96a8); hemi.intensity = 1.3; sun.color.set(0xffffff); sun.intensity = 2.2; renderer.toneMappingExposure = 1.0; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 76.6;
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    iki: w('iki'), isi: w('ısı', 9), sen: w('sen', 11), surt: w('sürtünme'), ama1: w('ama', 22), tah: w('tahtanın'), cent: w('çentik'), kiz: w('kızarır'), koz: w('köz', 33),
    ama2: w('ama', 34.5), bir: w('bir', 38), ipi: w('ipi'), ust: w('üstten'), cub: w('çubuk', 45), kozB: w('köz', 48), koy: w('koyarsın', 52), ve: w('ve', 54), ufl: w('üflersin'), hava: w('hava', 55), ot: w('ot', 57), tut: w('tüter'), alev: w('alev', 58),
    bin: w('binlerce'), kav: w('kav', 65), son: w('sen', 68), sic: w('sıcaksın'),
  });
  const bx = BASE.x, bz = BASE.z;
  SHOTS = [
    [0, T.iki, V(-0.4, 1.5, 6.0), V(-0.45, 0.9, 0.9), V(-0.1, 1.3, 4.8), V(0.0, 0.9, 0.9), 42, 'dusk'],
    [T.iki, T.isi, V(0.9, 1.1, 3.4), V(0.4, 0.6, 0.9), V(0.75, 1.0, 2.8), V(0.4, 0.55, 0.9), 42, 'dusk'],
    [T.isi, T.sen, V(0.7, 1.0, 3.4), V(0.35, 0.68, 0.9), V(0.65, 0.95, 3.1), V(0.35, 0.68, 0.9), 42, 'dusk'],
    [T.sen, T.surt, V(0.9, 1.0, 3.6), V(0.3, 0.6, 0.9), V(0.7, 0.9, 3.0), V(0.3, 0.55, 0.9), 42, 'dusk'],
    [T.surt, T.ama1, V(bx, 0.22, bz + 0.85), V(bx, 0.12, bz), V(bx, 0.18, bz + 0.65), V(bx, 0.1, bz), 42, 'dusk'],
    [T.ama1, T.tah, V(bx + 0.1, 0.2, bz + 0.8), V(bx + 0.05, 0.06, bz), V(bx + 0.1, 0.18, bz + 0.7), V(bx + 0.05, 0.05, bz), 42, 'dusk'],
    [T.tah, T.ama2, V(bx + 0.2, 0.3, bz + 0.75), V(bx + 0.08, 0.04, bz), V(bx + 0.16, 0.2, bz + 0.5), V(bx + 0.1, 0.04, bz), 42, 'dusk'],
    [T.ama2, T.bir, V(0.6, 1.1, 3.3), V(0.3, 0.85, 0.9), V(0.55, 1.05, 3.0), V(0.3, 0.82, 0.9), 42, 'dusk'],
    [T.bir, T.kozB, V(0.75, 1.2, 4.1), V(0.45, 0.68, 0.9), V(0.7, 1.1, 3.6), V(0.45, 0.65, 0.9), 42, 'dusk'],
    [T.kozB, T.ve, V(bx + 0.25, 0.4, bz + 1.15), V(bx + 0.15, 0.05, bz + 0.25), V(bx + 0.2, 0.32, bz + 0.95), V(bx + 0.15, 0.05, bz + 0.3), 42, 'dusk'],
    [T.ve, T.bin, V(1.0, 1.1, 4.3), V(0.35, 0.6, 1.1), V(0.9, 1.0, 3.9), V(0.35, 0.58, 1.15), 42, 'dusk'],
    [T.bin, T.son, V(OX, 1.4, 5.0), V(OX, 1.1, 0.5), V(OX, 1.3, 4.2), V(OX, 1.15, 0.5), 42, 'ice'],
    [T.son, DUR, V(0.4, 1.15, 4.6), V(0.0, 0.6, 1.0), V(0.6, 1.6, 5.8), V(0.15, 0.6, 1.0), 42, 'night'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }
function placeArrow(a, pos, dirAngle, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.rotation.set(0, 0, dirAngle); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }

function hideAll() {
  [spindle, stripe, tipGlow, topStone, bowStick, strA, strB, stickA, stickB, ember, logs, pouch, fungus, ringBg, downArrow, ...blisters].forEach(o => o.visible = false);
  [...heatArrows, ...inArrows, ...airArrows].forEach(a => a.visible = false);
  [...smoke, ...breath].forEach(s => s.visible = false); dusts.forEach(d => d.visible = false); snowFlakes.forEach(s => s.visible = false);
  otzi.root.visible = false; hero.root.visible = true;
}

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();
  const bx = BASE.x, bz = BASE.z;

  // ---- hero
  let pose = P.stand, pos = HP.clone(), ry = HRY, spin = 0;
  if (t < T.iki) {
    const wk = clamp(t / 2.2); pos.set(lerp(-0.9, 0, wk), 0, 0.9);
    pose = wk < 1 ? mixPose(walkPose(t * 8.5), P.hug, 0.5) : mixPose(P.hug, P.hug, 1); ry = wk < 1 ? HRY : lerp(HRY, 0.4, ss(2.2, 2.8, t));
    pose = Object.assign({}, pose, { sz: Math.sin(t * 40) * 0.02 * (wk >= 1 ? 1 : 0) });
  } else if (t < T.sen) {
    const r = Math.sin((t - T.iki) * 12) * (t < T.isi + 0.5 ? 1 : 0.2);
    pose = mixPose(P.rub, { ...P.rub, ra: [-1.15, -0.15], la: [-0.55, -0.15] }, 0.5 + 0.5 * r);
    if (t > T.isi) pose.mouth = 'flat';
  } else if (t < T.bir) {
    const slow = t > T.ama2 ? 1 - 0.75 * ss(T.ama2 + 1, T.bir, t) : 1;
    const r = Math.sin((t - T.sen) * 14 * slow);
    pose = mixPose(P.drill, { ...P.drill, la: [-0.95, -0.32], ra: [-0.55, -0.32] }, 0.5 + 0.5 * r);
    if (t > T.ama2) pose.mouth = 'frown';
    spin = (t - T.sen) * 18 * slow;
  } else if (t < T.kozB) {
    const ph = ss(T.bir, T.bir + 0.6, t); const go = t > T.ipi + 0.3 ? 1 : 0; const fast = t > T.cub ? 1.7 : 1;
    const r = Math.sin((t - T.bir) * 7 * fast) * go;
    pose = mixPose(P.stand, mixPose(P.bow, { ...P.bow, ra: [-0.95, 0.15], re: -0.4 }, 0.5 + 0.5 * r), ph);
    if (t > T.cub) pose.mouth = 'smile';
    spin = (t - T.bir) * 30 * fast * go;
  } else if (t < T.ve) {
    pose = mixPose(P.drill, P.look, ss(T.kozB, T.kozB + 0.5, t)); pose.mouth = 'o';
  } else if (t < T.bin) {
    pose = mixPose(P.look, P.blow, ss(T.ve, T.ve + 0.5, t)); if (t > T.alev + 0.3) { pose = mixPose(P.blow, { ...P.look, mouth: 'smile', sp: 0.1, hdx: 0.1 }, ss(T.alev + 0.3, T.alev + 0.9, t)); }
    pose.sp += Math.sin(t * 3) * 0.03;
  } else if (t < T.son) {
    hero.root.visible = false;
  } else {
    pos.set(-0.35, 0, 0.9); ry = HRY - 0.2; pose = P.sitWarm;
  }
  if (hero.root.visible) { hero.root.position.copy(pos); hero.root.rotation.y = ry; hero.pose(pose, t); hero.root.updateMatrixWorld(true); }

  // ---- breath (cold)
  if (si === 0 || si === 12) { const hd = V(0, 0, 0); hero.head.getWorldPosition(hd); breath.forEach((b, i) => { const ph = (t * 0.6 + i / 4) % 1; const on = si === 0 ? 1 : (1 - ss(T.son, T.son + 2, t)) * 0; b.visible = on > 0; const fwd = V(Math.sin(ry), 0, Math.cos(ry)); b.position.copy(hd).add(V(0, 0.15, 0)).addScaledVector(fwd, 0.25 + ph * 0.3); b.position.y += ph * 0.15; b.scale.setScalar(0.08 + ph * 0.18); b.material.opacity = 0.6 * Math.sin(ph * Math.PI) * on; }); }

  // ---- rubbing sticks
  if (si >= 1 && si <= 2) {
    const l = hero.handWorld(0), r = hero.handWorld(1);
    seg(stickA, l.clone().add(V(-0.05, -0.02, -0.15)), l.clone().add(V(0.12, 0.03, 0.25)));
    seg(stickB, r.clone().add(V(-0.1, 0.0, 0.2)), r.clone().add(V(0.18, 0.04, -0.2)));
    if (si === 2) {
      const c = l.clone().add(r).multiplyScalar(0.5);
      heatArrows.forEach((a, i) => { const ang = i / 6 * Math.PI * 2; const ph = ((t - T.isi) * 0.6 + i * 0.13) % 1; const p = c.clone().add(V(Math.cos(ang) * (0.06 + ph * 0.25), Math.sin(ang) * (0.06 + ph * 0.25), 0.05)); placeArrow(a, p, ang - Math.PI / 2, (1 - ph) * ss(T.isi, T.isi + 0.3, t), 0.7); });
    }
  }

  // ---- spindle (hand drill / bow drill)
  let top = null;
  if (si >= 3 && si <= 6) top = hero.handWorld(0).add(hero.handWorld(1)).multiplyScalar(0.5).add(V(0, 0.12, 0));
  if (si >= 4 && si <= 6) top = V(bx, 0.7, bz);
  if (si === 7) top = hero.handWorld(0).add(hero.handWorld(1)).multiplyScalar(0.5).add(V(0, 0.12, 0));
  if (si === 8) { const l = hero.handWorld(0); top = V(bx, Math.max(0.35, l.y - 0.05), bz); }
  if (si === 9) top = V(bx, 0.7, bz);
  if (top) {
    seg(spindle, BASE.clone(), top);
    const ang = spin; stripe.visible = true; stripe.position.set(bx + Math.cos(ang) * 0.019, 0.25, bz + Math.sin(ang) * 0.019); stripe.rotation.y = -ang; stripe.visible = Math.sin(ang) > -0.2 && si !== 9;
    if (si === 7) blisters.forEach((b, i) => { b.visible = true; b.position.copy(hero.handWorld(i)).add(V(0.03, 0.03, i ? 0.04 : -0.04)); b.scale.setScalar(pop(t, T.ama2 + 0.4 + i * 0.25, 0.4)); });
  }
  if (si === 8) {
    topStone.visible = true; topStone.position.copy(top).add(V(0, 0.03, 0));
    const r = hero.handWorld(1); const by = r.y - 0.03;
    const ends = [V(r.x - 0.05, by, bz + 0.14), V(r.x + 0.85, by, bz + 0.14)]; const mid = V(bx, by, bz);
    const show = t > T.bir + 0.6; if (show) { seg(bowStick, ends[0], ends[1]); seg(strA, ends[0], mid.clone().add(V(0, 0, 0.02))); seg(strB, ends[1], mid.clone().add(V(0, 0, -0.02))); }
    if (t > T.ust) { const a = ss(T.ust, T.ust + 0.3, t) * (1 - ss(T.cub, T.cub + 0.3, t)); placeArrow(downArrow, top.clone().add(V(0, 0.5 - ((t * 0.5) % 0.15), 0.05)), Math.PI, a, 0.9); }
  }

  // ---- tip glow, smoke, dust
  const heatK = si === 3 ? ss(T.sen + 2, T.surt, t) * 0.4 : (si >= 4 && si <= 6) ? 1 : si === 8 ? ss(T.cub - 1, T.cub + 1, t) : 0;
  if (heatK > 0) {
    tipGlow.visible = true; tipGlow.position.copy(BASE).add(V(0, 0.005, 0.0)); tipGlow.material.opacity = 0.75 * heatK * (0.8 + 0.2 * Math.sin(t * 20)); tipGlow.scale.setScalar(1 + 0.3 * Math.sin(t * 13));
    const sm = si === 4 ? ss(T.surt + 2.5, T.surt + 3.2, t) : (si >= 5 ? 1 : heatK);
    smoke.forEach((s, i) => { const ph = (t * 0.45 + i / smoke.length) % 1; s.visible = sm > 0.02; s.position.set(bx + 0.05 + Math.sin(t * 1.3 + i) * 0.04 + ph * 0.1, 0.06 + ph * 0.6, bz + 0.03); s.scale.setScalar(0.04 + ph * 0.2); s.material.opacity = 0.55 * sm * Math.sin(ph * Math.PI); });
  }
  if (si === 4) inArrows.forEach((a, i) => { const ang = Math.PI * (0.15 + i * 0.233); const ph = ((t - T.surt) * 0.7 + i * 0.25) % 1; const d = 0.28 - ph * 0.18; placeArrow(a, BASE.clone().add(V(Math.cos(ang) * d * 0.7, Math.sin(ang) * d * 0.7, 0.08)), ang + Math.PI / 2, ss(T.surt, T.surt + 0.4, t) * (1 - ph * 0.6), 0.3); });
  // scattering dust (si 5) / collecting dust (si 6)
  if (si === 5 || si === 6) {
    dusts.forEach((d, i) => {
      const r = rng(i * 13 + 7); const vx = (r() - 0.5) * 0.7, vz = (r() - 0.5) * 0.4 + 0.15, vy = 0.2 + r() * 0.3;
      const ph = ((t - S[0]) * 0.8 + i / dusts.length) % 1; const dt = ph * 0.9;
      d.visible = true;
      if (si === 5) { d.position.set(bx + vx * dt, Math.max(0.006, 0.06 + vy * dt - 1.2 * dt * dt), bz + vz * dt); d.material.emissiveIntensity = 2 * Math.max(0, 1 - ph * 2.2); }
      else { const p = ph; d.position.set(lerp(bx + 0.02, bx + 0.11, p), lerp(0.06, 0.035, p), bz + (r() - 0.5) * 0.03); d.material.emissiveIntensity = 1.6; d.visible = t > T.cent; }
    });
  }
  // notch + pile
  notch.visible = t > T.cent && t < T.son;
  notch.scale.setScalar(t < T.cent + 0.4 ? Math.max(0.01, pop(t, T.cent, 0.4)) : 1);
  const pileK = clamp((t - T.cent - 0.6) / 3.0);
  pile.visible = t > T.cent + 0.6 && t < T.kozB + 1;
  pile.scale.setScalar(0.4 + 0.6 * pileK); pileM.emissiveIntensity = ss(T.kiz, T.koz, t) * (1.4 + 0.4 * Math.sin(t * 6));
  if (si === 6 && t > T.koz) { ringBg.visible = true; ringBg.position.set(bx + 0.11, 0.05, bz + 0.03); ringBg.scale.setScalar(0.4 * pop(t, T.koz, 0.4)); ringBg.material.opacity = 0.9; }
  if (si === 8 || si === 7) { pile.visible = true; pile.scale.setScalar(1); pileM.emissiveIntensity = 1.5 + 0.4 * Math.sin(t * 6); }

  // ---- ember to nest
  const fireC = V(NEST.x, 0.05, NEST.z);
  if (si === 9) {
    pile.visible = t < T.koy; pileM.emissiveIntensity = 1.6;
    const mv = ss(T.koy - 0.4, T.koy + 0.4, t); ember.visible = true;
    const a = V(bx + 0.11, 0.05, bz), b = fireC.clone().add(V(0, 0.03, 0)); ember.position.copy(a).lerp(b, mv); ember.position.y += Math.sin(mv * Math.PI) * 0.12; ember.material.emissiveIntensity = 1.6 + 0.6 * Math.sin(t * 8);
    if (t > T.kozB + 0.3 && t < T.koy - 0.5) { ringBg.visible = true; ringBg.position.copy(ember.position); ringBg.scale.setScalar(0.25 * pop(t, T.kozB + 0.3, 0.4) * (1 + 0.1 * Math.sin(t * 8))); ringBg.material.opacity = 0.8; }
  }
  let fireOn = 0, fsize = 0.5;
  if (si === 10) {
    ember.visible = true; ember.position.copy(fireC).add(V(0, 0.03, 0)); ember.material.emissiveIntensity = 1.5 + 1.5 * ss(T.hava, T.ot, t) + Math.sin(t * 9) * 0.5;
    if (t > T.ufl) { const hd = V(0, 0, 0); hero.head.getWorldPosition(hd); airArrows.forEach((a, i) => { const ph = ((t - T.ufl) * 1.2 + i / 3) % 1; const p = hd.clone().lerp(fireC.clone().add(V(0, 0.08, 0)), 0.25 + ph * 0.55); p.z += (i - 1) * 0.05; const d = fireC.clone().sub(hd); placeArrow(a, p, Math.atan2(-d.x, d.y) , (1 - ss(T.alev, T.alev + 0.4, t)) * ss(T.ufl, T.ufl + 0.3, t), 0.6); }); }
    const sm = ss(T.tut - 0.2, T.tut + 0.3, t) * (1 - ss(T.alev + 0.5, T.alev + 1.5, t) * 0.5);
    smoke.forEach((s, i) => { const ph = (t * 0.5 + i / smoke.length) % 1; s.visible = sm > 0.02; s.position.set(fireC.x + Math.sin(t + i) * 0.05, 0.08 + ph * 0.9, fireC.z); s.scale.setScalar(0.06 + ph * 0.3); s.material.opacity = 0.6 * sm * Math.sin(ph * Math.PI); });
    fireOn = ss(T.alev - 0.1, T.alev + 0.4, t); fsize = 0.55;
  }
  if (si === 12) { logs.visible = true; nest.visible = true; fireOn = 1; fsize = 1.1; }
  nest.visible = t > T.kozB - 0.5 && si !== 11;
  updFire(t, fireOn, fireC, fsize);

  // ---- Ötzi
  if (si === 11) {
    otzi.root.visible = true; otzi.root.position.set(OX - 0.25, 0, 0.6); otzi.root.rotation.y = 0.25;
    otzi.pose({ ...P.stand, la: [0, 0.12], le: -0.3, ra: [-0.3, 0.12], re: -0.9, hdx: 0.05, mouth: 'flat' }, t); otzi.root.updateMatrixWorld(true);
    otzi.skin.color.copy(otzi.skinBase).lerp(new THREE.Color(0xbfd8ee), 0.35);
    pouch.visible = true; const hp = V(0, 0, 0); otzi.hips.getWorldPosition(hp); pouch.position.copy(hp).add(V(0.22, 0.0, 0.15)); pouch.rotation.y = 0.25;
    const a = pop(t, T.kav - 0.1, 0.45); fungus.visible = a > 0; fungus.position.set(OX + 0.55, 1.85 + Math.sin(t * 2) * 0.02, 0.8); fungus.scale.setScalar(Math.max(0.001, a)); fungus.lookAt(camP); fungus.rotateX(0.5);
    snowFlakes.forEach(s => { const u = s.userData; s.visible = true; s.position.set(u.x + Math.sin(t + u.ph) * 0.2, 3 - ((t * u.sp + u.ph) % 3), u.z); });
  }

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 5, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(2.5, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
window.dbg = (t) => { update(t); return JSON.stringify({ cam: camera.position.toArray(), hero: hero.root.position.toArray(), base: BASE.toArray(), hands: [hero.handWorld(0).toArray(), hero.handWorld(1).toArray()] }); };
