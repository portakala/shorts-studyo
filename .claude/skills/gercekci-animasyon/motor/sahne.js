// Çekim motoru: kamera, katman önbelleği, karakter oynatma, ışık, hava, renk. kare(n) saf fonksiyondur.
'use strict';
const OLCEK = { cok_genis: 620, genis: 400, boy: 235, orta: 128, gogus: 84, yakin: 56, cok_yakin: 32 };
let D = null;
const tuval = (w, h) => { const q = document.createElement('canvas'); q.width = Math.max(2, Math.ceil(w)); q.height = Math.max(2, Math.ceil(h)); return q; };
async function hazirla(is) {
  const W = is.w, H = is.h, cv = document.getElementById('c'); cv.width = W; cv.height = H;
  D = { is, W, H, R: Math.min(W, H) / 1080, c: cv.getContext('2d', { willReadFrequently: true }), dik: H > W, tohum: is.tohum || 'x' };
  await document.fonts.ready;
  const r = tohumlu('gren'); D.gren = [0].map(() => { const g = tuval(256, 256), x = g.getContext('2d'), m = x.createImageData(256, 256); for (let i = 0; i < m.data.length; i += 4) { const v = r() * 255; m.data[i] = m.data[i + 1] = m.data[i + 2] = v; m.data[i + 3] = 255; } x.putImageData(m, 0, 0); return g; });
  D.isikT = tuval(W / 4, H / 4); D.doku = dokular();
  if (is.resim) { D.img = new Image(); D.img.src = is.resim; await D.img.decode(); return true; }
  D.m = mekanKur(is.mekan.tip, is.saat, is.mekan.tohum || is.mekan.ad, is.mekan.ek || {});
  kameraKur(); katmanKur(); return true;
}
// Dikişsiz doku karoları: leke (kir/nem), akıntı (dikey kir), lif (kumaş)
function dokular() {
  const N = 256, yap = (ad, kat, renkle, dx = 1, dy = 1) => { const r = tohumlu(ad), m = new Float32Array(N * N); for (const [f, g] of kat) { const fx = Math.max(1, Math.round(f * dx)), fy = Math.max(1, Math.round(f * dy)), L = Array.from({ length: fx * fy }, () => r()); for (let y = 0; y < N; y++) { const v = y / N * fy, j = Math.floor(v), b = yumusak(v - j); for (let x = 0; x < N; x++) { const u = x / N * fx, i = Math.floor(u), a = yumusak(u - i), q = (p, o) => L[(o % fy) * fx + p % fx]; m[y * N + x] += g * lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); } } }
    const t = tuval(N, N), c = t.getContext('2d'), d = c.createImageData(N, N); for (let i = 0; i < N * N; i++) { const [k, a] = renkle(m[i]); d.data[i * 4] = k[0]; d.data[i * 4 + 1] = k[1]; d.data[i * 4 + 2] = k[2]; d.data[i * 4 + 3] = a * 255; } c.putImageData(d, 0, 0); return t; };
  const cift = g => v => v < .5 ? [[8, 7, 12], (.5 - v) * g] : [[255, 240, 214], (v - .5) * g * .3];
  return { leke: yap('leke', [[4, .34], [9, .26], [21, .2], [52, .2]], cift(2.3)), akinti: yap('akinti', [[14, .4], [34, .35], [80, .25]], cift(1.5), 1, .09), lif: yap('lif', [[64, .5], [128, .5]], cift(1.05)) };
}
const dokula = (c, t, olcek, a) => { const p = c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(olcek, olcek)); c.globalAlpha = a; c.fillStyle = p; }; // dünya biriminde desen
const konumX = (k, t) => { if (k.x2 == null) return k.x; const b = k.bas ?? 0, s = k.son ?? D.is.sure, u = clamp((t - b) / Math.max(.01, s - b)); return lerp(k.x, k.x2, k.yumusak ? yumusak(u) : u); };
const hizi = (k, t) => (konumX(k, t + .02) - konumX(k, t - .02)) / .04;
const derin = k => { const z = k.derinlik || 0; return { s: 1 / (1 + z * .16), y: -z * 13 }; };
const basYer = k => { // pozdan gerçek baş konumu (kadraj için)
  const o = ad => { const p = POZLAR[ad] || POZLAR[k.kart.tur === 'hasta' ? 'hasta' : 'dur'], r = D2R, ay = ([h, z]) => Math.cos(h * r) * 45 + Math.cos((h - z) * r) * 43, a = (p.g * .5 + p.b * .6) * r, b = (k.kart.boy || 178) / 178; return [(Math.sin(p.g * r) * 53 + Math.sin(a) * 13 + 2) * (k.yon || 1) * b, -(Math.max(ay(p.bY), ay(p.bU)) + 6 + Math.cos(p.g * r) * 53 + 14) * b]; };
  const a = o(k.poz); if (!k.poz2) return a; const c = o(k.poz2); return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; };
const basY = k => basYer(k)[1];
function kameraKur() {
  const is = D.is, ks = is.karakterler.filter(k => !k.omuz), od = is.odak && is.odak.length ? ks.filter(k => is.odak.includes(k.k)) : ks;
  let Hc = OLCEK[is.olcek] || OLCEK.orta; if (D.dik) Hc *= { cok_genis: 1, genis: 1.12, boy: 1.2, orta: 1.3, gogus: 1.35, yakin: 1.35, cok_yakin: 1.3 }[is.olcek] || 1.3;
  const orta = t => od.length ? od.reduce((a, k) => a + konumX(k, t) + (Hc < 180 ? basYer(k)[0] : 0), 0) / od.length : (is.kameraX || 0);
  let yay = 0; if (od.length > 1) { for (const u of is.kamera === 'takip' ? [0, .5, 1] : [.25, .5, .75]) { const x = od.map(k => konumX(k, u * is.sure)); yay = Math.max(yay, Math.max(...x) - Math.min(...x) + (Hc > 200 ? 80 : 62)); } yay *= { it: 1.1, kaydir_sag: 1.2, kaydir_sol: 1.2, hizli_it: 1.3 }[is.kamera] || 1; }
  Hc = Math.max(Hc, yay / D.W * D.H); // herkes kadraja sığar
  const by = od.length ? od.reduce((a, k) => a + basY(k) * derin(k).s + derin(k).y, 0) / od.length : -150;
  const kafaYer = { cok_genis: null, genis: null, boy: .2, orta: .27, gogus: .36, yakin: .46, cok_yakin: .47 }[is.olcek], yer = Hc > 260 ? null : Hc > 180 ? .22 : kafaYer;
  let cy = yer == null ? -Hc * (D.dik ? .28 : .34) : by + (.5 - yer) * Hc;
  if (od.length > 1) cy = Math.min(cy, Math.min(...od.map(k => (basY(k) - 21 * (k.kart.boy || 178) / 178) * derin(k).s + derin(k).y)) + Hc * (is.kamera === 'it' ? .4 : .46)); // en uzunun başı kesilmez
  const S = D.H / Hc, hr = is.kamera || 'sabit', guc = is.kameraGuc ?? 1, x0 = orta(is.sure / 2);
  const bakis = od.length === 1 && Hc < 200 && !is.karakterler.some(k => k.omuz) ? (od[0].yon || 1) * D.W / S * (D.dik ? .03 : .11) : 0; // bakış boşluğu
  const omuz = is.karakterler.find(k => k.omuz), om = omuz ? (omuz.omuz === 'sag' ? 1 : -1) * D.W / S * (D.dik ? .17 : .13) : 0;
  D.Sref = D.H / OLCEK.genis;
  D.kam = t => {
    const u = clamp(t / is.sure), e = yumusak(u), w = D.W / S; let x = (hr === 'takip' ? orta(t) : x0) + bakis + om + (is.dx || 0), y = cy + (is.dy || 0), s = S, a = 0, sx = 0, sy = 0;
    if (hr === 'it') s *= 1 + .16 * guc * e; if (hr === 'cek') s *= 1 + .16 * guc * (1 - e); if (hr === 'kaydir_sag') x += w * .11 * guc * (e - .5) * 2; if (hr === 'kaydir_sol') x -= w * .11 * guc * (e - .5) * 2;
    if (hr === 'yuksel') y += Hc * .16 * guc * (.6 - e); if (hr === 'alcal') y -= Hc * .16 * guc * (.6 - e); if (hr === 'hizli_it') s *= 1 + .3 * guc * yumusak(clamp(t / .45));
    if (hr === 'egik') a = .05 * guc * (1 + .3 * e);
    const el = hr === 'el' || hr === 'takip' ? 1 : hr === 'sarsinti' ? 3.2 : .22; sx = gurultu(t * (el > 2 ? 9 : 1.3), 1) * Hc * .0065 * el * guc; sy = gurultu(t * (el > 2 ? 10 : 1.5), 2) * Hc * .0065 * el * guc; a += gurultu(t * .9, 3) * .0045 * el;
    for (const d of is.darbe || []) { const z = t - d; if (z >= 0 && z < .5) { const q = Math.pow(1 - z / .5, 2); sx += gurultu(t * 26, 5) * Hc * .035 * q; sy += gurultu(t * 28, 6) * Hc * .035 * q; } }
    return { x: x + sx, y: y + sy, S: s, a };
  };
}
const katKam = (k, d) => { const u = d > 1 ? d : d; return { x: k.x * d, y: -150 * (1 - d) + k.y * d, S: D.Sref * Math.pow(k.S / D.Sref, clamp(.25 + d * .75, 0, 1.25)) * (d > 1 ? 1.05 : 1) }; };
function katmanKur() {
  for (const L of D.m.kat) {
    if (L.gok) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, sm = 0;
    for (let i = 0; i <= 24; i++) { const q = katKam(D.kam(D.is.sure * i / 24), L.d), hw = D.W / q.S / 2 * 1.13, hh = D.H / q.S / 2 * 1.13; x0 = Math.min(x0, q.x - hw); x1 = Math.max(x1, q.x + hw); y0 = Math.min(y0, q.y - hh); y1 = Math.max(y1, q.y + hh); sm = Math.max(sm, q.S); }
    const yak = D.kam(0).S / D.Sref, bul = L.keskin ? 0 : L.on ? 7 * D.R * Math.min(2.4, yak) : Math.max(0, (1.04 - L.d)) * 15 * D.R * clamp((yak - 1.3) / 2.4, 0, 1.6) + (L.d > .8 && L.d <= 1 ? 6.5 * D.R * clamp((yak - 2) / 2.2, 0, 1.3) : 0);
    let s = Math.min(sm, 3400 / (x1 - x0), 3000 / (y1 - y0)); if (bul > 3) s *= .5;
    const q = tuval((x1 - x0) * s, (y1 - y0) * s), c = q.getContext('2d'); c.translate(-x0 * s, -y0 * s); c.scale(s, s); L.ciz(new Kalem(c, s, D.R * s / sm), x0, x1);
    c.globalCompositeOperation = 'source-atop'; const dg = clamp(.2 + L.d * .8) * (L.on ? .4 : 1); for (const [t, o, a] of [[D.doku.leke, 2.9, .42], [D.doku.leke, .8, .24], [D.doku.akinti, 1.5, L.zemin ? 0 : .36], [D.doku.lif, .3, .42]]) { dokula(c, t, o, a * dg); c.fillRect(x0, y0, x1 - x0, y1 - y0); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    let son = q; if (bul > .6) { son = tuval(q.width, q.height); const b = son.getContext('2d'); b.filter = `blur(${bul * s / sm}px)`; b.drawImage(q, 0, 0); }
    Object.assign(L, { q: son, x0, y0, s });
  }
}
function pozHesap(k, t) {
  const hz = hizi(k, t), kos = Math.abs(hz) > 210, yurur = Math.abs(hz) > 12, h = k.kart.tur === 'hasta', al = ad => { const z = POZLAR[ad]; if (!z) throw new Error('Bilinmeyen poz: ' + ad); return z; };
  let p = al(k.poz || (h ? 'hasta' : 'dur')); if (k.poz2) p = karistir(p, al(k.poz2), yumusak((t - (k.an ?? D.is.sure * .5)) / (k.gecis || .45)));
  if (yurur) { // mesafe tabanlı adım: ayak kaymaz
    const A = kos ? 40 : h ? 15 : 25, L = 4 * 88 * Math.sin(A * D2R) * ((k.kart.boy || 178) / 178) * (kos ? 1.5 : 1), f = (konumX(k, t) - k.x) * (k.yon || 1) / L * TAU + (k.tohum % 6), b = q => [A * Math.sin(q) + (kos ? 10 : 2), (kos ? 22 : 5) + (kos ? 74 : h ? 18 : 46) * Math.pow(Math.max(0, Math.cos(q)), 1.4)];
    const kn = kos ? 46 : 20, ser = ['nisan', 'tetikte', 'hasta', 'uzan', 'isaret'].includes(k.poz2 && t > (k.an ?? 1e9) ? k.poz2 : k.poz);
    p = { ...p, g: p.g * .6 + (kos ? 15 : h ? 9 : 4), bY: b(f), bU: b(f + Math.PI) }; if (!ser) { p.kY = [-Math.sin(f) * kn, kos ? 78 : 16]; p.kU = [Math.sin(f) * kn, kos ? 82 : 20]; } else if (h) { p.kY = [p.kY[0] + Math.sin(f) * 7, p.kY[1]]; p.b += Math.sin(f * .5) * 8; }
    p.zip = kos ? -Math.abs(Math.sin(f)) * 7 : 0;
  } else { const s = k.tohum; p = { ...p, g: p.g + gurultu(t * .5, s) * (h ? 4 : 1.1), b: p.b + gurultu(t * .6, s + 9) * (h ? 7 : 2), kY: [p.kY[0] + gurultu(t * .55, s + 2) * 2.4, p.kY[1] + gurultu(t * .6, s + 3) * 3], kU: [p.kU[0] + gurultu(t * .5, s + 4) * 2.4, p.kU[1] + gurultu(t * .7, s + 5) * 3] }; }
  return { p, hz };
}
function ifadeHesap(k, t) { const al = a => { const z = IFADELER[a]; if (!z) throw new Error('Bilinmeyen ifade: ' + a); return { ac: 0, ...z }; }; let f = al(k.ifade || 'notr'); if (k.ifade2) f = karistir(f, al(k.ifade2), yumusak((t - (k.an ?? D.is.sure * .5)) / .3)); return f; }
const sicrama = (t, s) => { const f = i => gurultu(i * 3.7 + .5, s), u = t * .8 + s, i = Math.floor(u); return lerp(f(i), f(i + 1), yumusak((u - i) / .07)); }; // göz: bekler, sonra hızla atlar
function kutuk(K, x) { K.sekil([[x - 36, -38, 1], [x + 30, -39], [x + 36, -30], [x + 36, -4], [x + 30, 5], [x - 36, 5, 1]], '#4d3a29', .8); K.leke(x, 2, 40, 16, '#07060c', .6); const r = tohumlu('kutuk' + x); for (let i = 0; i < 16; i++) { const y = -36 + r() * 38, a = x - 34 + r() * 30; K.cizgi([[a, y], [a + 12, y + r() * 2], [a + 20 + r() * 14, y]], .5, 'rgba(18,10,8,.5)'); } K.sekil([[x - 36, -39], [x - 27, -18], [x - 36, 5], [x - 45, -18]], '#8a6a47', .8); for (const s of [.72, .46, .2]) { K.yol([[x - 36, -17 - 21 * s], [x - 36 + 9 * s, -17], [x - 36, -17 + 21 * s], [x - 36 - 9 * s, -17]]); K.c.strokeStyle = 'rgba(60,38,22,.6)'; K.c.lineWidth = .7; K.c.stroke(); } }
function agizAl(k, n) { const a = D.is.agiz && D.is.agiz[k.k]; if (!a) return { o: 0, r: 0 }; const v = a[clamp(n, 0, a.length - 1)] || [0, 0]; return { o: v[0], r: v[1] }; }
function kare(n) {
  const is = D.is, c = D.c, W = D.W, H = D.H, t = n / is.fps; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  if (D.img) { resimKare(t); son(t, n); return; }
  const k = D.kam(t), P = D.m.P, don = S => { c.setTransform(1, 0, 0, 1, W / 2, H / 2); c.rotate(k.a); };
  if (is.siyah) { c.fillStyle = '#060606'; c.fillRect(0, 0, W, H); son(t, n); return; }
  if (!D.m.ic) gokCiz(t, k); else { c.fillStyle = '#101218'; c.fillRect(0, 0, W, H); }
  const katCiz = L => { const q = katKam(k, L.d); don(); c.scale(q.S / L.s, q.S / L.s); c.drawImage(L.q, (L.x0 - q.x) * L.s, (L.y0 - q.y) * L.s); };
  const dunya = () => { don(); c.scale(k.S, k.S); c.translate(-k.x, -k.y); };
  for (const L of D.m.kat) if (!L.gok && !L.on) { katCiz(L); if (L.d < .8 && !D.m.ic && (is.hava || '').includes('sis')) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = saydam(P.pus, .3); c.fillRect(0, 0, W, H); } }
  const K = new Kalem(c, k.S, D.R), isk = {}; dunya();
  const sira = is.karakterler.filter(q => !q.omuz).sort((a, b) => (b.derinlik || 0) - (a.derinlik || 0)); let atesli = D.m.isik.filter(q => q.ates);
  for (const a of atesli) atesCiz(K, a.x, t, 1);
  for (const q of sira) {
    const { p, hz } = pozHesap(q, t), z = derin(q), x = konumX(q, t), yon = q.yon || 1; c.save(); c.translate(x, z.y + 2); c.scale(z.s, z.s); K.S = k.S * z.s;
    K.leke(0, 0, 74, 9, '#05060c', .5); K.leke(0, -1, 34, 5, '#05060c', .75);
    if (['otur', 'cokmus'].includes(q.poz) && !q.oturaksiz) kutuk(K, -30 * yon + 3);
    c.restore(); dunya(); isk[q.k] = { ...oyuncu(k, q, x, z, { kart: q.kart, poz: p, ifade: ifadeHesap(q, t), yon, agiz: agizAl(q, n), t: t + q.tohum, tohum: q.tohum, arka: q.arka, elde: q.elde, hiz: hz, ziplama: p.zip || 0, bakX: q.bakX ?? sicrama(t, q.tohum) * .6, bakY: q.bakY ?? sicrama(t, q.tohum + 31) * .25, basEk: agizAl(q, n).o * 2.2 }), x, y: z.y + 2, s: z.s, yon }; dunya();
  }
  const om = is.karakterler.find(q => q.omuz); if (om) omuzCiz(om, t, n);
  for (const L of D.m.kat) if (L.on && k.S / D.Sref < 1.9 && !is.onsuz) katCiz(L);
  isikCiz(k, isk, t); havaCiz(k, t, n); son(t, n);
}
// Karakteri ayrı tuvale çizer, sonra sahnenin ışığını üstüne işler: kumaş dokusu, ortam karartması, yön ışığı, kenar ışığı.
function oyuncu(k, q, x, z, d) {
  const W = D.W, H = D.H, T = D.oT || (D.oT = tuval(W, H)), M = D.oM || (D.oM = tuval(W / 2, H / 2)), b = T.getContext('2d'), m = M.getContext('2d'), P = D.m.P, c = D.c;
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1; b.clearRect(0, 0, W, H); b.setTransform(1, 0, 0, 1, W / 2, H / 2); b.rotate(k.a); b.scale(k.S, k.S); b.translate(x - k.x, z.y + 2 - k.y); b.scale(z.s, z.s);
  const K = new Kalem(b, k.S * z.s, D.R), isk = karakterCiz(K, d), boy = d.kart.boy || 178;
  let yon = 1, renk = P.gunes || P.isik, guc = P.gunes ? .62 : .34; for (const i of D.m.isik) { const u = Math.abs(i.x - x) / i.r, g = i.g * clamp(1.4 - u); if (g * .9 > guc) { guc = g * .9; renk = i.renk; yon = i.x >= x ? 1 : -1; } }
  b.globalCompositeOperation = 'source-atop'; const hx = isk.bas[0], hy = isk.bas[1], yuzR = 15 * boy / 178; dokula(b, D.doku.lif, .06, .42); b.beginPath(); b.rect(-200, hy + yuzR, 400, 400); b.fill(); dokula(b, D.doku.leke, .34, .17); b.beginPath(); b.rect(-200, hy + yuzR, 400, 400); b.fill(); b.globalAlpha = 1;
  let g = b.createLinearGradient(hx - yon * 34, 0, hx + yon * 34, 0); g.addColorStop(0, 'rgba(8,8,20,.44)'); g.addColorStop(.5, 'rgba(8,8,20,.05)'); g.addColorStop(1, saydam(renk, .13)); b.fillStyle = g; b.fillRect(-200, hy - 60, 400, 400);
  g = b.createLinearGradient(0, hy, 0, 0); g.addColorStop(0, 'rgba(8,8,18,0)'); g.addColorStop(1, 'rgba(8,8,18,.42)'); b.fillStyle = g; b.fillRect(-200, hy - 60, 400, 400);
  const kay = clamp(k.S * .55, 1.2 * D.R, 5 * D.R); m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, M.width, M.height); m.drawImage(T, 0, 0, M.width, M.height); m.globalCompositeOperation = 'source-in'; m.fillStyle = renk; m.fillRect(0, 0, M.width, M.height); m.globalCompositeOperation = 'destination-out'; m.drawImage(T, -yon * kay * .5, kay * .35, M.width, M.height);
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-atop'; b.globalAlpha = clamp(guc); b.drawImage(M, 0, 0, W, H); b.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(T, 0, 0); return isk;
}
function omuzCiz(q, t, n) { const s2 = .5, T = D.omT || (D.omT = tuval(D.W * s2, D.H * s2)), x = T.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, T.width, T.height); const sag = q.omuz === 'sag', boy = (q.kart.boy || 178) / 178, S = T.height * (D.dik ? .36 : .62) / 27 / boy, fx = T.width * (sag ? (D.dik ? .97 : .84) : (D.dik ? .03 : .16)), fy = T.height * (D.dik ? .5 : .42); x.translate(fx, fy); x.scale(S, S); const K = new Kalem(x, S, D.R * s2), { p } = pozHesap({ ...q, x2: null }, t); x.translate(gurultu(t * .7, 8) * .5, 168 * boy); karakterCiz(K, { kart: q.kart, poz: p, ifade: ifadeHesap(q, t), yon: sag ? -1 : 1, agiz: { o: 0, r: 0 }, t: t + q.tohum, tohum: q.tohum, arka: true, basEk: agizAl(q, n).o * 2.5 }); const c = D.c; c.setTransform(1, 0, 0, 1, 0, 0); c.filter = `blur(${4.5 * D.R}px) brightness(.72)`; c.drawImage(T, 0, 0, D.W, D.H); c.filter = 'none'; }
function gokCiz(t, k) { const c = D.c, W = D.W, H = D.H, P = D.m.P, r = tohumlu(D.is.mekan.tohum || 'gok'), gece = D.is.saat === 'gece';
  if (!D.gok) { const G = D.gok = tuval(W, H), c = G.getContext('2d'), g = c.createLinearGradient(0, 0, 0, H * .72); P.gok.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (gece && !(D.is.hava || '').match(/yagmur|sis/)) { for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(220,230,255,${.25 + .5 * r()})`; c.fillRect(r() * W, r() * H * .5, 1.8 * D.R, 1.8 * D.R); } }
  if (P.gunes || gece) { const x = W * .74, y = H * (gece ? .17 : .4), R = (gece ? 42 : 64) * D.R, g = c.createRadialGradient(x, y, R * .6, x, y, R * 7); g.addColorStop(0, saydam(P.gunes || '#c9d6ea', .5)); g.addColorStop(1, saydam(P.gunes || '#c9d6ea', 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = P.gunes ? '#ffe9c4' : '#dde5ee'; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); } }
  c.drawImage(D.gok, 0, 0);
  if (!D.bulut) { const B = D.bulut = tuval(W / 2, H / 4), b = B.getContext('2d'), q = .5; b.filter = `blur(${7 * D.R}px)`; for (let i = 0; i < 13; i++) { const x = r() * W * q, y = H * (.04 + r() * .36) * q, w = W * (.12 + r() * .2) * q, h = (16 + r() * 26) * D.R * q; b.fillStyle = saydam(karis(P.gok[i % 2 ? 2 : 0], P.pus, .3), .5); b.beginPath(); for (let j = -3; j <= 3; j++) { b.moveTo(x + j * w * .3 + w * .24, y); b.ellipse(x + j * w * .3, y - Math.abs(Math.cos(j * 1.3 + i)) * h * .7, w * .24, h * (1.1 - Math.abs(j) * .22), 0, 0, TAU); } b.fill(); } }
  const kx = (t * 6 * D.R) % W; c.drawImage(D.bulut, kx, 0, W, H / 2); c.drawImage(D.bulut, kx - W, 0, W, H / 2); }
function isikCiz(k, isk, t) {
  const c = D.c, W = D.W, H = D.H, L = D.isikT, l = L.getContext('2d'), q = .25, ek = (x, y) => { const X = (x - k.x) * k.S, Y = (y - k.y) * k.S; return [W / 2 + X * Math.cos(k.a) - Y * Math.sin(k.a), H / 2 + X * Math.sin(k.a) + Y * Math.cos(k.a)]; };
  l.globalCompositeOperation = 'source-over'; l.fillStyle = D.is.ortam || D.m.ortam; l.fillRect(0, 0, L.width, L.height); l.globalCompositeOperation = 'lighter'; const parlak = [];
  for (const i of D.m.isik) { const [x, y] = ek(i.x, i.y), ti = i.ates ? 1 + gurultu(t * 8, 4) * .12 : 1, r = i.r * k.S * ti, g = l.createRadialGradient(x * q, y * q, 0, x * q, y * q, r * q); const ir = karis(i.renk, '#fff6ea', .34); g.addColorStop(0, saydam(ir, .85 * i.g)); g.addColorStop(.45, saydam(ir, .34 * i.g)); g.addColorStop(1, saydam(ir, 0)); l.fillStyle = g; l.fillRect(0, 0, L.width, L.height); parlak.push([x, y, r * (i.ates ? .5 : .7), i.renk, i.ates ? .34 : .1 * i.g]); }
  const huz = [];
  for (const o of D.is.karakterler) if (o.elde === 'fener' && isk[o.k]) { const b = isk[o.k], ox = b.x + b.el[0] * b.s, oy = b.y + b.el[1] * b.s, a = b.elA * D2R, dx = Math.sin(a) * b.yon, dy = Math.cos(a), [x, y] = ek(ox + dx * 17, oy + dy * 17), ac = Math.atan2(dy, dx) + k.a, u = 620 * k.S; huz.push([x, y, ac, u]); }
  const koni = (x, [a, b, ac, u], s, g0) => { x.save(); x.translate(a * s, b * s); x.rotate(ac); const g = x.createRadialGradient(0, 0, 0, 0, 0, u * s); g.addColorStop(0, `rgba(255,240,200,${g0})`); g.addColorStop(.5, `rgba(255,236,190,${g0 * .42})`); g.addColorStop(1, 'rgba(255,236,190,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, u * s, -.27, .27); x.fill(); x.restore(); };
  for (const h of huz) { l.filter = 'blur(5px)'; koni(l, h, q, .95); l.filter = 'none'; }
  for (const z of D.is.simsek || []) { const u = t - z; if (u > 0 && u < .5) { l.fillStyle = `rgba(200,215,255,${(u < .08 || (u > .14 && u < .2) ? .9 : .5 * (1 - u / .5))})`; l.fillRect(0, 0, L.width, L.height); } }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.drawImage(L, 0, 0, W, H); c.imageSmoothingQuality = 'low'; c.globalCompositeOperation = 'screen';
  const hz = (X, Y, en, boy, a, renk, g0) => { c.save(); c.translate(X, Y); c.rotate(a); const g = c.createLinearGradient(0, 0, 0, boy); g.addColorStop(0, saydam(renk, g0)); g.addColorStop(1, saydam(renk, 0)); c.fillStyle = g; for (let e = 1; e > .25; e -= .09) { c.globalAlpha = .14; c.beginPath(); c.moveTo(-en * .5 * e, 0); c.lineTo(en * .5 * e, 0); c.lineTo(en * .95 * e, boy); c.lineTo(-en * .95 * e, boy); c.fill(); } c.restore(); }; // hacimli ışık huzmesi
  for (const i of D.m.isik) if (i.pencere) { const [x, y] = ek(i.x, i.y - 40); hz(x, y, 150 * k.S, 620 * k.S, .5 + gurultu(t * .1, i.x) * .03, i.renk, .2); }
  if (!D.m.ic && (D.m.P.gunes || D.is.saat === 'gece') && !(D.is.hava || '').includes('yagmur')) for (let i = 0; i < 5; i++) hz(W * (.5 + i * .17) - k.x * k.S * .12 % (W * .1), -H * .06, W * (.035 + .03 * (i % 3)), H * 1.05, .5, D.m.P.gunes || '#a9c0e6', (D.m.P.gunes ? .17 : .1) * (.75 + .25 * gurultu(t * .25, i)));
  for (const [x, y, r, renk, g0] of parlak) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, saydam(renk, g0)); g.addColorStop(1, saydam(renk, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); } for (const h of huz) koni(c, h, 1, .2); c.globalCompositeOperation = 'source-over';
}
function havaCiz(k, t) {
  const c = D.c, W = D.W, H = D.H, hv = D.is.hava || '', r = tohumlu('hava' + D.tohum), P = D.m ? D.m.P : SAATLER.gunduz, mod = (a, b) => ((a % b) + b) % b, px = k ? k.x * k.S * .5 : 0; c.setTransform(1, 0, 0, 1, 0, 0);
  if (hv.includes('sis')) for (let i = 0; i < 7; i++) { const w = W * (.7 + r() * .5), x = mod(r() * W * 2 + t * 22 * D.R * (1 + r()) - px * .4, W * 2) - W * .5, y = H * (.55 + r() * .45), g = c.createRadialGradient(0, 0, 0, 0, 0, w / 2); g.addColorStop(0, saydam(P.pus, .26)); g.addColorStop(1, saydam(P.pus, 0)); c.save(); c.translate(x, y); c.scale(1, .34); c.fillStyle = g; c.fillRect(-w / 2, -w / 2, w, w); c.restore(); }
  if (hv.includes('yagmur')) { c.lineCap = 'round'; for (let i = 0; i < 260; i++) { const z = .5 + r(), x = mod(r() * W * 1.2 - t * 260 * z * D.R - px * z * .3, W * 1.2), y = mod(r() * H * 1.2 + t * 2300 * z * D.R, H * 1.2) - H * .1; c.strokeStyle = `rgba(205,218,232,${.13 * z + .05})`; c.lineWidth = 1.7 * z * D.R; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7 * z * D.R, y + 58 * z * D.R); c.stroke(); } }
  const tane = (n, renk, hx, hy, s0, s1, al) => { for (let i = 0; i < n; i++) { const z = .4 + r(), s = lerp(s0, s1, r()) * D.R, x = mod(r() * W * 1.2 + t * hx * z * D.R + Math.sin(t * 1.3 + i) * 22 * D.R - px * z * .25, W * 1.1) - W * .05, y = mod(r() * H * 1.2 + t * hy * z * D.R, H * 1.1) - H * .05; c.fillStyle = saydam(renk, al * (.4 + .6 * r())); c.beginPath(); c.arc(x, y, s * z, 0, TAU); c.fill(); } };
  if (hv.includes('kar')) tane(150, '#eef3f7', -50, 150, 2, 6, .85); if (hv.includes('kul')) { tane(70, '#3a3634', 40, 50, 1.5, 4.5, .7); tane(26, '#ff8a3a', 60, -60, 1, 2.6, .9); } if (hv.includes('toz')) tane(44, '#f3e6c4', 12, -9, 1, 2.8, .32); if (hv.includes('yaprak')) tane(20, '#8a5a2a', 130, 120, 3, 6, .9);
}
function resimKare(t) { const is = D.is, c = D.c, W = D.W, H = D.H, u = yumusak(t / is.sure), hr = is.kamera || 'it', g = is.kameraGuc ?? 1; let z = 1.07, x = 0, y = 0; if (hr === 'it' || hr === 'sabit') z = 1.04 + .13 * g * u; if (hr === 'cek') z = 1.17 - .13 * g * u; if (hr.startsWith('kaydir') || hr === 'takip') { z = 1.16; x = (hr === 'kaydir_sol' ? -1 : 1) * (.5 - u) * .13 * W; } if (hr === 'yuksel' || hr === 'alcal') { z = 1.16; y = (hr === 'yuksel' ? -1 : 1) * (.5 - u) * .13 * H; } if (hr === 'el' || hr === 'sarsinti') { z = 1.1; x = gurultu(t * 1.4, 1) * W * .008; y = gurultu(t * 1.6, 2) * H * .008; } const s = Math.max(W / D.img.width, H / D.img.height) * z, iw = D.img.width * s, ih = D.img.height * s; c.drawImage(D.img, (W - iw) / 2 + x, (H - ih) / 2 + y, iw, ih); havaCiz(null, t); }
function son(t, n) {
  const is = D.is, c = D.c, W = D.W, H = D.H; c.setTransform(1, 0, 0, 1, 0, 0);
  if (!is.siyah) { // film: parlak alanların yayılması + gölgede soğuk, ışıkta sıcak renk
    const w = Math.ceil(W / 8), h = Math.ceil(H / 8), A = D.p1 || (D.p1 = tuval(w, h)), B = D.p2 || (D.p2 = tuval(w, h)), a = A.getContext('2d'), b = B.getContext('2d'); a.globalCompositeOperation = 'source-over'; a.drawImage(c.canvas, 0, 0, w, h); a.globalCompositeOperation = 'multiply'; a.drawImage(A, 0, 0); b.filter = `blur(${Math.max(1, 3.2 * D.R)}px)`; b.clearRect(0, 0, w, h); b.drawImage(A, 0, 0); c.globalCompositeOperation = 'screen'; c.globalAlpha = .34; c.drawImage(B, 0, 0, W, H);
    c.globalAlpha = 1; c.globalCompositeOperation = 'soft-light'; if (!D.renk) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,214,170,.16)'); g.addColorStop(1, 'rgba(24,38,70,.22)'); D.renk = g; } c.fillStyle = D.renk; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  }
  if (!D.ortu) { const O = D.ortu = tuval(W, H), o = O.getContext('2d'); const g = o.createRadialGradient(W / 2, H * .47, Math.min(W, H) * .42, W / 2, H / 2, Math.hypot(W, H) * .58); g.addColorStop(0, 'rgba(6,6,14,0)'); g.addColorStop(1, 'rgba(6,6,14,.4)'); o.fillStyle = g; o.fillRect(0, 0, W, H); const m = o.getImageData(0, 0, W, H), p = m.data, q = D.gren[0].getContext('2d').getImageData(0, 0, 256, 256).data, e = Math.max(1, 1.4 * D.R); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const z = (q[(((y / e) & 255) * 256 + ((x / e) & 255)) * 4] / 255 - .5) * 15, al = p[i + 3]; if (z < 0) p[i + 3] = Math.min(255, al - z); else if (al > z) p[i + 3] = al - z; else { p[i] = p[i + 1] = p[i + 2] = 255; p[i + 3] = z * .7; } } o.putImageData(m, 0, 0); }
  c.drawImage(D.ortu, 0, 0);
  if (is.yazi) { const yy = H * (is.yazi.y ?? (is.siyah ? .5 : D.dik ? .2 : .25)), a = clamp(t / .6) * clamp((is.sure - t) / .6), b = (D.dik ? 78 : 96) * D.R; c.globalAlpha = a; c.textAlign = 'center'; c.fillStyle = '#efe7d6'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 18 * D.R; c.font = `800 ${b}px "Inter","Segoe UI",Arial,sans-serif`; try { c.letterSpacing = (10 + t * 1.6) * D.R + 'px'; } catch { } let f = b; while (c.measureText(is.yazi.metin).width > W * .86 && f > 20) { f *= .93; c.font = `800 ${f}px "Inter","Segoe UI",Arial,sans-serif`; } c.fillText(is.yazi.metin, W / 2, yy); if (is.yazi.alt) { c.font = `500 ${b * .42}px "Inter","Segoe UI",Arial,sans-serif`; c.fillStyle = '#c9a77c'; c.fillText(is.yazi.alt, W / 2, yy + b * .85); } c.globalAlpha = 1; c.shadowBlur = 0; try { c.letterSpacing = '0px'; } catch { } }
  const A = is.acil || 0, B = is.kapan || 0; let s = 0; if (A) s = Math.max(s, 1 - t / A); if (B) s = Math.max(s, 1 - (is.sure - t - 1 / is.fps) / B); if (s > 0) { c.fillStyle = `rgba(0,0,0,${clamp(s)})`; c.fillRect(0, 0, W, H); }
  if (is.sinemaskop && !D.dik) { const b = Math.round((H - W / 2.2) / 2); c.fillStyle = '#000'; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b); }
}
window.hazirla = hazirla; window.kareAl = (n, k = .93) => { kare(n); return D.c.canvas.toDataURL('image/jpeg', k).slice(23); };
