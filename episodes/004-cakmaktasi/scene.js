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


// ================= EPISODE 004: çakmaktaşı =================
const ZF = 2.0;
function slabBox(x0, x1, y0, y1, z0, z1, topMat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const front = new THREE.MeshStandardMaterial({ map: dirtTex(w / 2.2, h / 2.2), roughness: 1 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [dirtSide, dirtSide, topMat, dirtSide, front, dirtSide], false, true);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
slabBox(-14, 52, -2.8, 0, -30, ZF, grassMat);
{
  const r = rng(42);
  for (let i = 0; i < 46; i++) { const x = -12 + r() * 60, z = -3.5 - r() * 16; if (x > 30) continue; tree(x, z, 0.8 + r() * 0.7, i + 5); }
  for (let i = 0; i < 14; i++) { const x = -6 + r() * 10, z = -1.2 - r() * 3; rock(x, 0.05, z, 0.08 + r() * 0.15, 0x8a857c, i + 90); }
}
tree(-3.6, -0.6, 1.2, 77); tree(4.6, -1.0, 1.1, 78);

const hero = new Char({ skin: 0xe2ab7c, shirt: 0x9a6a3a, pants: 0x5b4632, hair: 0x2b1b12, shoe: 0x3b2a1c, belt: 0x4a3220, band: 0xc8462c, bareArms: true });
Object.assign(P, {
  lift: { la: [-2.9, 0.15], le: -0.35, ra: [-2.9, 0.15], re: -0.35, hdx: -0.15, sp: -0.05, mouth: 'flat' },
  throwD: { la: [-1.0, 0.1], le: -0.2, ra: [-1.0, 0.1], re: -0.2, sp: 0.3, hdx: 0.35, mouth: 'o' },
  kneelHold: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.9, 0.05], ra: [-0.9, 0.05], le: -0.7, re: -0.7, sp: 0.25, hdx: 0.35 },
  kneelRaise: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.9, 0.05], le: -0.7, ra: [-2.4, 0.3], re: -1.2, sp: 0.15, hdx: 0.3 },
  kneelCut: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.8, 0.0], le: -0.6, ra: [-1.0, -0.1], re: -0.5, sp: 0.35, hdx: 0.4 },
  kneelShrug: { hy: -0.36, ll: -1.5, lk: 1.5, rl: 0.05, rk: 1.55, la: [-0.25, 0.75], le: -1.3, ra: [-0.25, 0.75], re: -1.3, hdz: 0.18, mouth: 'frown' },
});

// ---------- animal (av) ----------
const ANI = new THREE.Group(); scene.add(ANI);
{
  const fur = mat(0xa0703e), dark = mat(0x5a3a1e), belly = mat(0xd8b88a);
  const b = mesh(new THREE.IcosahedronGeometry(1, 1), fur); b.scale.set(0.55, 0.27, 0.3); add(ANI, b, 0, 0.28, 0);
  const bl = mesh(new THREE.IcosahedronGeometry(1, 1), belly); bl.scale.set(0.45, 0.18, 0.26); add(ANI, bl, 0, 0.2, 0.08);
  const nk = mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 6), fur); nk.rotation.z = -1.1; add(ANI, nk, 0.55, 0.3, 0);
  const hd = mesh(new THREE.IcosahedronGeometry(0.13, 1), fur); hd.scale.set(1.3, 0.9, 0.9); add(ANI, hd, 0.75, 0.26, 0.02);
  const sn = mesh(new THREE.ConeGeometry(0.07, 0.16, 6), dark); sn.rotation.z = -Math.PI / 2; add(ANI, sn, 0.93, 0.23, 0.02);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.04, 0.12, 5), fur); e.rotation.set(s * 0.5, 0, 0.6); add(ANI, e, 0.68, 0.38, s * 0.07);
    const ey = mesh(new THREE.BoxGeometry(0.035, 0.008, 0.01), dark, false, false); add(ANI, ey, 0.82, 0.29, 0.11 * (s > 0 ? 1 : -1)); }
  for (const [x, zz] of [[-0.35, 0.2], [-0.25, 0.28], [0.3, 0.22], [0.4, 0.3]]) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.45, 5), fur); l.rotation.set(Math.PI / 2 - 0.2, 0, 0.3); add(ANI, l, x, 0.1, zz + 0.12); const h = mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), dark); add(ANI, h, x + 0.06, 0.06, zz + 0.34); }
  const tl = mesh(new THREE.ConeGeometry(0.05, 0.12, 5), belly); tl.rotation.z = Math.PI / 2 + 0.4; add(ANI, tl, -0.58, 0.36, 0);
}
ANI.position.set(-1.45, 0, 0.75); ANI.scale.setScalar(0.72);
const cutLine = mesh(new THREE.BoxGeometry(1, 0.012, 0.03), mat(0x7a2a22), false, false); scene.add(cutLine);
const ANI_TOP = V(-1.45, 0.405, 0.75);

// ---------- work spot ----------
const flintMat = new THREE.MeshStandardMaterial({ color: 0x46506a, roughness: 0.22, metalness: 0.15, flatShading: true, transparent: true, opacity: 1 });
const flakeMat = new THREE.MeshStandardMaterial({ color: 0x6a7590, roughness: 0.2, metalness: 0.15, flatShading: true });
const anvil = mesh(new THREE.DodecahedronGeometry(1, 0), mat(0x8d877d)); anvil.scale.set(0.38, 0.16, 0.32); add(scene, anvil, 0, 0.11, 0.45);
const C0 = V(0, 0.255, 0.45);
const PROF = [[-0.2, 0], [0.02, 0], [0.14, 0.17], [-0.18, 0.17]]; // acute edge at (0.14,0.17)
const E = V(0.14, 0.17, 0), B = V(0.02, 0, 0);
const core = new THREE.Group(); scene.add(core);
{
  const sh = new THREE.Shape(); PROF.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }); g.translate(0, 0, -0.11);
  core.add(mesh(g, flintMat));
  const cortex = mesh(new THREE.IcosahedronGeometry(1, 0), mat(0xd9d2bd)); cortex.scale.set(0.12, 0.1, 0.13); add(core, cortex, -0.17, 0.08, 0);
}
core.position.copy(C0);
const faceDir = B.clone().sub(E).normalize(); const faceN = V(-faceDir.y, faceDir.x, 0).multiplyScalar(-1); // outward
// flake on face
function flakeGeo(L, Wd, th) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.5, Wd * 0.75, L, 0.002); sh.quadraticCurveTo(L * 0.5, -Wd * 0.75, 0, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); g.translate(0, 0, -th / 2); return g; }
const coreFlake = mesh(flakeGeo(0.15, 0.13, 0.018), flakeMat); scene.add(coreFlake);
const scar = mesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshStandardMaterial({ color: 0x1e232d, roughness: 0.15, metalness: 0.2 }), false, false); scene.add(scar);
// blade (the knife) : edge along local x at y=0
const blade = new THREE.Group(); scene.add(blade);
{ const sh = new THREE.Shape(); sh.moveTo(-0.08, 0); sh.lineTo(0.085, 0); sh.quadraticCurveTo(0.07, 0.035, 0.01, 0.055); sh.quadraticCurveTo(-0.06, 0.05, -0.08, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false }); g.translate(0, 0, -0.007); blade.add(mesh(g, flakeMat)); }
const notches = Array.from({ length: 5 }, (_, i) => { const m = mesh(new THREE.SphereGeometry(0.008, 6, 4), mat(0x15181e), false, false); add(blade, m, -0.06 + i * 0.03, 0.004, 0.008); return m; });
const scallops = Array.from({ length: 9 }, (_, i) => { const m = mesh(new THREE.CircleGeometry(0.009, 8, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x232833, roughness: 0.3, side: THREE.DoubleSide }), false, false); add(blade, m, -0.07 + i * 0.0185, 0.001, 0.0075); return m; });
const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.004, 0.018), new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, opacity: 0.9, depthTest: false })); edgeGlow.renderOrder = 22; blade.add(edgeGlow); edgeGlow.position.set(0.002, 0, 0);
const bone = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), mat(0xeee6d2)); bone.rotation.z = Math.PI / 2; add(scene, bone, 0, 0.3, 0.5);
for (const s of [-1, 1]) { const k = mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xeee6d2)); k.position.set(s * 0.25, 0, 0); k.scale.set(0.8, 1, 1); bone.add(k); k.position.set(0, s * 0.25, 0); }

// hand prop (fist + forearm) holding things in closeups
function handProp(child) { const g = new THREE.Group(); const sk = hero.skin; const f = mesh(new THREE.SphereGeometry(0.06, 10, 8), sk); f.scale.set(1, 0.85, 1.1); g.add(f); const fa = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.45, 8), sk); fa.position.y = 0.25; g.add(fa); if (child) g.add(child); scene.add(g); return g; }
const hammerA = mesh(new THREE.DodecahedronGeometry(0.075, 1), mat(0xa39b8c)); hammerA.scale.set(1, 0.85, 0.9);
const hamProp = handProp(hammerA); hammerA.position.set(0, -0.08, 0);
const pebble = mesh(new THREE.DodecahedronGeometry(0.03, 1), mat(0xb8a98f));
const tapProp = handProp(pebble); pebble.position.set(0, -0.05, 0);
const holdProp = handProp(null);
const heldHammer = mesh(new THREE.DodecahedronGeometry(0.06, 1), mat(0xa39b8c)); scene.add(heldHammer);

// river stone & boulder
const boulder = mesh(new THREE.DodecahedronGeometry(0.42, 0), mat(0x7f7a72)); boulder.scale.y = 0.6; add(scene, boulder, 1.4, 0.18, 0.35);
const BTOP = V(1.4, 0.43, 0.35);
const riverStone = mesh(new THREE.IcosahedronGeometry(0.11, 1), mat(0x9c8f7c)); riverStone.scale.y = 0.8; scene.add(riverStone);
const crumbs = Array.from({ length: 9 }, (_, i) => { const m = mesh(new THREE.IcosahedronGeometry(0.03 + (i % 3) * 0.012, 1), mat(0x9c8f7c)); scene.add(m); return m; });
const sandBits = Array.from({ length: 24 }, () => { const m = mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), mat(0xb3a58f), false, false); scene.add(m); return m; });
// stream
const SX = 3.2;
const water = mesh(new THREE.BoxGeometry(0.9, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0x4a90e0, roughness: 0.1, transparent: true, opacity: 0.85 }), false, true); add(scene, water, SX, 0.005, -10 + ZF);
const bank = Array.from({ length: 12 }, (_, i) => { const r = rng(i * 13 + 5); return rock(SX + (r() - 0.5) * 1.2, 0.03, -3 + r() * 4.8, 0.05 + r() * 0.07, i % 2 ? 0x8a857c : 0x9a9285, i + 300); });
const nodule = mesh(new THREE.DodecahedronGeometry(0.09, 0), flintMat); nodule.scale.set(1.2, 0.8, 1); scene.add(nodule);
const glint = puffs(1, 0xffffff)[0];
const dust = puffs(6, 0xc9bca5);

// zoom set (floating)
const ZX = 25, ZY = 20;
const zGranite = new THREE.Group(); scene.add(zGranite); zGranite.position.set(ZX - 0.75, ZY, 0);
{ const r = rng(9); const base = mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat(0xa89c8a)); zGranite.add(base);
  for (let i = 0; i < 26; i++) { const g = mesh(new THREE.BoxGeometry(0.12 + r() * 0.1, 0.08 + r() * 0.08, 0.02), mat([0x6b6158, 0xe8e0d0, 0x3e3833][i % 3]), false, false); g.position.set((r() - 0.5) * 0.75, (r() - 0.5) * 0.75, 0.455); g.rotation.z = r() * 3; zGranite.add(g); }
  for (let i = 0; i < 4; i++) { const v = mesh(new THREE.BoxGeometry(0.95, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: 0xff5a3c }), false, false); v.position.set(0, -0.3 + i * 0.2, 0.47); v.rotation.z = 0.35; zGranite.add(v); } }
const zFlint = new THREE.Group(); scene.add(zFlint); zFlint.position.set(ZX + 0.75, ZY, 0);
{ const base = mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x4a5570, roughness: 0.15, metalness: 0.2, flatShading: true })); zFlint.add(base); }
const rings = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.1 + i * 0.1, 0.01, 4, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb8c8e0, roughness: 0.2, metalness: 0.3 })); m.rotation.z = Math.PI; m.position.set(0, 0.45, 0.455); zFlint.add(m); return m; });

// guides
const gm = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false });
function bar(c, w = 0.006) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, w, w), gm(c)); m.renderOrder = 24; scene.add(m); return m; }
function barSeg(o, a, b, k = 1) { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, 0.5 * k); o.scale.set(Math.max(0.001, d.length() * k), 1, 1); o.rotation.set(0, 0, Math.atan2(d.y, d.x)); o.visible = k > 0.01; }
const gPlat = bar(0xffd23c), gFace = bar(0xffd23c), r90a = bar(0xff3b30, 0.008), r90b = bar(0xff3b30, 0.008);
const angA = Math.PI, angB = Math.atan2(faceDir.y, faceDir.x) + 2 * Math.PI; const sweep = angB - angA;
const arc = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.005, 4, 24, sweep), gm(0x3fd06a)); arc.rotation.z = angA; arc.renderOrder = 25; scene.add(arc);
const coneM = new THREE.MeshBasicMaterial({ color: 0xfff1a0, transparent: true, opacity: 0.35, depthTest: false, side: THREE.DoubleSide });
const hcone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 24, 1, true), coneM); hcone.renderOrder = 23; scene.add(hcone);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 4, 24), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.rotation.x = Math.PI / 2; scene.add(ring);
const flash = puffs(1, 0xfff4c0)[0];
const xMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), m); b.rotation.z = 0.785 * s; b.renderOrder = 25; xMark.add(b); } scene.add(xMark); }
const check = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x3fd06a, transparent: true, depthTest: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), m); a.position.set(-0.07, -0.03, 0); a.rotation.z = 0.7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.02), m); b.position.set(0.07, 0.05, 0); b.rotation.z = -0.55; a.renderOrder = b.renderOrder = 25; check.add(a, b); scene.add(check); }
const yArrows = arrows(3, 0xffd23c, 0.3);
const gArrows = arrows(3, 0x3fd06a, 0.3);
function arrow3(a, pos, dir, k, s = 1) { a.visible = k > 0.01; a.position.copy(pos); a.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); a.scale.setScalar(s * clamp(k * 1.5)); a.userData.m.opacity = 0.9 * clamp(k * 2); }
const chips = Array.from({ length: 10 }, () => { const m = mesh(new THREE.TetrahedronGeometry(0.008, 0), flakeMat, false, false); scene.add(m); return m; });
function burst(list, origin, t, t0, spread = 0.25, up = 0.6, dur = 0.7, seed = 1) {
  const u = t - t0; list.forEach((c, i) => { const r = rng(i * 31 + seed * 7 + 3); r(); const vx = (r() - 0.5) * spread * 2, vz = (r() - 0.3) * spread * 2, vy = up * (0.5 + r());
    c.visible = u > 0 && u < dur; if (!c.visible) return; c.position.set(origin.x + vx * u, Math.max(origin.y - 0.15, origin.y + vy * u - 4.9 * u * u), origin.z + vz * u); c.rotation.set(u * 9 + i, u * 7, 0); }); }

// Turkana
const KX = 40;
const desert = mesh(new THREE.BoxGeometry(18, 0.02, 14), mat(0xc9a46a), false, true); add(scene, desert, KX, 0.012, -5);
const lake = mesh(new THREE.BoxGeometry(18, 0.03, 4), new THREE.MeshStandardMaterial({ color: 0x3fa0a8, roughness: 0.15 }), false, true); add(scene, lake, KX, 0.03, -10);
const hills = [[-5, -7, 1.6], [4, -6.5, 1.2], [7, -8, 2], [-2, -8.5, 1.3]].map(([x, z, s], i) => { const m = mesh(new THREE.IcosahedronGeometry(s, 0), mat(i % 2 ? 0xa86f42 : 0xb98050)); m.scale.y = 0.45; add(scene, m, KX + x, 0, z); return m; });
const tools = [[-0.35, 0.5, 0.09], [0.1, 0.8, 0.12], [0.45, 0.45, 0.08], [-0.05, 0.2, 0.07], [0.3, 1.05, 0.06]].map(([x, z, s], i) => { const m = mesh(new THREE.DodecahedronGeometry(s, 0), mat([0x6b6256, 0x7d7264, 0x5e574e][i % 3])); m.scale.y = 0.6; const r = rng(i + 400); m.rotation.set(r(), r() * 3, r()); add(scene, m, KX + x, s * 0.5, z); return m; });
const desertTrees = [[-3, -3], [3.5, -2.5]].map(([x, z]) => { const g = new THREE.Group(); add(g, mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.4, 5), mat(0x6b4a2b)), 0, 0.7, 0); const c = mesh(new THREE.CylinderGeometry(0.9, 0.3, 0.25, 7), mat(0x6f8a3a)); add(g, c, 0, 1.45, 0); g.position.set(KX + x, 0, z); scene.add(g); return g; });

// ---------- looks ----------
const SKY_ZOOM = gradTex('#1b2030', '#22293b', '#2c3448');
const SKY_HOT = gradTex('#7fb0e0', '#e8d8b8', '#f2dfb8');
function setLook(mode) {
  if (mode === 'day') { scene.background = SKY_DAY; scene.fog.color.set(0xd8e3ee); scene.fog.near = 18; scene.fog.far = 55; hemi.intensity = 1.25; sun.intensity = 2.4; }
  if (mode === 'zoom') { scene.background = SKY_ZOOM; scene.fog.color.set(0x22293b); scene.fog.near = 30; scene.fog.far = 80; hemi.intensity = 1.5; sun.intensity = 2.6; }
  if (mode === 'hot') { scene.background = SKY_HOT; scene.fog.color.set(0xead9b8); scene.fog.near = 12; scene.fog.far = 40; hemi.intensity = 1.3; sun.intensity = 2.8; }
}

// ---------- shots ----------
let SHOTS = []; const T = {};
const DUR = 72.5;
function buildShots() {
  const w = (k, a) => WT(k, a);
  Object.assign(T, {
    ama0: w('ama'), bir1: w('bir', 5.5), car: w('çarparsın'), tas: w('taş', 7.5), kir: w('kırıkları'), kor: w('kör'), sonra: w('sonra'), parlak: w('parlak'), bul: w('bulursun'), cak: w('çakmaktaşı'),
    onun: w('onun'), damar: w('damar'), bu: w('bu', 18), cam: w('cam', 19), ist: w('istiridye'), bir2: w('bir', 22), tam: w('tam', 23), vur: w('vurursun', 23), ama: w('ama', 25), kopmaz: w('kopmaz'), catlak: w('çatlak'),
    cunku: w('çünkü'), aci: w('açısı'), doksan: w('doksan'), dar: w('dar', 34), bu2: w('bu', 35), disa: w('dışa'), vur2: w('vurursun', 36), darbe: w('darbe'), koni: w('koni'), kopar: w('kopar'),
    kenari: w('kenarı', 42), deriyi: w('deriyi'), cek: w('çekişte'), ama3: w('ama', 46), cent: w('çentiklenir'), sen: w('sen', 49), sik: w('sık'), kenar2: w('kenar', 53), sag: w('sağlamlaşır'),
    kenya: w('kenya'), uc: w('üç', 60), yani: w('yani'), sen2: w('sen', 64.5), der2: w('derisine', 65), bu3: w('bu', 68), keskin: w('keskin', 68),
  });
  SHOTS = [
    [0, T.bir1, V(-0.9, 1.5, 3.9), V(-1.35, 0.7, 0.3), V(-1.0, 1.4, 3.4), V(-1.35, 0.7, 0.3), 42, 'day'],
    [T.bir1, T.kir, V(1.5, 1.35, 3.9), V(1.4, 0.95, 0.0), V(1.5, 1.25, 3.4), V(1.4, 0.85, 0.0), 42, 'day'],
    [T.kir, T.sonra, V(1.5, 1.25, 1.75), V(1.4, 0.42, 0.35), V(1.45, 1.15, 1.55), V(1.4, 0.42, 0.35), 42, 'day'],
    [T.sonra, T.onun, V(SX + 1.0, 1.3, 3.2), V(2.75, 0.55, 0.3), V(SX + 0.7, 1.15, 2.6), V(2.75, 0.5, 0.3), 42, 'day'],
    [T.onun, T.bir2, V(ZX, ZY + 0.2, 6.2), V(ZX, ZY, 0), V(ZX + 0.2, ZY + 0.3, 5.0), V(ZX + 0.2, ZY, 0), 42, 'zoom'],
    [T.bir2, T.tam, V(0.35, 1.15, 2.7), V(0, 0.6, 0.3), V(0.3, 1.05, 2.4), V(0, 0.55, 0.3), 42, 'day'],
    [T.tam, T.cunku, V(0.3, 0.62, 1.4), V(0, 0.36, 0.45), V(0.25, 0.58, 1.25), V(0, 0.36, 0.45), 42, 'day'],
    [T.cunku, T.bu2, V(0.07, 0.43, 1.55), V(0.06, 0.36, 0.45), V(0.09, 0.41, 1.4), V(0.09, 0.35, 0.45), 42, 'day'],
    [T.bu2, T.kenari, V(0.2, 0.5, 1.5), V(0.06, 0.36, 0.45), V(0.22, 0.46, 1.35), V(0.1, 0.34, 0.45), 42, 'day'],
    [T.kenari, T.ama3, V(-1.2, 1.75, 2.8), V(-1.4, 0.5, 0.45), V(-1.25, 1.6, 2.4), V(-1.4, 0.5, 0.45), 42, 'day'],
    [T.ama3, T.sen, V(0.05, 0.5, 1.3), V(0, 0.34, 0.5), V(0.03, 0.47, 1.18), V(0, 0.34, 0.5), 42, 'day'],
    [T.sen, T.kenya, V(0.03, 0.5, 1.2), V(0, 0.38, 0.5), V(0.0, 0.47, 1.1), V(0, 0.38, 0.5), 42, 'day'],
    [T.kenya, T.sen2, V(KX, 1.8, 5.5), V(KX, 0.5, -2), V(KX + 0.1, 1.2, 2.6), V(KX + 0.05, 0.1, 0.6), 42, 'hot'],
    [T.sen2, DUR, V(-1.2, 1.6, 2.6), V(-1.4, 0.55, 0.45), V(-1.1, 1.8, 4.4), V(-1.3, 0.7, 0.3), 42, 'day'],
  ];
}
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i][1] || i === SHOTS.length - 1) return [i, SHOTS[i]]; }

function hideAll() {
  [cutLine, coreFlake, scar, blade, bone, hamProp, tapProp, holdProp, heldHammer, riverStone, ...crumbs, ...sandBits, nodule, glint, ...dust, gPlat, gFace, r90a, r90b, arc, hcone, ring, flash, xMark, check, ...yArrows, ...gArrows, ...chips].forEach(o => o.visible = false);
  hero.root.visible = true; hero.root.rotation.set(0, 0, 0); flintMat.opacity = 1; core.visible = true;
  notches.forEach(n => n.visible = false); scallops.forEach(n => n.visible = false); edgeGlow.visible = false;
}
const E_W = () => C0.clone().add(V(E.x, E.y, 0.111));  // edge point on front face
function local(x, y, z = 0.111) { return C0.clone().add(V(x, y, z)); }
function placeFlakeOnCore() { coreFlake.visible = true; const p = local(E.x, E.y, 0).addScaledVector(faceN, 0.004); coreFlake.position.copy(p); coreFlake.rotation.set(0, 0, Math.atan2(faceDir.y, faceDir.x)); }

function update(t) {
  hideAll();
  const [si, S] = shotAt(t);
  setLook(S[7]);
  const k = ss(S[0], S[1], t);
  const camP = S[2].clone().lerp(S[4], k), camL = S[3].clone().lerp(S[5], k);
  camera.fov = S[6]; camera.updateProjectionMatrix();
  const flakeGone = t > T.kopar;
  if (!flakeGone) placeFlakeOnCore();
  if (flakeGone || si > 8) { scar.visible = true; scar.position.copy(local((E.x + B.x) / 2 + 0.03, E.y * 0.55, 0)); scar.scale.set(0.05, 0.075, 0.09); }

  let pose = P.stand, pos = V(0, 0, 0), ry = 0;
  if (si === 0) { pos.set(-1.45, 0, 0.0); pose = mixPose(P.kneelLook, P.kneelShrug, ss(T.ama0 + 0.3, T.ama0 + 1.0, t)); }
  else if (si === 1) {
    pos.set(1.4, 0, -0.25);
    const rel = T.car - 0.35;
    pose = t < rel ? mixPose(P.stand, P.lift, ss(T.bir1, T.bir1 + 0.7, t)) : mixPose(P.lift, P.throwD, ss(rel, rel + 0.25, t));
    if (t > T.tas) pose = { ...P.throwD, mouth: 'flat', hdx: 0.4 };
  }
  else if (si === 3) { pos.set(2.45, 0, 0.3); ry = Math.PI / 2 - 0.5; pose = mixPose(P.kneelLook, P.scoop, ss(T.bul - 0.4, T.bul + 0.1, t)); if (t > T.cak - 0.2) pose = mixPose(P.scoop, { ...P.kneelHold, hdx: 0.2, mouth: 'o' }, ss(T.cak - 0.2, T.cak + 0.4, t)); }
  else if (si === 5) { pos.set(0, 0, -0.05); pose = mixPose(P.kneelHold, P.kneelRaise, ss(T.bir2 + 0.2, T.bir2 + 0.9, t)); }
  else if (si === 9) { pos.set(-1.45, 0, 0.12); const c = Math.sin((t - T.deriyi) * 5); pose = mixPose(P.kneelHold, P.kneelCut, 0.5 + 0.5 * c); if (t < T.deriyi) pose = P.kneelHold; }
  else if (si === 13) { pos.set(-1.45, 0, 0.12); pose = t < T.der2 ? P.kneelHold : mixPose(P.kneelHold, P.kneelCut, 0.5 + 0.5 * Math.sin((t - T.der2) * 5)); if (t > T.keskin) pose = { ...P.kneelHold, mouth: 'smile', hdx: 0.0, sp: 0.1 }; }
  else hero.root.visible = false;
  if (hero.root.visible) { hero.root.position.copy(pos); hero.root.rotation.y = ry; hero.pose(pose, t); hero.root.updateMatrixWorld(true); }
  const hR = hero.handWorld(1), hL = hero.handWorld(0);

  // ---- S1/S2 river stone smash
  if (si === 1 || si === 2) {
    const rel = T.car - 0.35, hit = T.car;
    if (si === 1 && t < hit) { riverStone.visible = true; const hm = hL.clone().add(hR).multiplyScalar(0.5); if (t < rel) riverStone.position.copy(hm).add(V(0, 0.08, 0.05)); else { const u = ss(rel, hit, t); riverStone.position.copy(hm.clone().lerp(BTOP.clone().add(V(0, 0.08, 0)), u)); } }
    if (t >= hit) {
      crumbs.forEach((c, i) => { const r = rng(i * 17 + 2); c.visible = true; const a = r() * 6.28, d = 0.05 + r() * 0.22; const u = ss(hit, hit + 0.35, t); c.position.set(BTOP.x + Math.cos(a) * d * u, BTOP.y + 0.02 + Math.sin(u * Math.PI) * 0.12, BTOP.z + Math.sin(a) * d * u * 0.7); c.rotation.set(i, i * 2, 0); });
      sandBits.forEach((c, i) => { const r = rng(i * 7 + 1); const u = t - hit; c.visible = true; const a = r() * 6.28, sp = 0.3 + r() * 0.6; c.position.set(BTOP.x + Math.cos(a) * sp * Math.min(u, 0.5), Math.max(BTOP.y - 0.02, BTOP.y + (0.8 + r()) * u - 4.9 * u * u), BTOP.z + Math.sin(a) * sp * Math.min(u, 0.5) * 0.6); });
      dust.forEach((d, i) => { const u = t - hit; d.visible = u < 1.6; d.position.set(BTOP.x + (i - 2.5) * 0.08 * (1 + u), BTOP.y + 0.05 + u * 0.2, BTOP.z + 0.05); d.scale.setScalar(0.2 + u * 0.35); d.material.opacity = 0.6 * (1 - u / 1.6); });
    }
    if (si === 2 && t > T.kor) { xMark.visible = true; xMark.position.copy(BTOP).add(V(0, 0.2, 0.15)); xMark.scale.setScalar(0.45 * pop(t, T.kor)); xMark.lookAt(camP); }
  }
  // ---- S3 stream, find flint
  if (si === 3) {
    nodule.visible = true;
    if (t < T.bul) nodule.position.set(SX - 0.32, 0.05, 0.35); else nodule.position.copy(hR.clone().add(hL).multiplyScalar(0.5)).add(V(0.02, 0.03, 0));
    nodule.rotation.set(0.3, t * 0.3, 0.2);
    if (t > T.parlak - 0.2 && t < T.bul + 1.5) { glint.visible = true; glint.position.copy(nodule.position).add(V(0, 0.08, 0.06)); const p = Math.abs(Math.sin((t - T.parlak) * 4)); glint.scale.setScalar(0.12 + 0.12 * p); glint.material.opacity = 0.9 * p; }
  }
  // ---- S4 zoom: veins vs uniform, then conchoidal rings
  if (si === 4) {
    hero.root.visible = false;
    zGranite.children.forEach((c, i) => { if (c.material && c.material.color && c.material.color.getHex() === 0xff5a3c) c.visible = t > T.onun + 0.3; });
    const vg = ss(T.damar, T.damar + 0.4, t);
    if (t > T.damar) { xMark.visible = false; check.visible = true; check.position.set(ZX + 0.75, ZY + 0.65, 0.5); check.scale.setScalar(1.3 * pop(t, T.damar)); check.visible = t < T.ist; }
    rings.forEach((r, i) => { r.visible = t > T.ist + i * 0.12; r.scale.setScalar(pop(t, T.ist + i * 0.12, 0.3)); });
    zGranite.visible = true; zFlint.visible = true;
    if (t > T.ist) { zGranite.position.x = lerp(ZX - 0.75, ZX - 3, ss(T.ist - 0.6, T.ist, t)); }
    else zGranite.position.x = ZX - 0.75;
    zFlint.rotation.y = lerp(0, -0.2, ss(T.ist - 0.6, T.ist + 0.6, t));
    zFlint.position.x = lerp(ZX + 0.75, ZX + 0.2, ss(T.ist - 0.6, T.ist, t));
  } else { zGranite.visible = false; zFlint.visible = false; }
  // ---- S5 raise hammer
  if (si === 5) { heldHammer.visible = true; heldHammer.position.copy(hR).add(V(0, 0.03, 0.02)); }
  // ---- S6 center strike → ring only
  if (si === 6) {
    hamProp.visible = true; const tgt = local(-0.04, 0.17 + 0.065, 0);
    let y = 0.35; const u = t - T.vur;
    if (u < 0) y = 0.35 * ss(T.vur, T.tam, t) ; if (u < 0) y = lerp(0.35, 0, ss(T.tam + 0.1, T.vur, t)); else y = 0.06 * Math.max(0, Math.sin(Math.min(u, 0.5) * Math.PI / 0.5)) + 0.25 * ss(1.0, 1.8, u);
    hamProp.position.copy(tgt).add(V(0.0, y, 0)); hamProp.rotation.set(0, 0, -0.35);
    if (u > 0 && u < 0.4) { flash.visible = true; flash.position.copy(local(-0.04, 0.18, 0.02)); flash.scale.setScalar(0.12 * (1 - u / 0.4) + 0.02); flash.material.opacity = 1 - u / 0.4; }
    if (t > T.kopmaz && t < T.catlak) { xMark.visible = true; xMark.position.copy(local(0.0, 0.33, 0.1)); xMark.scale.setScalar(0.35 * pop(t, T.kopmaz)); xMark.lookAt(camP); }
    if (t > T.catlak - 0.1) { ring.visible = true; ring.position.copy(local(-0.04, 0.172, 0)); ring.scale.setScalar(pop(t, T.catlak - 0.1)); }
  }
  if (si === 6 || si === 7) { if (t > T.vur) { ring.visible = true; ring.position.copy(local(-0.04, 0.172, 0)); if (si === 6 && t < T.catlak) ring.visible = false; } }
  // ---- S7 angle diagram
  if (si === 7) {
    const Ew = E_W().add(V(0, 0, 0.005));
    const g = ss(T.aci - 0.3, T.aci + 0.3, t);
    barSeg(gPlat, Ew, Ew.clone().add(V(-0.2, 0, 0)), g); barSeg(gFace, Ew, Ew.clone().addScaledVector(faceDir, 0.2), g);
    const r = ss(T.doksan - 0.1, T.doksan + 0.3, t) * (1 - ss(T.dar, T.dar + 0.4, t));
    barSeg(r90a, Ew.clone().add(V(0.0, 0, 0.003)), Ew.clone().add(V(-0.12, 0, 0.003)), r); barSeg(r90b, Ew.clone().add(V(0, 0, 0.003)), Ew.clone().add(V(0, -0.12, 0.003)), r);
    if (t > T.dar - 0.1) { arc.visible = true; arc.position.copy(Ew); arc.scale.setScalar(pop(t, T.dar - 0.1)); check.visible = t > T.dar + 0.3; check.position.copy(Ew).add(V(0.07, 0.08, 0)); check.scale.setScalar(0.25 * pop(t, T.dar + 0.3)); }
  }
  // ---- S8 edge strike → cone → flake
  if (si === 8) {
    const hit = T.vur2 + 0.15; const imp = local(E.x - 0.015, E.y, 0); const dirIn = V(-0.35, -1, 0).normalize();
    if (t < T.disa + 0.1 || true) { const a = yArrows[0]; const ak = ss(T.disa - 0.2, T.disa + 0.2, t) * (1 - ss(hit, hit + 0.3, t)); arrow3(a, imp.clone().addScaledVector(dirIn, -0.22).add(V(0, 0, 0.12)), dirIn, ak, 0.35); }
    hamProp.visible = t < hit + 1.6; const back = 1 - ss(T.bu2 + 0.2, hit, t) + ss(hit, hit + 0.6, t) * 0.6; hamProp.position.copy(imp).addScaledVector(dirIn, -0.07 - back * 0.3); hamProp.rotation.set(0, 0, -0.35);
    const u = t - hit; if (u > 0 && u < 0.4) { flash.visible = true; flash.position.copy(imp).add(V(0, 0, 0.12)); flash.scale.setScalar(0.12 * (1 - u / 0.4) + 0.02); flash.material.opacity = 1 - u / 0.4; }
    flintMat.opacity = lerp(1, 0.5, ss(T.darbe - 0.3, T.darbe + 0.2, t)) ; 
    const ck = ss(T.darbe, T.koni + 0.6, t); if (ck > 0.01 && t < T.kopar + 0.3) { hcone.visible = true; const dc = faceDir.clone().add(V(0.3, 0, 0)).normalize(); hcone.quaternion.setFromUnitVectors(V(0, -1, 0), dc); hcone.scale.setScalar(ck); hcone.position.copy(imp).addScaledVector(dc, 0.07 * ck); coneM.opacity = 0.45 * (1 - ss(T.kopar, T.kopar + 0.3, t)); }
    if (flakeGone) { const v = t - T.kopar; coreFlake.visible = true; const p0 = local(E.x, E.y, 0).addScaledVector(faceN, 0.004); const q = ss(0, 0.6, v); coreFlake.position.copy(p0).addScaledVector(faceN, 0.12 * q).add(V(0.06 * q, -0.06 * q, 0.06 * q)); coreFlake.rotation.set(0.4 * q, 0.6 * q, Math.atan2(faceDir.y, faceDir.x) + 0.8 * q);
      const a = gArrows[0]; arrow3(a, p0.clone().addScaledVector(faceN, 0.05).add(V(0, 0, 0.12)), faceN, ss(T.kopar, T.kopar + 0.3, t), 0.3); burst(chips.slice(0, 5), p0, t, T.kopar, 0.15, 0.4, 0.6, 2); }
  }
  // ---- S9 & S13: blade in hand cutting hide
  if (si === 9 || si === 13) {
    blade.visible = true; blade.position.copy(hR).add(V(0, -0.02, 0.06)); blade.rotation.set(Math.PI / 2, 0, 0); blade.scale.setScalar(1.3);
    const t0 = si === 9 ? T.cek - 0.3 : T.der2 + 0.3; const c = ss(t0, t0 + (si === 9 ? 1.2 : 1.8), t);
    if (c > 0.01) { cutLine.visible = true; const x0 = ANI_TOP.x - 0.25; cutLine.position.set(x0 + 0.22 * c, ANI_TOP.y - 0.01, ANI_TOP.z - 0.05); cutLine.scale.set(0.44 * c, 1, 1); }
    if (si === 13 && t > T.keskin) { blade.position.copy(hR).add(V(0, 0.04, 0.05)); }
  }
  // ---- S10 blade on bone → notches
  if (si === 10) {
    core.visible = false; bone.visible = true; blade.visible = true; holdProp.visible = true;
    const saw = Math.sin((t - T.ama3) * 9) * 0.05 * (t < T.cent + 0.3 ? 1 : 0.2);
    blade.position.set(saw, 0.33, 0.5); blade.rotation.set(0, 0, 0); blade.scale.setScalar(1);
    holdProp.position.set(saw + 0.1, 0.4, 0.48); holdProp.rotation.set(0, 0, -1.0);
    const nk = t > T.cent - 0.1; notches.forEach((n, i) => { n.visible = nk && t > T.cent - 0.1 + i * 0.08; n.scale.setScalar(1.3); });
    if (nk) burst(chips, V(saw, 0.335, 0.52), t, T.cent - 0.1, 0.2, 0.5, 0.8, 4);
    if (t > T.cent + 0.3) { xMark.visible = true; xMark.position.set(0.02, 0.43, 0.55); xMark.scale.setScalar(0.18 * pop(t, T.cent + 0.3)); xMark.lookAt(camP); }
  }
  // ---- S11 retouch
  if (si === 11) {
    core.visible = false; blade.visible = true; holdProp.visible = true; tapProp.visible = true;
    blade.position.set(0, 0.36, 0.5); blade.rotation.set(0, 0, Math.PI); blade.scale.setScalar(1);  // edge up
    holdProp.position.set(0.12, 0.33, 0.48); holdProp.rotation.set(0, 0, -2.3);
    const prog = ss(T.sen + 0.4, T.kenar2, t);
    const xs = lerp(0.065, -0.07, prog); const tap = Math.abs(Math.sin((t - T.sen) * 14));
    tapProp.position.set(xs, 0.36 + 0.028 + tap * 0.05, 0.5); tapProp.rotation.set(0, 0, 0.5);
    notches.forEach((n, i) => { const nx = 0.06 - i * 0.03; n.visible = nx < xs; });
    scallops.forEach((s, i) => { const sxp = 0.07 - i * 0.0185; s.visible = sxp > xs - 0.005; });
    if (t < T.kenar2) burst(chips.slice(0, 6), V(xs, 0.37, 0.51), t, T.sen + 0.4 + Math.floor((t - T.sen - 0.4) * 4.45) / 4.45, 0.12, 0.35, 0.22, Math.floor(t * 4.45));
    if (t > T.sag - 0.3) { edgeGlow.visible = true; edgeGlow.material.opacity = 0.9 * ss(T.sag - 0.3, T.sag + 0.1, t); check.visible = true; check.position.set(0, 0.47, 0.55); check.scale.setScalar(0.2 * pop(t, T.sag)); tapProp.visible = t < T.sag; }
  }
  // ---- S12 Turkana
  if (si === 12) {
    tools.forEach((m, i) => { const tt0 = T.kenya + 0.6 + i * 0.25; m.visible = t > tt0; m.scale.set(pop(t, tt0), 0.6 * pop(t, tt0), pop(t, tt0)); });
    if (t > T.uc) gArrows.forEach((a, i) => { if (i > 1) return; arrow3(a, V(KX + [-0.35, 0.1][i], 0.45 + 0.05 * Math.sin(t * 4 + i), [0.5, 0.8][i]), V(0, -1, 0), ss(T.uc, T.uc + 0.4, t), 0.6); });
  } else tools.forEach(m => m.visible = true);

  camera.position.copy(camP); camera.lookAt(camL);
  sun.target.position.copy(camL); sun.position.copy(camL).add(V(-6, 6, 5)); sun.target.updateMatrixWorld();
  const span = Math.max(3, camP.distanceTo(camL) * 0.9); sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
}

window.renderAt = (t) => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = (t, q = 0.92) => { update(t); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', q); };
window.DUR = DUR;
fetch((new URLSearchParams(location.search).get('ep') || '.') + '/words.json').then(r => r.json()).then(w => { WORDS = w; buildShots(); window.READY = true; window.T = T; });
