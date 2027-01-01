// Kilitli karakter: bütün görünüş "cizim" kartından gelir; sahneler yalnız poz ve ifade değiştirebilir.
'use strict';
const POZLAR = { // açı: + ileri. kY/kU yakın/uzak kol [omuz, dirsek], bY/bU bacak [kalça, diz]
  dur: { g: 1, b: 0, kY: [-5, 14], kU: [7, 16], bY: [-5, 3], bU: [7, 5] },
  rahat: { g: -1, b: 2, kY: [-8, 20], kU: [4, 22], bY: [-8, 3], bU: [12, 14] },
  kavusuk: { g: -3, b: 3, kY: [-20, 116], kU: [14, -112], bY: [-6, 3], bU: [9, 6] },
  isaret: { g: 5, b: 0, kY: [-8, 18], kU: [84, 6], bY: [-9, 3], bU: [14, 12] },
  nisan: { g: 6, b: 4, kY: [58, 52], kU: [80, 16], bY: [-20, 8], bU: [24, 24] },
  tetikte: { g: 9, b: -3, kY: [6, 84], kU: [20, 92], bY: [-17, 16], bU: [24, 32] },
  el_goster: { g: -4, b: 0, kY: [48, 92], kU: [66, 76], bY: [-7, 3], bU: [9, 6] },
  anlat: { g: 2, b: 0, kY: [4, 62], kU: [12, 104], bY: [-6, 3], bU: [8, 6] },
  comel: { g: 22, b: -12, kY: [16, 46], kU: [30, 36], bY: [28, 128], bU: [88, 104] },
  otur: { g: 8, b: 0, kY: [26, 52], kU: [34, 50], bY: [82, 84], bU: [90, 88] },
  cokmus: { g: 26, b: 22, kY: [32, 62], kU: [40, 58], bY: [82, 84], bU: [90, 80] },
  korun: { g: -12, b: 8, kY: [88, 86], kU: [98, 74], bY: [-18, 20], bU: [18, 28] },
  savur: { g: 14, b: 0, kY: [128, 28], kU: [112, 38], bY: [-26, 10], bU: [30, 32] },
  hasta: { g: 15, b: 15, kY: [26, 14], kU: [46, 22], bY: [-9, 12], bU: [11, 18] },
  uzan: { g: 18, b: -6, kY: [66, 12], kU: [84, 8], bY: [-16, 12], bU: [20, 26] },
  bak_yukari: { g: -4, b: -20, kY: [-6, 14], kU: [8, 16], bY: [-5, 3], bU: [7, 5] },
};
const IFADELER = { // ic/dis kaş (+ yukarı), goz açıklık, kose ağız köşesi (+ gülümseme), ac taban açıklık
  notr: { ic: 0, dis: 0, goz: .86, kose: 0 }, kararli: { ic: -.8, dis: .2, goz: .76, kose: -.15 }, ofke: { ic: -1.5, dis: .7, goz: .8, kose: -.7 },
  korku: { ic: 1.3, dis: .1, goz: 1.3, kose: -.6, ac: .2 }, uzgun: { ic: 1.1, dis: -.7, goz: .68, kose: -.8 }, saskin: { ic: 1.1, dis: 1, goz: 1.34, kose: 0, ac: .3 },
  gulumse: { ic: .2, dis: .2, goz: .78, kose: .9 }, yorgun: { ic: .3, dis: -.4, goz: .54, kose: -.3 }, aci: { ic: 1, dis: -.9, goz: .34, kose: -.9, ac: .25 }, supheli: { ic: -.7, dis: .6, goz: .6, kose: -.3 },
};
const VARSAYILAN = { boy: 178, cinsiyet: 'e', yas: 35, ten: '#c98f6a', sac: '#2b211c', sacTipi: 'kisa', goz: '#5a4632', sakal: 'yok', ust: 'ceket', ustRenk: '#4c5347', icRenk: '#8b8577', altRenk: '#39404d', ayakRenk: '#2a211b', aksesuar: [] };

function karistir(a, b, t) { const k = {}; for (const i of Object.keys(a)) k[i] = Array.isArray(a[i]) ? a[i].map((v, j) => lerp(v, b[i][j], t)) : lerp(a[i], b[i], t); return k; }

// d: { kart, poz(nesne), ifade, yon(1/-1), agiz{o,r}, t, tohum, arka, elde, adim }
function karakterCiz(K, d) {
  const c = K.c, k = { ...VARSAYILAN, ...d.kart }, kadin = k.cinsiyet === 'k', cocuk = k.yas < 13, olcek = k.boy / 178, p = d.poz, t = d.t, hasta = k.tur === 'hasta';
  const ten = hasta ? karis(k.ten, '#7d8a70', .62) : k.ten, tG = koyu(ten, .34);
  const isk = {}; c.save(); c.scale(d.yon * olcek, olcek); K.S *= olcek;
  const nefes = Math.sin(t * (p.nefes || (hasta ? 1.1 : 1.9)) + d.tohum) * .6;
  const kalcaG = kadin ? 8 : 8.5, omuzG = (kadin ? 15.5 : 19.5) * (k.yapi === 'iri' ? 1.16 : k.yapi === 'ince' ? .9 : 1), UK = 29, AK = 26;
  const uc = (o, a, l) => [o[0] + Math.sin(a * D2R) * l, o[1] + Math.cos(a * D2R) * l];
  const bur = p.bur || 0, bacak = (kx, T) => { // ters kinematik: kalça + bilek hedefi -> diz
    const a = [kx - bur * .45, 0], dx = T.x - a[0], dy = p.ik.H - T.y, L = clamp(Math.hypot(dx, dy), 12, UB + AB - .15), y = Math.atan2(dx, dy), u = y + Math.acos(clamp((UB * UB + L * L - AB * AB) / (2 * UB * L), -1, 1)), b = [a[0] + Math.sin(u) * UB, Math.cos(u) * UB], e = [a[0] + Math.sin(y) * L, Math.cos(y) * L]; return [a, b, e, Math.atan2(e[0] - b[0], e[1] - b[1]) / D2R, T.a]; };
  const kx0 = kalcaX(k), bY = bacak(kx0[0], p.ik.T[0]), bU = bacak(kx0[1], p.ik.T[1]), kokY = -p.ik.H, kokX = p.ik.sx;
  c.translate(kokX, kokY);
  const g = p.g * D2R, GB = 53 + nefes * .4, dn = (x, y) => [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g)];
  const boyun = dn(1.5, -GB), omY = dn(-omuzG * .62 - bur * .9, -GB + 7 - nefes * .9), omU = dn(omuzG * .7 + bur * .9, -GB + 6.5 - nefes * .9);
  const kol = (o, [a, z]) => { const s = a + p.g * .25; const e = uc(o, s, UK), el = uc(e, s + z, AK); return [o, e, el, s + z]; };
  const kY = kol(omY, p.kY), kU = kol(omU, p.kU);
  const ust = k.ustRenk, uG = koyu(ust, .36), alt = k.altRenk, aG = koyu(alt, .36), kollu = k.ust !== 'yelek' && k.ust !== 'tisort';
  const ayak = (b, uzak) => { const [, , e, , th] = b; c.save(); c.translate(e[0], e[1]); c.rotate(th * D2R); const r = uzak ? koyu(k.ayakRenk, .3) : k.ayakRenk, bk = -Math.max(0, th) * .92 * D2R, n = (x, y, q) => { if (x > PARMAK) { const X = x - PARMAK, Y = y - TABAN; x = PARMAK + X * Math.cos(bk) - Y * Math.sin(bk); y = TABAN + X * Math.sin(bk) + Y * Math.cos(bk); } return q ? [x, y, q] : [x, y]; }; // parmak kökünden bükülen ayakkabı
    K.sekil([[-4.6, -7], [4, -7], [5.4, -1.4], n(11, 1.2), n(14, 4.4), n(13.4, 6.4, 1), [PARMAK, 6.4], [-5.5, 6.4, 1], [-6.2, 0]], r, .9); K.cizgi([[-5.6, 4.5], [3, 4.5], [PARMAK, 4.5], n(13.8, 4.5)], .5); c.restore(); };
  const bac = (b, uzak) => { const r = uzak ? koyu(alt, .3) : alt, gg = uzak ? koyu(alt, .5) : aG; ayak(b, uzak); K.uzuv(b[1], b[2], 6.6, 5.2, r, gg); K.uzuv(b[0], b[1], kadin ? 9.2 : 9, 6.8, r, gg); for (const q of [-4, 1.5, 6]) K.kivrim([[b[1][0] - 5, b[1][1] + q - 1], [b[1][0], b[1][1] + q + 1.4], [b[1][0] + 5.4, b[1][1] + q - .6]], 2.2, .5); for (const q of [.8, .9]) { const z = [lerp(b[1][0], b[2][0], q), lerp(b[1][1], b[2][1], q)]; K.kivrim([[z[0] - 4.6, z[1]], [z[0], z[1] + 1.4], [z[0] + 4.4, z[1] - .6]], 1.8, .45); } K.kivrim([[b[0][0] + 1, b[0][1] + 6], [b[0][0] + 5, b[0][1] + 11]], 2.4, .4); };
  const el = (ko, uzak) => { const [, , e, a] = ko; c.save(); c.translate(e[0], e[1]); c.rotate(-a * D2R); const r = uzak ? koyu(ten, .2) : ten, tut = d.elde && uzak !== !!d.eldeYakin; if (tut) eldeCiz(K, d.elde, t);
    K.uzuv([0, -4], [0, 2], 2.7, 3, r, 1, .4); K.sekil([[-3.3, -1.5], [3, -1.5], [3.7, 2.4], [3.3, 5.2], [-3.2, 5]], r, .5);
    for (let i = 0; i < 4; i++) { const x = -2.5 + i * 1.72, l = [3.4, 4.6, 4.9, 4][i]; if (tut) K.uzuv([x, 3.6], [x + .5, 5.2], .98, .9, koyu(r, .06 * (3 - i)), 1, .7); else { K.uzuv([x, 3.8], [x * .92 + .1, 4 + l * .62], .98, .9, r, 1, .55); K.uzuv([x * .92 + .1, 4 + l * .6], [x * .86 - .5, 4 + l * 1.15], .9, .74, r, 1, .55); } }
    K.uzuv([-2.6, .2], [-4.4, 3.4], 1.25, 1.05, r, 1, .6); K.uzuv([-4.4, 3.4], [-3.9, 6], 1.05, .85, r, 1, .6); c.restore(); };
  const omuz = (ko, r, rr) => { // omuz başı gövdeye karışır: üstte kontur yok, yalnız dış kenar ve koltuk altı
    const [a, b] = ko, dx = b[0] - a[0], dy = b[1] - a[1], u = Math.hypot(dx, dy) || 1, nx = -dy / u, ny = dx / u, ex = dx / u, ey = dy / u, s = nx > 0 ? 1 : -1, P = (q, v, w) => [a[0] + dx * q + s * nx * v, a[1] + dy * q + s * ny * v, w], c = K.c;
    const p = [[a[0] - ex * rr * .62, a[1] - ey * rr * .62], P(.04, rr * .8), P(.3, rr * .98), P(.7, 6.1), P(1, 5.5), [b[0] + ex * 4, b[1] + ey * 4], P(1, -5.5), P(.7, -6.2), P(.3, -rr * 1.02), P(.02, -rr * .86)];
    K.yol(p); const g = c.createLinearGradient(...P(.5, -rr).slice(0, 2), ...P(.5, rr).slice(0, 2)); g.addColorStop(0, koyu(r, .5)); g.addColorStop(.3, koyu(r, .2)); g.addColorStop(.62, acik(r, .05)); g.addColorStop(1, koyu(r, .26)); c.fillStyle = g; c.fill();
    K.kivrim([P(.26, rr * .9), P(.55, 6.3), P(1, 5.5)], 1.3, .75); K.cizgi([P(.3, rr * .98), P(.6, 6.4), P(1, 5.5)], .55, saydam(koyu(r, .7), .7)); K.cizgi([P(.06, -rr * .9), P(.3, -rr * 1.02), P(.7, -6.2), P(1, -5.5)], .55, saydam(koyu(r, .7), .7));
    K.kivrim([P(.02, -rr * .5), P(.1, 0), P(.24, rr * .8)], 1.1, .32); K.kivrim([P(.5, -5), P(.56, 0), P(.5, 4)], 2, .3); };
  const kolc = (ko, uzak) => { const r0 = kollu ? ust : ten, r = uzak ? koyu(r0, .26) : r0, gg = koyu(r0, uzak ? .5 : .36); el(ko, uzak); K.uzuv(ko[1], ko[2], 5.4, kollu ? 4.9 : 3.8, r, gg); omuz(ko, r, kadin ? 6.3 : 7.4); if (k.ust === 'tisort') K.uzuv(ko[0], [lerp(ko[0][0], ko[1][0], .45), lerp(ko[0][1], ko[1][1], .45)], 7.6, 6.9, uzak ? koyu(ust, .26) : ust, uG); if (kollu) { const D1 = ko[1], U = ko[0], E = ko[2], m = (u, v, q) => [lerp(u[0], v[0], q), lerp(u[1], v[1], q)]; for (const [q, w, s] of [[.84, 2.6, 1], [.95, 2, -1]]) { const z = m(U, D1, q); K.kivrim([[z[0] - 4.4, z[1] - 1.6 * s], [z[0], z[1] + .8], [z[0] + 4, z[1] - .6 * s]], w, .55); } for (const q of [.12, .3, .66]) { const z = m(D1, E, q); K.kivrim([[z[0] - 3.6, z[1] + 1], [z[0] + .4, z[1] - .7], [z[0] + 3, z[1] + .3]], 1.7, .42); } const z = m(D1, E, .9); K.cizgi([[z[0] - 3.9, z[1] - .3], [z[0], z[1] + .7], [z[0] + 3.9, z[1] - .3]], .8, saydam(koyu(r, .7), .8)); } };
  const aks = k.aksesuar || [];
  // --- uzaktan yakına
  kolc(kU, true); bac(bU, true); bac(bY, false);
  if (aks.includes('sirt_cantasi')) { c.save(); c.rotate(g); if (!d.arka) K.sekil([[-omuzG - 8, -46], [-omuzG + 4, -50], [-omuzG + 4, -8], [-omuzG - 7, -6], [-omuzG - 11, -22]], k.cantaRenk || '#5b4a34', 1, () => K.leke(-omuzG - 6, -10, 14, 22, '#07060c', .6)); c.restore(); }
  sacArka(K, k, boyun, p, d, dn);
  c.save(); c.rotate(g); // gövde
  const bel = kadin ? 12.5 : 15, etek = k.ust === 'palto' ? 34 : k.ust === 'parka' ? 12 : 4, gw = omuzG;
  const gov = [[-5, -GB - 1], [-gw + 3, -GB + 3], [-gw, -GB + 11], [-bel - 1, -26], [-bel - 1.5, 0], [-bel - (etek > 10 ? 4 : 1), etek], [bel + (etek > 10 ? 3 : 0), etek], [bel + 1, 0], [bel + (kadin ? 1.5 : .5), -22], [gw - .5, -GB + 17], [gw - 2, -GB + 4], [7.5, -GB - 1]];
  K.sekil(gov, ust, 1.1, cc => {
    if (!d.arka) { // açık ceket içi
      if (k.ust !== 'tisort' && k.ust !== 'kazak') { K.yol([[-1, -GB - 2, 1], [8.5, -GB - 2, 1], [9, -30], [7.5, etek + 2, 1], [0, etek + 2, 1], [1, -28]]); cc.fillStyle = k.icRenk; cc.fill(); cc.strokeStyle = INK; cc.lineWidth = K.kal(.8); cc.stroke(); K.cizgi([[4.6, -GB + 6], [4.2, -30], [3.8, etek]], .4, saydam(INK, .55)); }
    }
    K.leke(-gw, -26, gw * 1.05, 52, '#07060c', .62); K.leke(gw + 3, -18, 9, 46, '#07060c', .4); K.leke(4, -GB + 1, 15, 12, '#07060c', .78); K.leke(gw * .55, -GB + 13, 8, 12, '#fff0d8', .16); if (!d.arka) K.leke(4, -14, 6, 32, '#07060c', .3); // yanlar, çene altı, göğüs ışığı
    for (const q of [[[-gw + 4, -GB + 13], [-gw + 8, -34], [-gw + 7, -20]], [[-bel, -19], [-bel + 6, -15], [-2, -17]], [[-bel, -11], [-bel + 7, -8], [-1, -9]], [[gw - 2, -GB + 18], [gw - 5, -32], [10, -25]], [[bel, -13], [12, -10], [9, -12]], [[-gw + 7, -GB + 8], [-gw + 12, -GB + 15], [-4, -GB + 19]]]) K.kivrim(q, 3, .5);
  });
  if (!d.arka && k.ust !== 'tisort' && k.ust !== 'kazak') {
    K.sekil([[-5.5, -GB - 2], [0, -GB + 1], [-.5, -GB + 13, 1], [-6, -GB + 7], [-8, -GB + 1]], acik(ust, .1), .8); K.sekil([[9, -GB - 1], [13, -GB + 3], [12, -GB + 8], [9, -GB + 13, 1], [7.6, -GB + 3]], acik(ust, .1), .8);
    if (k.ust !== 'gomlek') { K.cizgi([[-gw * .62, -17], [-3.5, -15]], .6); K.cizgi([[-gw * .5, -16.6], [-gw * .46, -8]], .4, saydam(INK, .5)); }
    if (k.ust === 'yelek') for (const y of [-38, -28, -18]) K.cizgi([[-gw + 3, y], [-1, y + 1.5]], .5, saydam(INK, .7));
    if (k.ust === 'gomlek') for (const y of [-42, -32, -22, -12]) { K.cizgi([[-gw + 2, y], [0, y + 1]], .5, saydam(koyu(ust, .7), .5)); K.cizgi([[9, y + 1], [gw - 2, y]], .5, saydam(koyu(ust, .7), .5)); }
  }
  K.cizgi([[-bel + 1, -12], [-bel + 6, -9], [-bel + 9, -10]], .4, saydam(INK, .55)); K.cizgi([[-gw + 4, -GB + 18], [-gw + 9, -GB + 22]], .4, saydam(INK, .5));
  if (hasta) { const r = tohumlu(d.tohum + 'h'); for (let i = 0; i < 5; i++) { const x = lerp(-gw + 4, gw - 5, r()), y = lerp(-GB + 12, -6, r()); K.sekil([[x, y, 1], [x + 3, y + 2], [x + 1, y + 6, 1], [x - 2, y + 3]], i % 2 ? '#3a1512' : tG, .4); } }
  if (d.arka && aks.includes('sirt_cantasi')) { const r = k.cantaRenk || '#5b4a34'; K.sekil([[-13, -47], [13, -47], [15, -12], [12, -4], [-12, -4], [-15, -12]], r, 1, cc => { cc.fillStyle = koyu(r, .35); cc.fillRect(-18, -50, 13, 50); }); K.sekil([[-9, -24], [9, -24], [9, -8], [-9, -8]], acik(r, .07), .7); }
  else if (aks.includes('sirt_cantasi')) K.uzuv([-gw * .5, -GB + 3], [-gw * .58, -16], 1.7, 1.5, k.cantaRenk || '#5b4a34', null, .7);
  if (aks.includes('atki')) { const r = k.atkiRenk || '#8a2f26', s = Math.sin(t * 1.7 + d.tohum) * 1.4 + (p.salin || 0) * 1.3; K.sekil([[-8.5, -GB - 5], [9, -GB - 5], [10.5, -GB + 2], [3, -GB + 6], [-9, -GB + 3]], r, .9, () => { K.leke(-10, -GB, 9, 11, '#07060c', .7); K.leke(2, -GB - 6, 11, 5, '#07060c', .7); K.leke(5, -GB + .5, 5, 2.6, '#ffe9cf', .18); }); for (const q of [[[-8, -GB - 2], [0, -GB + 1], [9, -GB - 2]], [[-8, -GB + 1], [1, -GB + 4], [9.6, -GB + .5]], [[-7, -GB - 4], [2, -GB - 2], [8, -GB - 4]]]) K.kivrim(q, 1.5, .6); K.sekil([[2, -GB + 3, 1], [7.4, -GB + 2, 1], [8.6 + s * .4, -GB + 17], [8 + s, -GB + 27, 1], [2.2 + s, -GB + 26.4, 1], [2.4 + s * .4, -GB + 16]], r, .8); for (const x of [3.6, 5.2, 6.8]) K.kivrim([[x - .2, -GB + 4], [x + .4 + s * .4, -GB + 16], [x + s, -GB + 25]], .8, .6); for (let i = 0; i < 9; i++) K.cizgi([[2.4 + s + i * .68, -GB + 26.2], [2.3 + s * 1.15 + i * .7, -GB + 28.6]], .6, koyu(r, .2)); }
  c.restore();
  // boyun + baş
  const bas = [boyun[0] + Math.sin((p.g * .5 + p.b * .6) * D2R) * 13 + 1, boyun[1] - 13];
  if (!aks.includes('atki')) K.uzuv([boyun[0] - .6, boyun[1] + 4], [bas[0] - 2.2, bas[1] + 7], kadin ? 4 : 5.3, kadin ? 3.7 : 5, koyu(ten, .16), tG, .6);
  if (!aks.includes('atki')) { const X = (boyun[0] + bas[0]) / 2, Y = bas[1]; K.leke(X + 1.6, Y + 9, 6.4, 5.4, '#1c0c0e', .75); K.leke(X - 5.4, Y + 12, 4, 9, '#1c0c0e', .5); K.kivrim([[X - 3, Y + 8], [X - .6, boyun[1]], [X + 1.6, boyun[1] + 4]], 1.4, .45, '#2a1210'); K.kivrim([[X + 4, Y + 11], [X + 3.4, boyun[1] + 1], [X + 2.4, boyun[1] + 4]], 1, .35, '#2a1210'); }
  c.save(); c.translate(bas[0], bas[1] - 1); c.rotate((p.b * .75 + p.g * .3 + (d.basEk || 0)) * D2R); const bo = (cocuk ? 1.5 : 1.06); c.scale(bo, bo); K.S *= bo;
  basCiz(K, k, ten, tG, d, kadin, hasta); K.S /= bo; c.restore();
  kolc(kY, false);
  isk.bas = [bas[0], bas[1]]; isk.elU = kU[2]; isk.elUa = kU[3];
  K.S /= olcek; c.restore();
  const dd = q => [(q[0] + kokX) * olcek * d.yon, (q[1] + kokY) * olcek]; return { bas: dd(isk.bas), el: dd(isk.elU), elA: isk.elUa };
}

// baş, saç, sakal, bere: yuz.js
function eldeCiz(K, ad, t) { // el yerel ekseni: +y parmak yönü
  const c = K.c;
  if (ad === 'fener') { K.sekil([[-2, 1], [2, 1], [2, 12], [3.6, 17], [-3.6, 17], [-2, 12]], '#2c2f33', .8); c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(0, 17, 3.3, 1, 0, 0, TAU); c.fill(); }
  else if (ad === 'levye') { K.uzuv([0, -16], [0, 46], 1.5, 1.4, '#6f2a22', '#43150f', .8); K.cizgi([[0, 46], [1, 50], [5, 51]], 3); K.cizgi([[0, 46], [1, 50], [5, 51]], 1.8, '#6f2a22'); }
  else if (ad === 'tufek') { K.uzuv([0, -30], [0, -4], 4.4, 2.4, '#5d3b22', '#352013', .8); K.uzuv([0, -4], [0, 22], 2.5, 2, '#2e3134', '#191b1d', .8); K.uzuv([0, 22], [0, 62], 1, .9, '#2e3134', null, .8); }
  else if (ad === 'telsiz') { K.sekil([[-3, -3], [3.4, -3], [3.4, 11], [-3, 11]], '#25282b', .8); K.cizgi([[2, -3], [2.4, -13]], 1.1); c.fillStyle = Math.sin(t * 6) > 0 ? '#ff4a32' : '#5a1b14'; c.beginPath(); c.arc(-1, 0, .8, 0, TAU); c.fill(); }
  else if (ad === 'fotograf') { K.sekil([[-5, 4, 1], [6, 4, 1], [6, 18, 1], [-5, 18, 1]], '#d9cfb6', .8); K.sekil([[-3.6, 5.6, 1], [4.6, 5.6, 1], [4.6, 14.4, 1], [-3.6, 14.4, 1]], '#77705f', .4); c.fillStyle = '#3d382f'; for (const x of [-1.2, 2]) { c.beginPath(); c.arc(x, 9, 1.3, 0, TAU); c.fill(); c.fillRect(x - 1.4, 10.4, 2.8, 4); } }
  else if (ad === 'konserve') { K.sekil([[-4, 1, 1], [4, 1, 1], [4, 12, 1], [-4, 12, 1]], '#9c9a92', .8); c.fillStyle = '#9b3b2a'; c.fillRect(-3.8, 3.6, 7.6, 5.6); }
}
