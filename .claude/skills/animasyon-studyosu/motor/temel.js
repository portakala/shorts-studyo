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
  sekil(p, renk, w = 1, golge = null) { // dolgu + kırpılmış gölge + kontur
    const c = this.c; this.yol(p); c.fillStyle = renk; c.fill();
    if (golge) { c.save(); c.clip(); golge(c); c.restore(); this.yol(p); }
    if (w) { c.strokeStyle = INK; c.lineWidth = this.kal(w); c.lineJoin = 'round'; c.stroke(); }
  }
  cizgi(p, w = .6, renk = INK) { const c = this.c; this.yol(p, false); c.strokeStyle = renk; c.lineWidth = this.kal(w); c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  uzuv(a, b, r1, r2, renk, golgeRenk, w = 1) { // konik uzuv
    const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.hypot(dx, dy) || 1, nx = -dy / u, ny = dx / u, o = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rm = (r1 + r2) / 2 * 1.04, ex = dx / u, ey = dy / u;
    const p = [[a[0] - ex * r1 * .8, a[1] - ey * r1 * .8], [a[0] + nx * r1, a[1] + ny * r1], [o[0] + nx * rm, o[1] + ny * rm], [b[0] + nx * r2, b[1] + ny * r2], [b[0] + ex * r2 * .7, b[1] + ey * r2 * .7], [b[0] - nx * r2, b[1] - ny * r2], [o[0] - nx * rm, o[1] - ny * rm], [a[0] - nx * r1, a[1] - ny * r1]];
    this.sekil(p, renk, w, golgeRenk && (c => { const s = nx > 0 ? -1 : 1; c.fillStyle = golgeRenk; this.yol([[a[0] + s * nx * r1 * .15, a[1] - 5], [a[0] + s * nx * r1 * 1.6, a[1] + s * ny * r1 * 1.6 - 5], [b[0] + s * nx * r2 * 1.6, b[1] + s * ny * r2 * 1.6 + 5], [b[0] + s * nx * r2 * .15, b[1] + s * ny * r2 * .15 + 5]]); c.fill(); }));
  }
}
