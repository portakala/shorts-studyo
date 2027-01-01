// Ortak çizim yardımcıları. Dünya birimi: santimetre. Zemin y=0, yukarısı eksi.
'use strict';
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const yumusak = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const INK = '#14110f';
function tohumlu(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gurultu(t, s = 0) { const f = x => { const v = Math.sin(x * 127.1 + s * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }; const i = Math.floor(t), u = yumusak(t - i); return lerp(f(i), f(i + 1), u); }
function rgb(h) { if (h[0] !== '#') return h.match(/[\d.]+/g).slice(0, 3).map(Number); h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function karis(a, b, t) { const x = rgb(a), y = rgb(b); return 'rgb(' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(t)))).join(',') + ')'; }
const koyu = (c, t = .3) => karis(c, '#0b0d18', t), acik = (c, t = .2) => karis(c, '#fff4e0', t);
const saydam = (c, a) => { const x = rgb(c); return `rgba(${x[0]},${x[1]},${x[2]},${a})`; };

class Kalem {
  constructor(ctx, S, R) { this.c = ctx; this.S = S; this.R = R; }
  kal(w = 1) { return Math.max(.34 * w, 1.7 * w * this.R / this.S); } // kontur kalınlığı (cm)
  yol(p, kapali = true) { // Catmull-Rom; nokta [x,y,1] keskin köşe
    const c = this.c, n = p.length; c.beginPath(); c.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (kapali ? n : n - 1); i++) {
      const g = k => kapali ? p[(k + n) % n] : p[clamp(k, 0, n - 1)];
      const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2);
      const t1 = b[2] ? [0, 0] : [(d[0] - a[0]) / 6, (d[1] - a[1]) / 6], t2 = d[2] ? [0, 0] : [(e[0] - b[0]) / 6, (e[1] - b[1]) / 6];
      c.bezierCurveTo(b[0] + t1[0], b[1] + t1[1], d[0] - t2[0], d[1] - t2[1], d[0], d[1]);
    }
    if (kapali) c.closePath();
  }
  sekil(p, renk, w = 1, golge = null, hacim = 1) { // yumuşak hacimli dolgu + ince, kendi renginde kenar
    const c = this.c; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    this.yol(p); const g = c.createLinearGradient(x1, y0, lerp(x1, x0, .9), y1); g.addColorStop(0, acik(renk, .1 * hacim)); g.addColorStop(.4, renk); g.addColorStop(1, koyu(renk, .34 * hacim)); c.fillStyle = g; c.fill();
    if (golge) { c.save(); c.clip(); golge(c); c.restore(); this.yol(p); }
    if (w) { c.strokeStyle = saydam(koyu(renk, .68), .78); c.lineWidth = this.kal(w * .42); c.lineJoin = 'round'; c.stroke(); }
  }
  cizgi(p, w = .6, renk = 'rgba(20,14,14,.72)') { const c = this.c; this.yol(p, false); c.strokeStyle = renk; c.lineWidth = w >= 1.5 ? this.kal(w) : this.kal(w * .62); c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  kivrim(p, w = 2, a = .3, renk = '#07060c') { // uçları sivrilen yumuşak kıvrım
    const c = this.c, n = 14, q = []; for (let i = 0; i <= n; i++) { const u = i / n * (p.length - 1), j = Math.min(p.length - 2, Math.floor(u)), t = u - j, g = k => p[clamp(k, 0, p.length - 1)], A = g(j - 1), B = g(j), C = g(j + 1), D = g(j + 2), f = e => .5 * (2 * B[e] + (C[e] - A[e]) * t + (2 * A[e] - 5 * B[e] + 4 * C[e] - D[e]) * t * t + (3 * B[e] - A[e] - 3 * C[e] + D[e]) * t * t * t); q.push([f(0), f(1)]); }
    for (const [g, k] of [[1, .2], [.68, .26], [.36, .34]]) { const U = [], V = []; for (let i = 0; i <= n; i++) { const o = q[Math.max(0, i - 1)], e = q[Math.min(n, i + 1)], l = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1, h = w * g * .5 * Math.pow(Math.sin(Math.PI * clamp(i / n, .02, .98)), .7); U.push([q[i][0] - (e[1] - o[1]) / l * h, q[i][1] + (e[0] - o[0]) / l * h]); V.push([q[i][0] + (e[1] - o[1]) / l * h, q[i][1] - (e[0] - o[0]) / l * h]); }
      c.beginPath(); [...U, ...V.reverse()].forEach((z, i) => i ? c.lineTo(z[0], z[1]) : c.moveTo(z[0], z[1])); c.closePath(); c.fillStyle = saydam(renk, clamp(a * k * 1.25)); c.fill(); }
  }
  leke(x, y, rx, ry, renk, a, aci = 0) { const c = this.c; c.save(); c.translate(x, y); c.rotate(aci); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, saydam(renk, a)); g.addColorStop(.5, saydam(renk, a * .55)); g.addColorStop(1, saydam(renk, 0)); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); } // hava fırçası
  uzuv(a, b, r1, r2, renk, golgeRenk, w = 1) { // konik uzuv
    const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.hypot(dx, dy) || 1, nx = -dy / u, ny = dx / u, o = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rm = (r1 + r2) / 2 * 1.04, ex = dx / u, ey = dy / u;
    const p = [[a[0] - ex * r1 * .8, a[1] - ey * r1 * .8], [a[0] + nx * r1, a[1] + ny * r1], [o[0] + nx * rm, o[1] + ny * rm], [b[0] + nx * r2, b[1] + ny * r2], [b[0] + ex * r2 * .7, b[1] + ey * r2 * .7], [b[0] - nx * r2, b[1] - ny * r2], [o[0] - nx * rm, o[1] - ny * rm], [a[0] - nx * r1, a[1] - ny * r1]];
    const c = this.c, s = nx > 0 ? 1 : -1, r = Math.max(r1, r2); this.yol(p); const g = c.createLinearGradient(o[0] - s * nx * r, o[1] - s * ny * r, o[0] + s * nx * r, o[1] + s * ny * r);
    g.addColorStop(0, koyu(renk, .52)); g.addColorStop(.28, koyu(renk, .24)); g.addColorStop(.66, acik(renk, .09)); g.addColorStop(.88, renk); g.addColorStop(1, koyu(renk, .2)); c.fillStyle = g; c.fill();
    if (w) { c.strokeStyle = saydam(koyu(renk, .68), .7); c.lineWidth = this.kal(w * .4); c.lineJoin = 'round'; c.stroke(); }
  }
}
