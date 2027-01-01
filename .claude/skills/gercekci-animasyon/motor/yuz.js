// Yarı gerçekçi baş: yumuşak ışık lekeleri, tel tel saç, ıslak göz, dolgun dudak. Koordinat: cm, baş merkezi 0,0; yüz +x'e dönük (3/4).
'use strict';
const ara = (a, b, t) => a.map((v, i) => [lerp(v[0], b[i][0], t), lerp(v[1], b[i][1], t)]);
// Kılavuz eğriler arasında tel tel saç. g: [[kök, orta, uç], ...]
function teller(K, g, n, s, ad, o = {}) {
  const c = K.c, r = tohumlu(ad), j = o.j ?? .5, px = K.R / K.S, parlak = clamp(1.5 - rgb(s).reduce((a, b) => a + b) / 260); c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const u = (i + r()) / n * (g.length - 1), z = Math.min(g.length - 2, Math.floor(u)), q = ara(g[z], g[z + 1], u - z), b = r() * r(), ton = r();
    const renk = ton < .42 ? koyu(s, .25 + .5 * r()) : ton < .84 ? karis(s, '#a8714a', parlak * (.05 + .1 * r())) : acik(s, .1 + .13 * r());
    c.beginPath(); c.moveTo(q[0][0] + (r() - .5) * j, q[0][1] + (r() - .5) * j); const sa = (o.sal || 0) * (.6 + r() * .6);
    c.quadraticCurveTo(q[1][0] + (r() - .5) * j * 2.2 + sa * .4, q[1][1] + (r() - .5) * j * 2, q[2][0] + (r() - .5) * j * 3 + sa, q[2][1] + (r() - .5) * j * 3 * (o.uc ?? 1));
    c.strokeStyle = saydam(renk, .35 + .5 * r()); c.lineWidth = Math.max(px * .9, (.07 + .2 * b) * (o.w || 1)); c.stroke();
  }
}
function tutam(K, kok, orta, uc, w, s) { // sivrilen saç tutamı
  const dx = uc[0] - kok[0], dy = uc[1] - kok[1], u = Math.hypot(dx, dy) || 1, nx = -dy / u * w, ny = dx / u * w, c = K.c;
  c.beginPath(); c.moveTo(kok[0] + nx, kok[1] + ny); c.quadraticCurveTo(orta[0] + nx * .9, orta[1] + ny * .9, uc[0], uc[1]); c.quadraticCurveTo(orta[0] - nx * .9, orta[1] - ny * .9, kok[0] - nx, kok[1] - ny); c.closePath(); c.fillStyle = s; c.fill();
}
const SAC = { // b: dış biçim; g: tel kılavuzları; t: alna düşen tutamlar
  kisa: { b: [[-7.5, 2.2, 1], [-9.3, .6], [-10, -5], [-9, -11.4], [-4.4, -15.6], [1, -16.4], [6, -14.6], [8.9, -10.6], [9, -6.2, 1], [7.8, -8.8], [4.4, -9.8], [0, -9.4], [-3.8, -8.4], [-5.8, -5.4], [-6.4, -2]], g: [[[8.6, -7], [8.6, -11.6], [4, -15]], [[5, -9.6], [4, -13.6], [-2, -15.8]], [[0, -9.2], [-2, -12.8], [-7.4, -12.4]], [[-4, -8.2], [-7, -9.4], [-9.8, -6]], [[-6, -4.6], [-8, -4.4], [-9.4, -1]], [[-6.6, -2], [-7.8, -.6], [-8, 2]]] },
  daginik: { b: [[-7.4, 3, 1], [-9.4, 1], [-10.6, -5], [-10, -11.6], [-5.4, -16.4], [.6, -17.6], [6.4, -15.8], [9.8, -11.4], [9.5, -5.8, 1], [7.8, -8], [4.4, -9], [0, -8.6], [-3.8, -7.6], [-5.8, -5], [-6.4, -1.6]], g: [[[8.8, -6.4], [9.4, -11.6], [4, -16]], [[5, -8.8], [5, -13.6], [-1, -16.6]], [[0, -8.6], [-1, -13], [-6.6, -14.4]], [[-4, -7.6], [-7, -10], [-10.4, -7.6]], [[-6, -4.6], [-8.2, -4.6], [-10, -1]], [[-6.6, -2], [-7.8, -.4], [-8.2, 2.6]]],
    t: [[[-3.4, -13.6], [-6.6, -9.6], [-6.2, -3.6], 2.5], [[3.6, -14.6], [8.6, -12], [8.9, -5.4], 2.4], [[-1, -14.4], [-4.6, -10.4], [-3, -6.2], 2.7], [[2.6, -14.8], [5.8, -11.4], [6.6, -6.9], 2.6], [[1, -14.8], [.2, -10.6], [3.2, -6.9], 2.8], [[-5, -14], [-9.6, -16.4], [-11.4, -12.4], 1.9], [[0, -15.4], [3, -18.6], [6.8, -17], 1.9], [[-8, -9], [-11, -6.4], [-10.6, -2], 1.7]] },
  at_kuyrugu: { b: [[-7.6, 1.6, 1], [-9.4, -1], [-9.8, -6], [-8.2, -12], [-3, -15.6], [3.4, -15.4], [7.8, -11.8], [9, -5.4, 1], [7.9, -7.8], [5.4, -10.4], [2.4, -11.4, 1], [-2.6, -9.2], [-5.4, -5.4], [-6.6, -1]], g: [[[8.8, -5.8], [8.4, -12.4], [0, -14.8]], [[5.4, -10.2], [3, -14], [-7, -12.4]], [[2.4, -11.2], [-2, -13], [-8.8, -10.6]], [[-2.6, -9], [-6, -10], [-9.2, -9.4]], [[-5.4, -5.2], [-8, -6.4], [-9.4, -8]], [[-6.8, .8], [-8.4, -3], [-9.4, -7]]], t: [[[-4.6, -7.4], [-7.4, -2.6], [-6.5, 4.8], .34], [[7.4, -8.6], [9.7, -3.4], [8.7, 2.6], .3]] },
  uzun: { b: [[-8.4, 13], [-12, 6], [-11.6, -6], [-8, -13.4], [-2, -16.4], [4, -15.8], [8.6, -11.8], [10.2, -4], [10, 6], [9.2, 11, 1], [8.9, 1], [8.2, -5], [5.8, -9.4], [2.2, -11.8, 1], [-2.6, -8.8], [-6, -3], [-7, 5]], g: [[[3, -12.4], [9.9, -11], [9.7, 9]], [[2.3, -12.6], [10, -12], [10.2, 4]], [[2.2, -13], [-2, -16], [-10.6, -6]], [[2.2, -12.4], [-10, -15], [-11.4, 7]], [[1.6, -12.6], [-8, -10], [-9, 12.6]], [[1, -12.4], [-7, -8], [-7.6, 9]]] },
};
SAC.kut = { b: SAC.uzun.b.map(([x, y, q]) => y > 4 ? [x, lerp(4, 9, (y - 4) / 9) + 1, q] : [x, y, q]), g: SAC.uzun.g.map(([a, b, e]) => [a, b, [e[0], e[1] > 4 ? 9.6 : e[1]]]) }; SAC.topuz = { ...SAC.at_kuyrugu };
SAC.cocuk = { b: SAC.uzun.b.map(([x, y, q]) => [x, y > 4 ? 6 + y * .35 : y, q]), g: SAC.uzun.g.map(([a, b, e]) => [a, b, [e[0], e[1] > 4 ? 9.4 : e[1]]]), t: [[[2, -15], [-5.4, -12], [-6, -4.2], 2.2], [[2, -15], [-3.4, -11], [-3.8, -5], 2.2], [[2, -15], [8.6, -12], [8, -4.8], 2], [[2, -15], [-.6, -11], [-1, -4.9], 2.3], [[2, -15], [5.6, -11.6], [5.6, -5], 2.3], [[2, -15], [2.4, -11], [2.4, -5.1], 2.4]] };

function sacArka(K, k, boyun, p, d) {
  const s = k.sac, sal = Math.sin(d.t * 1.6 + d.tohum) * 1.1 + (d.poz.salin || 0) * 1.5, x = boyun[0], y = boyun[1] - 15, c = K.c, ad = 'arka' + d.tohum;
  const kutle = (b, g, n) => { K.sekil(b, koyu(s, .42), .6); c.save(); K.yol(b); c.clip(); teller(K, g, n, koyu(s, .14), ad, { j: .9, uc: 1.4 }); c.restore(); teller(K, g, 14, s, ad + 'u', { j: 1.7, uc: 1.3, w: .6 }); };
  if (k.sacTipi === 'uzun') kutle([[x - 10, y - 10], [x + 7, y - 8], [x + 8, y + 10], [x + 6 + sal, y + 23], [x - 4 + sal, y + 30], [x - 13 + sal * 1.5, y + 26], [x - 12, y + 4]], [[[x - 9, y - 9], [x - 13, y + 8], [x - 12 + sal * 1.5, y + 27]], [[x - 4, y - 10], [x - 6, y + 10], [x - 4 + sal, y + 30]], [[x + 5, y - 8], [x + 7, y + 8], [x + 5 + sal, y + 23]]], 130);
  if (k.sacTipi === 'kut') { const b = k.yas < 13 ? 1.5 : 1.06; kutle([[x - 11 * b, y - 8], [x + 8 * b, y - 8], [x + 8 * b, y + 8 * b], [x - 2, y + 10.5 * b], [x - 11.5 * b + sal * .5, y + 10 * b]], [[[x - 10 * b, y - 8], [x - 12 * b, y], [x - 11 * b, y + 10 * b]], [[x + 7 * b, y - 8], [x + 8 * b, y], [x + 7 * b, y + 8 * b]]], 110); }
  if (k.sacTipi === 'at_kuyrugu') { const q = [x - 10, y - 9]; kutle([[q[0] + 2, q[1] - 2.4], [q[0] - 3, q[1] - 2.2], [q[0] - 7.4 + sal * .5, q[1] + 5], [q[0] - 7.6 + sal * 1.4, q[1] + 17], [q[0] - 4.4 + sal * 2.2, q[1] + 29, 1], [q[0] - 2 + sal * 1.4, q[1] + 16], [q[0] - 1.4 + sal * .4, q[1] + 6], [q[0] + 2, q[1] + 2]], [[[q[0] + 1, q[1] - 2], [q[0] - 10.6 + sal, q[1] + 4], [q[0] - 5.4 + sal * 2.2, q[1] + 27]], [[q[0] + 1, q[1] + 1], [q[0] - 3.4 + sal, q[1] + 9], [q[0] - 4 + sal * 2.2, q[1] + 28]]], 190); K.uzuv([q[0] + 1, q[1] - 2.6], [q[0] + .6, q[1] + 2.2], 1.1, 1.1, '#2a2024', 1, .6); }
  if (k.sacTipi === 'topuz') { K.sekil([[x - 9, y - 18], [x - 14, y - 17], [x - 15, y - 11], [x - 11, y - 7.5], [x - 6.5, y - 11]], koyu(s, .2), .6); teller(K, [[[x - 9, y - 17.5], [x - 15.6, y - 15], [x - 11.5, y - 8]], [[x - 8, y - 15], [x - 11, y - 13], [x - 8, y - 9]]], 46, s, ad, { j: .5 }); }
}

function basCiz(K, k, ten, tG, d, kadin, hasta) {
  const c = K.c, yasli = k.yas > 52, cocuk = k.yas < 13, f = d.ifade, s = hasta ? karis(k.sac, '#55564c', .3) : k.sac, t = d.t, aks = k.aksesuar || [], ad = 'bas' + d.tohum, cn = k.cene || 1, sonuk = hasta ? .35 : 1;
  const G = karis(koyu(ten, .5), '#4a1d1a', hasta ? 0 : .3), sicak = hasta ? '#6d5a66' : '#b04a38', isik = '#ffe9cf';
  if (d.arka) return arkaBas(K, k, ten, s, d, aks);
  const kafa = cocuk ? [[-9.2, -4], [-9.2, 2], [-7.6, 7.2], [-3.4, 10.8], [1.8, 11.7], [5.8, 10], [8.4, 5.6], [8.6, 1.4], [8.7, -4], [6.4, -11.6], [-1, -14], [-7.6, -11]]
    : kadin ? [[-8.8, -4], [-8.5, 1.5], [-6.9 * cn, 6.4], [-3, 10.5], [.8, 12.5], [3.5, 12.6], [5.9 * cn, 10.4], [7.6, 6.4], [8.5, 2.6], [8, -.9], [8.5, -4.2], [6.2, -11.6], [-1, -14], [-7.4, -11]]
    : [[-9, -4], [-8.7, 2], [-7.6 * cn, 7], [-4.4 * cn, 10.6], [-.4, 12.9], [3.8, 13.1], [6.4 * cn, 11], [7.9, 6.6], [8.9, 2.4], [8.2, -.9], [8.9, -4], [6.4, -11.8], [-1, -14], [-7.6, -11]];
  // kulak
  K.sekil([[-8, -2.2], [-9.8, -3.1], [-10.8, -1.2], [-10.3, 1.4], [-9.1, 3.9], [-8, 3.6]], koyu(ten, .2), .7); K.leke(-9.2, .2, 1.1, 2, G, .75); K.cizgi([[-9.6, -2], [-10.1, -.6], [-9.5, 1.2]], .5, saydam(G, .7));
  K.sekil(kafa, ten, .95, () => {
    K.leke(-10.5, 2, 9.4, 17, G, .95); K.leke(-5.6, 9.6, 6.6, 5.4, G, .6, .7); K.leke(3, 15, 9, 4.6, G, .75); K.leke(9.8, 3, 3.2, 12, G, .42); K.leke(0, -12.6, 11, 5.6, G, .55); // şakak, çene altı, saç gölgesi
    K.leke(3, -6.2, 6, 3.4, isik, .3); K.leke(-3.8, 3.2, 3.2, 2, isik, .24, -.4); K.leke(7.1, 2.8, 1.5, 1.6, isik, .26); K.leke(3.2, 11.2, 2.3, 1.5, isik, .22); // alın, elmacık, çene
    K.leke(-2.8, 5, 3.9, 2.9, sicak, kadin || cocuk ? .25 : .15); K.leke(7, 4.8, 2, 2.6, sicak, kadin || cocuk ? .24 : .15); K.leke(4.6, 4, 2, 1.5, sicak, .22);
    K.leke(-1.5, -1.1, 3.6, 2.5, G, hasta ? .95 : .52); K.leke(5.7, -1.1, 2.6, 2.4, G, hasta ? .95 : .52); K.leke(2.1, -1.6, 1.3, 2.5, G, .5); // göz çukuru, burun kökü
    if (!cocuk) { K.leke(1.9, 2, 1.25, 3.7, G, .5, -.12); K.leke(-1.3, 2, 2.5, .8, G, yasli || f.goz < .6 ? .55 : .24, .12); K.leke(5.6, 1.9, 1.7, .7, G, yasli ? .5 : .22); }
    const r = tohumlu(ad + 'c'); for (let i = 0; i < 110; i++) { const x = -8 + r() * 17, y = -11 + r() * 23; c.fillStyle = r() > .45 ? saydam(G, .1 + .1 * r()) : saydam(isik, .1); c.beginPath(); c.arc(x, y, .07 + r() * .13, 0, TAU); c.fill(); } // gözenek
    if (k.cil) for (let i = 0; i < 34; i++) K.leke(-4 + r() * 12, 1.2 + r() * 3, .26, .22, '#8a4a2c', .5);
    if (k.sakal === 'kirli') { K.leke(1.2, 10.8, 7.6, 4.6, koyu(s, .1), .42); K.leke(-5.4, 6, 2.8, 5, koyu(s, .1), .3, -.35); K.leke(3.2, 6.2, 3, .9, koyu(s, .1), .34); for (let i = 0; i < 1100; i++) { const u = r(), x = -7.6 + u * 15.4, y = 5.7 + r() * 7.4; if (y < 6.3 + Math.abs(x - 3) * .12 && r() > .4 || (Math.abs(x - 2.9) < 2.9 && Math.abs(y - 7.9) < 1.15) || x < -3 && y < 8 && r() > .55) continue; c.strokeStyle = saydam(koyu(s, .2 + r() * .4), .3 + .35 * r()); c.lineWidth = .075; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * .25, y + .14 + r() * .2); c.stroke(); } }
    if (hasta) { K.leke(-3, 6, 4, 4, '#2c2436', .4); K.leke(6, 8, 3, 3, '#2c2436', .4); for (let i = 0; i < 7; i++) { let x = -6 + r() * 12, y = -6 + r() * 15; const q = [[x, y]]; for (let j = 0; j < 3; j++) q.push([x += (r() - .5) * 2.4, y += .5 + r() * 1.5]); K.cizgi(q, .5, 'rgba(58,38,66,.5)'); } }
  }, .55);
  const bu = cocuk ? .74 : kadin ? .9 : 1; c.save(); c.translate(3.9, 4.6); c.scale(bu, bu); c.translate(-3.9, -4.6); K.S *= bu;
  // burun: kontur yok; sırt ışığı, uç, kanat, delik
  if (!cocuk) { K.kivrim([[3.5, -1.4], [3.8, .8], [4.3, 2.6]], .8, .5, isik); K.kivrim([[4.9, -.2], [5.3, 1.6], [5.9, 3]], 1, .55, G); }
  K.leke(4.7, 3.4, 1.15, .95, isik, .42); K.leke(3.9, 5.2, 2.5, .85, G, .8); K.kivrim([[2, 3.1], [1.5, 4], [1.9, 4.8], [2.6, 4.7]], .55, .95, G); K.kivrim([[5.9, 3], [6.25, 3.9], [5.8, 4.7], [5.1, 4.9]], .5, 1, G);
  for (const [x, w] of [[3, .62], [5, .5]]) { c.save(); c.translate(x, 4.72); c.rotate(x < 4 ? -.22 : .2); c.fillStyle = saydam(koyu(G, .6), .85); c.beginPath(); c.ellipse(0, 0, w, .27, 0, 0, TAU); c.fill(); c.restore(); }
  K.S /= bu; c.restore(); K.kivrim([[3.7, 5.6], [3.5, 6.6]], .9, .32, G);
  if (k.yas > 30) { const a = clamp((k.yas - 26) / 40, .18, .9); K.kivrim([[1.4, 4.7], [-.3, 6.2], [-.9, 8]], .9, a, G); K.kivrim([[6.7, 4.9], [7.3, 6.3], [7.1, 7.6]], .6, a, G); }
  if (k.yas > 42 || f.ic > .9) for (const y of yasli ? [-6.6, -7.8, -9] : [-6.9, -8]) K.kivrim([[-3, y + .35], [1.5, y - .25], [6.2, y + .2]], .5, yasli ? .6 : .26, G);
  if (f.ic < -.5) { K.kivrim([[2.2, -4.4], [1.9, -2.7]], .5, .6, G); K.kivrim([[3.5, -4.3], [3.5, -2.9]], .42, .5, G); }
  // gözler
  const kirp = (() => { const P = 3.1 + (d.tohum % 1.7), u = (t + d.tohum * 1.3) % P; return hasta ? 1 : u < .18 ? Math.abs(u - .09) / .09 : 1; })();
  const ac = clamp(f.goz * kirp, .03, 1.4), bx = clamp(d.bakX || 0, -1, 1) * .5, by = (d.bakY || 0) * .36, gs = cocuk ? 1.3 : kadin ? 1.1 : 1;
  for (const [x, w, kn] of [[-1.5, 2.08 * gs, -1], [5.75, 1.6 * gs, 1]]) {
    const y = -.5, h = 1.04 * ac * gs, dis = .2 * (kadin ? 1.5 : 1), L = [x - w, y + (kn < 0 ? -dis : .3)], Rr = [x + w, y + (kn < 0 ? .3 : -dis)];
    const goz = () => { c.beginPath(); c.moveTo(...L); c.bezierCurveTo(x - w * .55, y - h * 1.3, x + w * .45, y - h * 1.3, ...Rr); c.bezierCurveTo(x + w * .5, y + h * .88, x - w * .5, y + h * .88, ...L); };
    const ust = () => { c.beginPath(); c.moveTo(...L); c.bezierCurveTo(x - w * .55, y - h * 1.3, x + w * .45, y - h * 1.3, ...Rr); };
    goz(); const g = c.createLinearGradient(x - w, 0, x + w, 0); const ak = hasta ? '#b9b596' : '#e2d9cf'; g.addColorStop(0, koyu(ak, .34)); g.addColorStop(.35, ak); g.addColorStop(.7, ak); g.addColorStop(1, koyu(ak, .3)); c.fillStyle = g; c.fill(); c.save(); goz(); c.clip();
    const ix = x + .25 + bx, iy = y - .08 + by, ir = .96 * gs, ig = c.createRadialGradient(ix, iy + .25, .1, ix, iy, ir), gz = hasta ? '#a9ab95' : k.goz; ig.addColorStop(0, acik(gz, .34)); ig.addColorStop(.55, gz); ig.addColorStop(.86, koyu(gz, .5)); ig.addColorStop(1, koyu(gz, .82)); c.fillStyle = ig; c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fill();
    const r = tohumlu(ad + 'i' + kn); for (let i = 0; i < 26; i++) { const a = r() * TAU; c.strokeStyle = saydam(r() > .5 ? acik(gz, .5) : koyu(gz, .5), .35); c.lineWidth = .05; c.beginPath(); c.moveTo(ix + Math.cos(a) * .42, iy + Math.sin(a) * .42); c.lineTo(ix + Math.cos(a) * ir * .86, iy + Math.sin(a) * ir * .86); c.stroke(); }
    if (!hasta) { c.fillStyle = '#080607'; c.beginPath(); c.arc(ix, iy, .41 * gs, 0, TAU); c.fill(); }
    const sg = c.createLinearGradient(0, y - h * 1.02, 0, y + h * .25); sg.addColorStop(0, 'rgba(18,8,10,.72)'); sg.addColorStop(1, 'rgba(18,8,10,0)'); c.fillStyle = sg; c.fillRect(x - 4, y - 3, 8, 6); // kapak gölgesi
    if (!hasta) { c.fillStyle = 'rgba(255,252,244,.95)'; c.beginPath(); c.ellipse(ix + .36, iy - .36, .2, .24, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(ix - .36, iy + .38, .13, 0, TAU); c.fill(); }
    if (kn < 0) K.leke(x + w - .1, y + .28, .42, .34, '#b8605a', .8); c.restore();
    ust(); c.strokeStyle = saydam('#1a0e0d', .92); c.lineWidth = K.kal(kadin ? .74 : .52); c.lineCap = 'round'; c.stroke(); // üst kirpik dibi
    c.beginPath(); c.moveTo(...L); c.bezierCurveTo(x - w * .5, y + h * .88, x + w * .5, y + h * .88, ...Rr); c.strokeStyle = saydam(G, .62); c.lineWidth = K.kal(.32); c.stroke();
    K.kivrim([[x - w * .8, y + h * .8 + .28], [x, y + h * .8 + .42], [x + w * .8, y + h * .8 + .22]], .34, .2, isik);
    if (ac > .3) K.kivrim([[L[0] + .05, y - h * .72 - .36], [x - w * .1, y - h * .98 - .6], [Rr[0] - .1, y - h * .7 - .34]], .5, .95, G); // kapak kıvrımı
    if (!hasta) for (let i = 0; i < (kadin ? 15 : 9); i++) { const u = (i + .5) / (kadin ? 15 : 9), b = 1 - u, px = b * b * b * L[0] + 3 * b * b * u * (x - w * .55) + 3 * b * u * u * (x + w * .45) + u ** 3 * Rr[0], py = b * b * b * L[1] + 3 * b * u * (y - h * 1.3) + u ** 3 * Rr[1], yn = (u - .5) * 2, l = (kadin ? .5 : .24) * (.6 + .6 * (kn < 0 ? b : u)) * (ac > .3 ? 1 : .8), yy = ac > .3 ? -1 : .7; c.strokeStyle = 'rgba(18,10,10,.85)'; c.lineWidth = .065; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + yn * l * .4, py + yy * l * .4, px + yn * l * .9, py + yy * l * .75); c.stroke(); }
    // kaş: tel tel
    const ky = y - 2.55 - (f.ksY || 0) - Math.max(0, f.goz - 1) * .8, iK = ky - f.ic * .6, dK = ky - f.dis * .58, kk = (cocuk ? .3 : kadin ? .34 : .58) * (k.kas || 1), ikx = kn < 0 ? x + w * .98 : x - w * .9, dkx = kn < 0 ? x - w * 1.22 : x + w * 1.05, kr = yasli ? karis(s, '#8c8780', .3) : koyu(s, .12), kc = q => [lerp(ikx, dkx, q), lerp(iK, dK, q) - Math.sin(Math.PI * Math.min(1, q * .86 + .06)) * .62];
    K.kivrim([kc(.04), kc(.35), kc(.65), kc(.97)], kk * 2, .85, kr); const rk = tohumlu(ad + 'k' + kn); for (let i = 0; i < 64; i++) { const q = rk(), z = kc(q), yk = kk * (1 - .72 * q * q), yy = (rk() - .5) * 2 * yk, yo = kn < 0 ? -1 : 1, l = .42 + .4 * rk(); c.strokeStyle = saydam(koyu(kr, rk() * .4), .6 + .35 * rk()); c.lineWidth = .12; c.beginPath(); c.moveTo(z[0], z[1] + yy); c.lineTo(z[0] + yo * l * (.35 + .65 * q), z[1] + yy - l * (1 - q) * .62 + q * .1); c.stroke(); }
  }
  // ağız
  const o = clamp(Math.max(d.agiz.o, f.ac || 0)), yv = d.agiz.r, mx = 3, my = 7.95 - o * .1, mw = lerp(2.55, 1.55, yv) * (kadin ? .96 : 1.04), h = o * lerp(1.9, 1.7, yv), ko = f.kose * .5, dl = (kadin ? .74 : .5) * (1 + yv * .25), dk = hasta ? '#5d4a50' : k.dudak || (kadin ? karis(ten, '#a8333a', .5) : karis(ten, '#8e3a34', .36));
  const sl = [mx - mw, my - ko], sg2 = [mx + mw * .86, my - ko], uA = my - h * .34, aA = my + h * .7;
  if (o > .05) { c.beginPath(); c.moveTo(...sl); c.bezierCurveTo(mx - mw * .5, uA - .12, mx + mw * .4, uA - .12, ...sg2); c.bezierCurveTo(mx + mw * .5, aA + .18, mx - mw * .5, aA + .18, ...sl); c.fillStyle = '#1e0809'; c.fill(); c.save(); c.clip(); c.fillStyle = hasta ? '#8d8560' : '#ddd3c5'; c.beginPath(); c.ellipse(mx + .1, uA - .15, mw * .74, .28 + h * .3, 0, 0, TAU); c.fill(); K.leke(mx - mw * .7, uA + .2, .9, 1, '#1e0809', .7); K.leke(mx + mw * .7, uA + .2, .7, 1, '#1e0809', .7); K.leke(mx, aA + .25, mw * .72, .3 + h * .42, '#9a4742', .95); c.restore(); }
  const dudak = (yol, a0, a1, r0, r1) => { c.beginPath(); yol(); c.closePath(); const g = c.createLinearGradient(0, a0, 0, a1); g.addColorStop(0, r0); g.addColorStop(1, r1); c.fillStyle = g; c.fill(); };
  dudak(() => { c.moveTo(...sl); c.bezierCurveTo(mx - mw * .5, uA - dl * .75, mx - .7, uA - dl * 1.28, mx + .15, uA - dl * .86); c.bezierCurveTo(mx + .8, uA - dl * 1.26, mx + mw * .5, uA - dl * .7, ...sg2); c.bezierCurveTo(mx + mw * .4, uA - .02, mx - mw * .5, uA - .02, ...sl); }, uA - dl, uA + .1, dk, koyu(dk, .36));
  dudak(() => { c.moveTo(...sl); c.bezierCurveTo(mx - mw * .5, aA + .1, mx + mw * .5, aA + .1, ...sg2); c.bezierCurveTo(mx + mw * .5, aA + dl * 1.5, mx - mw * .5, aA + dl * 1.55, ...sl); }, aA, aA + dl * 1.2, acik(dk, .1), koyu(dk, .2));
  K.leke(mx + .35, aA + dl * .58, .95, .28, isik, hasta ? .1 : kadin ? .5 : .24); K.leke(mx, aA + dl + .95, 2.1, .7, G, .62); K.leke(...sl, .5, .5, G, .9); K.leke(...sg2, .42, .45, G, .8); if (o <= .05) K.kivrim([sl, [mx - .6, my + .1], [mx + .2, my - .02], sg2], .3, 1.9, '#2c0d0d');
  if (k.sakal === 'sakal') sakalCiz(K, s, ad, mx, my, h);
  if (k.yara) { const q = (k.yara === 'sol') === (d.yon === 1) ? [[7.5, 2], [7.2, 4], [7.5, 5.8]] : [[-4.8, 1.6], [-3.6, 4], [-3.2, 6.4]]; K.kivrim(q, .8, .6, '#7d332c'); K.kivrim(q, .26, .7, '#c98d78'); const m = q[1]; K.kivrim([[m[0] - .8, m[1] - .2], [m[0] + .8, m[1] - .6]], .3, .7, '#7a2f2a'); }
  if (hasta) { K.kivrim([[3.2, 9.6], [2.8, 11.2], [3, 13]], .8, 1, '#3d0f0e'); }
  sacOn(K, k, s, d, aks.includes('bere'), ad);
  if (aks.includes('gozluk')) { for (const [x, w] of [[-1.5, 2.9], [5.8, 2.25]]) { c.beginPath(); c.ellipse(x, -.2, w, 2.4, 0, 0, TAU); const g = c.createLinearGradient(x - w, -2.6, x + w, 2.4); g.addColorStop(0, 'rgba(215,232,240,.3)'); g.addColorStop(.45, 'rgba(200,220,230,.05)'); g.addColorStop(1, 'rgba(215,232,240,.16)'); c.fillStyle = g; c.fill(); c.strokeStyle = '#2a2422'; c.lineWidth = .34; c.stroke(); c.strokeStyle = 'rgba(230,210,180,.5)'; c.lineWidth = .1; c.beginPath(); c.ellipse(x, -.2, w, 2.4, 0, -2.4, -.8); c.stroke(); } c.strokeStyle = '#2a2422'; c.lineWidth = .36; for (const q of [[1.4, -.7, 2.5, -1.1, 3.55, -.7], [-4.4, -.6, -7, -1, -9.2, -1.3]]) { c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(q[2], q[3], q[4], q[5]); c.stroke(); } }
  if (aks.includes('bere')) bereCiz(K, k);
  K.kivrim([[8.6, -4], [8.1, -.9], [8.7, 2.4], [7.6, 6.6], [6, 10.6]], .55, .5, '#ffdcae'); // kenar ışığı
}
function sakalCiz(K, s, ad, mx, my, h) {
  const c = K.c, b = [[-9, .4], [-7.4, 3.4], [-5, 5.8], [-1.6, 6.2], [1, 5.9], [3.2, 5.75], [5.4, 5.9], [7.2, 5.4], [8.7, 2], [8.9, 7], [7.4, 12.2], [4, 15.4 + h * .4], [0, 15], [-4.4, 12.6], [-8, 8]]; c.save(); c.beginPath(); c.rect(-20, -20, 40, 50); c.ellipse(mx - .1, my + h * .2, 2.5, .95 + h * .55, 0, 0, TAU); c.clip('evenodd');
  K.yol(b); c.fillStyle = saydam(koyu(s, .34), .86); c.fill(); K.leke(-6, 9, 6, 7, '#0a0810', .5); teller(K, [[[-8.6, 1], [-8.6, 5], [-6.8, 9.6]], [[-6.4, 4.4], [-5.6, 8], [-4, 13]], [[-3, 6.2], [-2.6, 9.4], [-.6, 15]], [[1, 9.6], [1.4, 12], [2, 16]], [[4.4, 9.6], [4.6, 12], [4.2, 15.6]], [[7.2, 6], [7.6, 9], [6.6, 13]], [[8.4, 2.6], [8.8, 6], [7.8, 10]]], 330, s, ad + 's', { j: .7 }); teller(K, [[[3, 5.9], [1, 6.4], [-.6, 8.4]], [[3.1, 5.8], [2, 6.4], [1, 7.2]]], 46, s, ad + 'b', { j: .35 }); teller(K, [[[3.4, 5.9], [5.4, 6.3], [6.4, 8]], [[3.3, 5.8], [4.4, 6.3], [5, 7.1]]], 36, s, ad + 'd', { j: .35 }); c.restore();
}
function sacOn(K, k, s, d, bere, ad) {
  const tip = k.sacTipi, c = K.c; if (tip === 'kel') { K.leke(0, -11, 4, 2, '#fff0dc', .3); return; }
  if (tip === 'kazinmis') { const b = SAC.kisa.b; c.save(); K.yol(b); c.clip(); K.leke(-1, -11, 13, 9, koyu(s, .2), .6); const r = tohumlu(ad); for (let i = 0; i < 700; i++) { c.fillStyle = saydam(koyu(s, r() * .4), .5); c.fillRect(-11 + r() * 22, -17 + r() * 20, .13, .26); } c.restore(); return; }
  const q = k.yas < 13 && (tip === 'kut' || tip === 'uzun') ? SAC.cocuk : SAC[tip] || SAC.kisa, sal = Math.sin(d.t * 1.5 + d.tohum) * .25; if (bere && !['uzun', 'kut'].includes(tip)) { teller(K, [[[-6.6, -5], [-7.6, -2], [-7.6, 2.4]], [[-9, -5], [-9.4, -2], [-8.4, 1]]], 60, s, ad, { j: .4 }); return; }
  c.save(); c.translate(.25, .7); K.yol(q.b); c.fillStyle = 'rgba(40,14,12,.28)'; c.fill(); c.restore(); // saçın yüze düşen gölgesi
  K.yol(q.b); c.fillStyle = koyu(s, .36); c.fill(); c.save(); K.yol(q.b); c.clip(); teller(K, q.g, 330, s, ad, { j: .75 }); K.leke(-10, -5, 6, 14, '#06040a', .6); K.leke(3.4, -13.2, 5.4, 1.5, acik(s, .6), .22, .12); K.leke(-3.4, -12.4, 4, 1.2, acik(s, .6), .12, -.35); c.restore();
  const uzunMu = ['uzun', 'kut'].includes(tip); teller(K, uzunMu ? q.g.slice(2) : q.g, uzunMu ? 16 : 26, s, ad + 'u', { j: uzunMu ? .55 : 1.5, w: .55 });
  for (const [a, b, e, w] of q.t || []) { const E = [e[0] + sal, e[1]]; if (w > .6) { tutam(K, [a[0] + .2, a[1] + .4], [b[0] + .2, b[1] + .4], [E[0] + .15, E[1] + .4], w * .9, 'rgba(38,14,12,.22)'); tutam(K, a, b, E, w, koyu(s, .26)); } const g = [[[a[0] - w * .8, a[1]], [b[0] - w * .8, b[1]], E], [[a[0] + w * .8, a[1]], [b[0] + w * .8, b[1]], E]]; teller(K, g, w > .6 ? 46 : 8, s, ad + e[0], { j: w > .6 ? .5 : .22, uc: 1.2 }); }
}
function arkaBas(K, k, ten, s, d, aks) {
  const c = K.c, kafa = [[-8.8, -4], [-8.6, 2], [-7, 7.6], [-3.4, 10.6], [3.4, 10.6], [7, 7.6], [8.6, 2], [8.8, -4], [6.4, -11.8], [0, -14.2], [-6.4, -11.8]]; K.sekil(kafa, koyu(ten, .15), .8); for (const x of [-1, 1]) K.sekil([[x * 8.2, -2.4], [x * 10.1, -2.8], [x * 10.5, .6], [x * 9.2, 3.8], [x * 8.1, 3.2]], koyu(ten, .2), .7);
  if (k.sacTipi !== 'kel') { const ka = k.sacTipi === 'daginik' ? 1.08 : 1, b = [[-8.9 * ka, 1], [-9.8 * ka, -5], [-8.4 * ka, -12.4 * ka], [-3, -16.2 * ka], [3, -16.4 * ka], [8.4 * ka, -12.4 * ka], [9.8 * ka, -5], [8.9 * ka, 1], [6.6, 6.4], [3, 8.4], [-3, 8.4], [-6.6, 6.4]]; K.sekil(b, koyu(s, .32), .7); c.save(); K.yol(b); c.clip(); teller(K, [[[-1, -15], [-10, -12], [-8.6, 4]], [[-.6, -15], [-6, -8], [-4.6, 8]], [[0, -15], [0, -6], [0, 9]], [[.6, -15], [6, -8], [4.6, 8]], [[1, -15], [10, -12], [8.6, 4]]], 330, s, 'ense' + d.tohum, { j: .9 }); K.leke(-9, -2, 7, 15, '#06040a', .6); c.restore(); teller(K, [[[-4, 5], [-4, 7], [-4.6, 9.8]], [[4, 5], [4, 7], [4.6, 9.8]]], 40, s, 'uc' + d.tohum, { j: .9 }); if (k.sacTipi === 'daginik') for (const [x, y, e, f] of [[-5, -14, -9.6, -17], [1, -16, 3, -19.6], [6, -13, 11, -14.6], [-8, -8, -12, -7], [8, -6, 12, -4]]) { tutam(K, [x, y], [(x + e) / 2, (y + f) / 2 - .8], [e, f], 1.6, koyu(s, .26)); teller(K, [[[x - 1.3, y], [(x + e) / 2 - .9, (y + f) / 2 - .8], [e, f]], [[x + 1.3, y], [(x + e) / 2 + .9, (y + f) / 2 - .8], [e, f]]], 30, s, 'at' + x, { j: .4 }); } }
  if (aks.includes('bere')) bereCiz(K, k, true);
}
function bereCiz(K, k, arka) {
  const c = K.c, r = k.bereRenk || '#44332c', b = [[-10.3, -5], [-10, -11], [-5, -16.4], [2, -17.2], [7.8, -13], [9.8, -5.6], [0, -7]], bant = [[-10.7, -3.6], [-10.5, -7.6], [0, -9.4], [9.9, -8], [10.1, -4.8], [0, -5.9]], ky = arka ? 1.8 : 0; c.save(); c.translate(0, ky);
  for (const [q, h] of [[b, 0], [bant, 1]]) K.sekil(q, h ? acik(r, .05) : r, .7, () => { const z = tohumlu('yun'); K.leke(-10, -9, 9, 11, '#07060c', .7); K.leke(4, -14, 5, 3, '#ffe9cf', .2); for (let x = -10.4; x < 10.4; x += .72) { K.kivrim(h ? [[x, -9.6], [x, -3]] : [[x * .5, -17.4], [x * .95, -12], [x, -6]], .34, .8); for (let y = h ? -9 : -16; y < (h ? -3.6 : -7); y += .62) { c.fillStyle = saydam(z() > .5 ? acik(r, .25) : koyu(r, .4), .26); c.fillRect(x + .16, y, .4, .24); } } }); K.leke(0, -4.2, 10, 1.5, '#1a0a0a', .5); c.restore();
}
