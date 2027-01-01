// Kilitli karakter: bütün görünüş "cizim" kartından gelir; sahneler yalnız poz ve ifade değiştirebilir.
'use strict';
const POZLAR = { // açı: + ileri. kY/kU yakın/uzak kol [omuz, dirsek], bY/bU bacak [kalça, diz]
  dur: { g: 1, b: 0, kY: [-5, 14], kU: [7, 16], bY: [-5, 3], bU: [7, 5] },
  rahat: { g: -2, b: 2, kY: [-10, 24], kU: [12, 28], bY: [-8, 3], bU: [12, 14] },
  kavusuk: { g: -3, b: 3, kY: [-20, 116], kU: [14, -112], bY: [-6, 3], bU: [9, 6] },
  isaret: { g: 5, b: 0, kY: [-8, 18], kU: [84, 6], bY: [-9, 3], bU: [14, 12] },
  nisan: { g: 6, b: 4, kY: [58, 52], kU: [80, 16], bY: [-20, 8], bU: [24, 24] },
  tetikte: { g: 9, b: -3, kY: [6, 84], kU: [20, 92], bY: [-17, 16], bU: [24, 32] },
  el_goster: { g: -4, b: 0, kY: [48, 92], kU: [66, 76], bY: [-7, 3], bU: [9, 6] },
  anlat: { g: 2, b: 0, kY: [4, 62], kU: [12, 104], bY: [-6, 3], bU: [8, 6] },
  comel: { g: 24, b: -14, kY: [44, 36], kU: [58, 24], bY: [28, 128], bU: [88, 104] },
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
  const nefes = Math.sin(t * (hasta ? 1.1 : 1.9) + d.tohum) * .5;
  const kalcaG = kadin ? 8 : 8.5, omuzG = (kadin ? 15.5 : 19.5) * (k.yapi === 'iri' ? 1.16 : k.yapi === 'ince' ? .9 : 1), UB = 45, AB = 43, UK = 29, AK = 26;
  const uc = (o, a, l) => [o[0] + Math.sin(a * D2R) * l, o[1] + Math.cos(a * D2R) * l];
  const bacak = (kx, [h, z]) => { const a = [kx, 0], b = uc(a, h, UB), e = uc(b, h - z, AB); return [a, b, e, h - z]; };
  let bY = bacak(-kalcaG * .45, p.bY), bU = bacak(kalcaG * .55, p.bU);
  const dip = Math.max(bY[2][1], bU[2][1]) + 6, kokY = -dip + (d.ziplama || 0); // en alçak ayak hep yerde
  c.translate(0, kokY);
  const g = p.g * D2R, GB = 53 + nefes * .4, dn = (x, y) => [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g)];
  const boyun = dn(1.5, -GB), omY = dn(-omuzG * .62, -GB + 7), omU = dn(omuzG * .7, -GB + 6.5);
  const kol = (o, [a, z]) => { const s = a + p.g * .25; const e = uc(o, s, UK), el = uc(e, s + z, AK); return [o, e, el, s + z]; };
  const kY = kol(omY, p.kY), kU = kol(omU, p.kU);
  const ust = k.ustRenk, uG = koyu(ust, .36), alt = k.altRenk, aG = koyu(alt, .36), kollu = k.ust !== 'yelek' && k.ust !== 'tisort';
  const ayak = (b, uzak) => { const [, , e, a] = b; c.save(); c.translate(e[0], e[1]); c.rotate(clamp(-a * .55, -40, 32) * D2R); const r = uzak ? koyu(k.ayakRenk, .3) : k.ayakRenk; K.sekil([[-4.6, -7], [4, -7], [5, -1], [12, 1.5], [14, 5], [13, 6.4, 1], [-5.5, 6.4, 1], [-6, 0]], r, .9); K.cizgi([[-5, 4.4], [13.4, 4.4]], .5); c.restore(); };
  const bac = (b, uzak) => { const r = uzak ? koyu(alt, .3) : alt, gg = uzak ? koyu(alt, .5) : aG; ayak(b, uzak); K.uzuv(b[1], b[2], 6.6, 5.2, r, gg); K.uzuv(b[0], b[1], kadin ? 9.2 : 9, 6.8, r, gg); c.save(); K.cizgi([[b[1][0] - 4, b[1][1] - 1], [b[1][0] + 1, b[1][1] + 1.2], [b[1][0] + 5, b[1][1] - .5]], .45, saydam(INK, .6)); c.restore(); };
  const el = (ko, uzak) => { const [, , e, a] = ko; c.save(); c.translate(e[0], e[1]); c.rotate(-a * D2R); const r = uzak ? koyu(ten, .2) : ten; if (d.elde && uzak !== !!d.eldeYakin) eldeCiz(K, d.elde, t); K.sekil([[-3.4, -2], [3.2, -2], [3.8, 3], [3, 8], [-.4, 9.4], [-3.4, 7]], r, .8); K.cizgi([[.2, 4], [.4, 8.6]], .35); K.cizgi([[-3.4, 2], [-5, 4.6], [-3.6, 6]], .6); c.restore(); };
  const kolc = (ko, uzak) => { const r0 = kollu ? ust : ten, r = uzak ? koyu(r0, .26) : r0, gg = koyu(r0, uzak ? .5 : .36); el(ko, uzak); K.uzuv(ko[1], ko[2], 5.4, kollu ? 4.9 : 3.8, r, gg); K.uzuv(ko[0], ko[1], kadin ? 6.3 : 7.4, 5.6, r, gg); if (k.ust === 'tisort') K.uzuv(ko[0], [lerp(ko[0][0], ko[1][0], .45), lerp(ko[0][1], ko[1][1], .45)], 7.6, 6.9, uzak ? koyu(ust, .26) : ust, uG); if (kollu) K.cizgi([[ko[1][0] - 3.5, ko[1][1] - 1.5], [ko[1][0], ko[1][1] + .8], [ko[1][0] + 3.6, ko[1][1] - 1]], .45, saydam(INK, .6)); };
  const aks = k.aksesuar || [];
  // --- uzaktan yakına
  kolc(kU, true); bac(bU, true); bac(bY, false);
  if (aks.includes('sirt_cantasi')) { c.save(); c.rotate(g); if (!d.arka) K.sekil([[-omuzG - 8, -46], [-omuzG + 4, -50], [-omuzG + 4, -8], [-omuzG - 7, -6], [-omuzG - 11, -22]], k.cantaRenk || '#5b4a34', 1, cc => { cc.fillStyle = koyu(k.cantaRenk || '#5b4a34', .35); cc.fillRect(-omuzG - 14, -26, 40, 40); }); c.restore(); }
  sacArka(K, k, boyun, p, d, dn);
  c.save(); c.rotate(g); // gövde
  const bel = kadin ? 12.5 : 15, etek = k.ust === 'palto' ? 34 : k.ust === 'parka' ? 12 : 4, gw = omuzG;
  const gov = [[-5, -GB - 1], [-gw + 3, -GB + 3], [-gw, -GB + 11], [-bel - 1, -26], [-bel - 1.5, 0], [-bel - (etek > 10 ? 4 : 1), etek], [bel + (etek > 10 ? 3 : 0), etek], [bel + 1, 0], [bel + (kadin ? 1.5 : .5), -22], [gw - .5, -GB + 17], [gw - 2, -GB + 4], [7.5, -GB - 1]];
  K.sekil(gov, ust, 1.1, cc => {
    if (!d.arka) { // açık ceket içi
      if (k.ust !== 'tisort' && k.ust !== 'kazak') { K.yol([[-1, -GB - 2, 1], [8.5, -GB - 2, 1], [9, -30], [7.5, etek + 2, 1], [0, etek + 2, 1], [1, -28]]); cc.fillStyle = k.icRenk; cc.fill(); cc.strokeStyle = INK; cc.lineWidth = K.kal(.8); cc.stroke(); K.cizgi([[4.6, -GB + 6], [4.2, -30], [3.8, etek]], .4, saydam(INK, .55)); }
    }
    cc.fillStyle = saydam(koyu(ust, .8), .42); K.yol([[-gw - 4, -GB - 3], [-gw * .45, -GB + 4], [-gw * .35, -30], [-bel * .3, -8], [-bel * .2, etek + 4], [-gw - 8, etek + 4]]); cc.fill();
    cc.fillStyle = saydam(koyu(ust, .9), .35); K.yol([[-6, -GB - 4], [10, -GB - 4], [11, -GB + 5], [3, -GB + 10], [-7, -GB + 5]]); cc.fill(); // çene gölgesi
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
  if (aks.includes('atki')) { const r = k.atkiRenk || '#8a2f26', s = Math.sin(t * 1.7 + d.tohum) * 2; K.sekil([[-8.5, -GB - 5], [9, -GB - 5], [10.5, -GB + 2], [3, -GB + 6], [-9, -GB + 3]], r, .9, cc => { cc.fillStyle = koyu(r, .4); cc.fillRect(-12, -GB - 6, 9, 20); }); K.sekil([[2, -GB + 3], [8, -GB + 3], [9 + s * .4, -GB + 18], [8 + s, -GB + 27, 1], [2 + s, -GB + 26, 1]], r, .8); }
  c.restore();
  // boyun + baş
  const bas = [boyun[0] + Math.sin((p.g * .5 + p.b * .6) * D2R) * 13 + 1, boyun[1] - 13];
  if (!aks.includes('atki')) K.uzuv([boyun[0] - .6, boyun[1] + 4], [bas[0] - 2.2, bas[1] + 7], kadin ? 4.4 : 5.7, kadin ? 4.1 : 5.3, koyu(ten, .22), tG, .9);
  c.save(); c.translate(bas[0], bas[1] - 1); c.rotate((p.b * .75 + p.g * .3 + (d.basEk || 0)) * D2R); const bo = (cocuk ? 1.5 : 1.06); c.scale(bo, bo); K.S *= bo;
  basCiz(K, k, ten, tG, d, kadin, hasta); K.S /= bo; c.restore();
  kolc(kY, false);
  isk.bas = [bas[0], bas[1]]; isk.elU = kU[2]; isk.elUa = kU[3];
  K.S /= olcek; c.restore();
  const dd = q => [q[0] * olcek * d.yon, (q[1] + kokY) * olcek]; return { bas: dd(isk.bas), el: dd(isk.elU), elA: isk.elUa };
}

function sacArka(K, k, boyun, p, d, dn) {
  const s = k.sac, sal = Math.sin(d.t * 1.6 + d.tohum) * 1.2 - (d.hiz || 0) * .05, x = boyun[0], y = boyun[1] - 15;
  if (k.sacTipi === 'uzun') K.sekil([[x - 10, y - 10], [x + 7, y - 8], [x + 7, y + 10], [x + 4 + sal, y + 24], [x - 5 + sal, y + 31], [x - 14 + sal * 1.5, y + 26], [x - 12, y + 4]], koyu(s, .25), 1);
  if (k.sacTipi === 'kut') { const b = k.yas < 13 ? 1.5 : 1.06; K.sekil([[x - 11 * b, y - 8], [x + 8 * b, y - 8], [x + 8 * b, y + 8 * b], [x - 2, y + 10.5 * b], [x - 11.5 * b + sal * .5, y + 10 * b]], koyu(s, .3), 1); }
  if (k.sacTipi === 'at_kuyrugu') K.sekil([[x - 8, y - 11], [x - 13, y - 12], [x - 18 + sal, y - 2], [x - 17 + sal * 2, y + 14], [x - 13 + sal * 2.4, y + 21, 1], [x - 11 + sal, y + 6], [x - 7, y - 4]], koyu(s, .2), 1);
}

function basCiz(K, k, ten, tG, d, kadin, hasta) {
  const c = K.c, cn = (k.cene || 1) * (kadin ? .88 : 1), yasli = k.yas > 52, f = d.ifade, s = k.sac, t = d.t, aks = k.aksesuar || [];
  const cocuk = k.yas < 13, kafa = cocuk ? [[-9.2, -4], [-9.4, 2], [-8.4, 7], [-4, 11], [1.6, 11.8], [6, 10], [8.9, 5.4], [9.1, 0], [8.9, -5], [6, -12], [-1, -14], [-7.6, -11]] : [[-9, -4], [-8.8, 2], [-7.2 * cn, 7.6], [-2.2, 12 * (cn * .2 + .8)], [2.8, 12.8 * (cn * .2 + .8)], [6.2 * cn, 10.2], [8.4 * (cn * .4 + .6), 5], [8.9, 0], [8.7, -5], [6, -12], [-1, -14], [-7.6, -11]];
  if (d.arka) { K.sekil(kafa, ten, 1.1); for (const x of [-1, 1]) K.sekil([[x * 8.4, -2.4], [x * 10.6, -2.6], [x * 10.9, .6], [x * 9.4, 3.8], [x * 8.2, 3.2]], koyu(ten, .1), .8); const ss = k.sacTipi === 'kel' ? null : k.sacTipi === 'daginik' ? [[-9, 1, 1], [-11.6, -3, 1], [-10, -6], [-12.4, -11, 1], [-7.6, -13], [-7, -17.4, 1], [-1.6, -15.6], [1.6, -18.6, 1], [5, -15], [10.4, -14.6, 1], [9.6, -8], [12, -4, 1], [9, 1], [7.6, 6.4, 1], [5, 5.4], [3, 9, 1], [0, 6.6], [-3, 9, 1], [-5.4, 5.6], [-7.8, 6.6, 1]] : [[-9.6, -2], [-8.8, 3], [-6.4, 7], [-2, 8.2], [2, 8.2], [6.4, 7], [8.8, 3], [9.6, -5], [6, -13.4], [-1, -15.4], [-8.4, -12]]; if (ss) { K.sekil(ss, s, 1.1, cc => { cc.fillStyle = koyu(s, .4); cc.fillRect(-12, -18, 9, 40); }); for (const x of [-5, -1, 3, 6.5]) K.cizgi([[x * .5, -13], [x, -3], [x * .95, 6]], .35, saydam(INK, .5)); } if (aks.includes('bere')) { const r = k.bereRenk || '#44332c'; K.sekil([[-10.6, -4], [-10.2, -11], [-4, -16.6], [3, -16.6], [9.4, -11], [10.2, -4], [0, -2.4]], r, 1.1, cc => { cc.fillStyle = koyu(r, .4); cc.fillRect(-12, -18, 9, 20); }); K.sekil([[-10.8, -5], [0, -3.4], [10.6, -5], [10.4, .6], [0, 2.4], [-10.6, .6]], acik(r, .08), .9); } return; }
  // kulak
  K.sekil([[-8.2, -2.4], [-10.6, -3], [-11.2, 0], [-9.8, 3.6], [-8, 3.4]], koyu(ten, .14), .8); K.cizgi([[-9.9, -1.4], [-9.4, .4], [-9.8, 1.8]], .4);
  K.sekil(kafa, ten, 1.1, cc => {
    cc.fillStyle = tG; K.yol([[-12, -16], [-4.6, -12], [-5.4, -3], [-3.2, 2.2], [-4.6, 6], [-1.4, 9.4], [1, 14], [-12, 16]]); cc.fill(); // yüz gölgesi
    cc.fillStyle = saydam(tG, .75); K.yol([[3.4, -2.4], [4.7, .8], [5.2, 4.3], [3, 5.2], [3.2, 1]]); cc.fill(); // burun gölgesi
    if (!cocuk) cc.fillStyle = saydam(tG, .6); else { cc.fillStyle = 'rgba(190,70,50,.17)'; for (const x of [-4.4, 7.2]) { cc.beginPath(); cc.ellipse(x, 4.2, 2.3, 1.5, 0, 0, TAU); cc.fill(); } cc.fillStyle = 'rgba(0,0,0,0)'; } for (const [x, w] of [[-1.4, 3.3], [6.2, 2.6]]) { K.yol([[x - w, -2.6], [x, -3.8], [x + w, -2.4], [x + w * .8, 1.2], [x, 2.1], [x - w * .8, 1.3]]); cc.fill(); }
    if (k.sakal === 'kirli' || k.sakal === 'sakal') { const dolu = k.sakal === 'sakal'; cc.fillStyle = dolu ? s : saydam(s, .33); K.yol([[-9.4, -1], [-6.6, 2.2], [-4, 5.4], [-.6, 5.9], [2.4, 6.1], [5.6, 5.8], [7.6, 3.4], [9.4, .5], [9, 15], [-9, 15]]); cc.fill(); if (dolu) { cc.fillStyle = koyu(s, .4); K.yol([[-9, 2], [-4.6, 7.4], [-1, 11], [-1, 16], [-10, 16]]); cc.fill(); } }
    if (!kadin && !hasta) { cc.fillStyle = 'rgba(150,50,35,.10)'; K.yol([[4, 1.6], [8.6, 1], [8.4, 4.6], [5, 5]]); cc.fill(); }
    if (hasta) { cc.fillStyle = 'rgba(40,20,45,.4)'; for (const x of [-1.4, 6]) { cc.beginPath(); cc.ellipse(x, .1, 3.4, 2.9, 0, 0, TAU); cc.fill(); } }
  });
  // gözler
  const kirp = (() => { const P = 3.1 + (d.tohum % 1.7), u = (t + d.tohum * 1.3) % P; return hasta ? 1 : u < .16 ? Math.abs(u - .08) / .08 : 1; })();
  const ac = clamp(f.goz * kirp, .05, 1.4), bx = clamp(d.bakX || 0, -1, 1) * .55, by = (d.bakY || 0) * .4, gs = cocuk ? 1.34 : kadin ? 1.1 : 1;
  for (const [x, w, kn] of [[-1.5, 2.45 * gs, -1], [6.1, 1.9 * gs, 1]]) {
    const y = -.5, h = 1.28 * ac * gs, ust = [[x - w, y + .25, 1], [x - w * .35, y - h], [x + w * .4, y - h * .95], [x + w, y + .1, 1]];
    K.yol([...ust, [x + w * .3, y + h * .62], [x - w * .45, y + h * .6]]); c.fillStyle = hasta ? '#c9c7a8' : '#ece6da'; c.fill(); c.save(); c.clip();
    c.fillStyle = hasta ? '#9aa089' : k.goz; c.beginPath(); c.arc(x + .35 + bx, y - .1 + by, 1.14 * gs, 0, TAU); c.fill(); c.lineWidth = .2; c.strokeStyle = INK; c.stroke();
    if (!hasta) { c.fillStyle = '#0d0b0a'; c.beginPath(); c.arc(x + .35 + bx, y - .1 + by, .52, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + .8 + bx, y - .55 + by, .27, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(20,12,20,.32)'; c.fillRect(x - 4, y - h - .6, 8, .6 + h * .5); c.restore();
    K.cizgi(ust, kadin ? 1.25 : 1); if (kadin) K.cizgi([[x + w * kn, y + (kn > 0 ? .1 : .25)], [x + (w + .75) * kn, y - .55]], .8);
    if (!cocuk) K.cizgi([[x - w * .7, y + h * .62 + .25], [x + w * .1, y + h * .75 + .25], [x + w * .8, y + h * .5 + .2]], .35, saydam(INK, .6));
    if (ac > .45) K.cizgi([[x - w * .8, y - h - .55], [x, y - h - 1], [x + w * .8, y - h - .5]], .35, saydam(INK, .5));
    if (k.yas > 38 || f.goz < .6 || hasta) K.cizgi([[x - w * .6, y + 1.9], [x + w * .1, y + 2.3], [x + w * .7, y + 1.8]], .32, saydam(INK, .45));
    const ky = y - 3.2 - (f.ksY || 0), iK = ky - f.ic * .62, dK = ky - f.dis * .62, kk = (cocuk ? .36 : kadin ? .44 : .74) * (k.kas || 1); // kaş: iç uç burna yakın
    const ix = kn < 0 ? x + w * .95 : x - w * .85, dx = kn < 0 ? x - w * 1.15 : x + w * 1.05;
    c.fillStyle = koyu(s === '#b9b4ab' || yasli ? karis(s, '#8c8780', .3) : s, .15); K.yol([[ix, iK - kk, 1], [(ix + dx) / 2, (iK + dK) / 2 - kk - .75], [dx, dK, 1], [(ix + dx) / 2, (iK + dK) / 2 + kk * .5 - .5], [ix, iK + kk, 1]]); c.fill();
    c.strokeStyle = INK; c.lineWidth = K.kal(.3); c.stroke();
  }
  if (f.ic < -.5) { K.cizgi([[2.5, -4.6], [2.3, -2.9]], .45); K.cizgi([[3.9, -4.4], [3.8, -3]], .35); }
  if (k.yas > 42 || f.ic > .9) { K.cizgi([[-3, -7.4], [1.5, -7.9], [6, -7.3]], .35, saydam(INK, .5)); if (yasli) K.cizgi([[-2.4, -9], [1.6, -9.5], [5.6, -8.9]], .35, saydam(INK, .45)); }
  if (cocuk) K.cizgi([[4.4, 2], [5.2, 3.7], [4.6, 4.6], [3.4, 4.6]], .6); else K.cizgi([[3.3, -1.2], [4.3, 1.4], [5.5, 3.6], [5.1, 4.9], [3.5, 5]], .7); if (!cocuk) K.cizgi([[2.1, 4.1], [1.8, 4.9], [2.5, 5.2]], .5); // burun
  if (k.yas > 34) { K.cizgi([[.9, 4.9], [-.7, 6.4], [-1.2, 8]], .38, saydam(INK, .55)); if (yasli) K.cizgi([[6.7, 4.6], [7.5, 6.2]], .35, saydam(INK, .5)); }
  // ağız
  const o = clamp(Math.max(d.agiz.o, f.ac || 0)), r = d.agiz.r, mx = 2.9, my = 8.1, mw = lerp(2.9, 1.7, r) * (1 + o * .05), h = o * lerp(2.1, 1.9, r), kos = f.kose * .75;
  if (o > .08) {
    K.yol([[mx - mw, my - kos, 1], [mx - mw * .3, my - h * .42 - .1], [mx + mw * .4, my - h * .42 - .1], [mx + mw * .92, my - kos, 1], [mx + mw * .45, my + h * .72], [mx - mw * .4, my + h * .76]]); c.fillStyle = '#3a1113'; c.fill(); c.save(); c.clip();
    c.fillStyle = hasta ? '#a89f78' : '#e8e2d4'; c.fillRect(mx - mw, my - h * .5 - .4, mw * 2, .5 + h * .24); c.fillStyle = '#8e3c3a'; c.beginPath(); c.ellipse(mx, my + h * .8, mw * .62, h * .4, 0, 0, TAU); c.fill(); c.restore();
    c.strokeStyle = kadin ? '#7a3430' : INK; c.lineWidth = K.kal(kadin ? .9 : .7); c.stroke();
  } else { K.cizgi([[mx - mw, my - kos], [mx - .6, my + .12], [mx + .5, my], [mx + mw * .95, my - kos]], .8); if (kadin) { c.fillStyle = 'rgba(140,48,44,.55)'; K.yol([[mx - mw * .8, my - kos * .7], [mx, my - .7], [mx + mw * .8, my - kos * .7], [mx, my + 1.05]]); c.fill(); } }
  K.cizgi([[mx - 1.3, my + 1.9 + h * .6], [mx + 1, my + 1.95 + h * .6]], .4, saydam(INK, .5));
  if (k.yara && (k.yara === 'sol') === (d.yon === 1)) { K.cizgi([[7.5, 2], [7.1, 4.2], [7.5, 6]], .5, '#6e2f27'); K.cizgi([[6.6, 3.4], [8.1, 3]], .3, '#6e2f27'); } // yara hep aynı yanakta: karakter dönünce uzak tarafta kalır
  else if (k.yara) { K.cizgi([[-4.6, 1.8], [-3.2, 4.2], [-3, 6.2]], .6, '#6e2f27'); K.cizgi([[-4.6, 3.4], [-2.8, 2.9]], .35, '#6e2f27'); K.cizgi([[-4, 5.2], [-2.4, 4.8]], .35, '#6e2f27'); }
  if (hasta) { K.cizgi([[7, 2], [8, 4.6], [6.8, 7]], .5, '#431a16'); K.cizgi([[3, 9.6], [2.6, 12]], .9, '#3d1210'); }
  sacOn(K, k, s, d);
  if (aks.includes('gozluk')) { for (const [x, w] of [[-1.5, 3.3], [6.1, 2.6]]) { c.beginPath(); c.ellipse(x, -.3, w, 2.5, 0, 0, TAU); c.fillStyle = 'rgba(190,215,225,.16)'; c.fill(); c.strokeStyle = INK; c.lineWidth = K.kal(.8); c.stroke(); } K.cizgi([[1.8, -.8], [3.5, -.8]], .8); K.cizgi([[-4.8, -.8], [-9, -1.6]], .8); }
  if (aks.includes('bere')) bereCiz(K, k);
}
function bereCiz(K, k) { const r = k.bereRenk || '#44332c'; K.sekil([[-10.4, -5], [-10, -11], [-4, -16.4], [3, -16.2], [8.4, -11.6], [9.8, -5.6], [0, -7.4]], r, 1.1, cc => { cc.fillStyle = koyu(r, .4); K.yol([[-12, -18], [-4, -17], [-5, -4], [-12, -3]]); cc.fill(); }); K.sekil([[-10.8, -4], [-10.6, -7.4], [0, -9.6], [10, -7.8], [10.2, -4.6], [0, -6.2]], acik(r, .08), .9); for (let x = -8; x < 10; x += 2.4) K.cizgi([[x, -8.6 + Math.abs(x) * .12], [x, -6 + Math.abs(x) * .12]], .35, saydam(INK, .6)); }
function sacOn(K, k, s, d) {
  const tip = k.sacTipi, sG = cc => { cc.fillStyle = koyu(s, .42); K.yol([[-13, -18], [-3.6, -17], [-5.4, -8], [-7, 0], [-13, 4]]); cc.fill(); cc.fillStyle = saydam(acik(s, .35), .5); K.yol([[1, -13.4], [5.6, -12], [7, -9.6], [3, -11]]); cc.fill(); };
  if (tip === 'kel') return;
  if (tip === 'kazinmis') { const c = K.c; K.yol([[-9.2, -1], [-9.4, -8], [-5, -13.4], [0, -14.4], [6, -12.4], [8.8, -6.4], [5, -8.4], [-3, -8.6], [-6.4, -5]]); c.fillStyle = saydam(s, .55); c.fill(); return; }
  const on = { kisa: [[-9.6, 1.4, 1], [-10.4, -5], [-9, -12], [-3, -16.2], [4, -16], [9, -12], [9.6, -6.2, 1], [7.4, -8.6], [5, -7.4, 1], [3, -9.4], [-1, -7.2, 1], [-3, -9], [-6, -5.6], [-7.4, -2, 1], [-8.2, 1]],
    daginik: [[-9.4, 3, 1], [-12, -2, 1], [-10.4, -5], [-12.6, -10, 1], [-8, -13], [-8, -17, 1], [-2, -16], [1, -19, 1], [5, -15.6], [10, -16, 1], [9.4, -10], [11, -6.4, 1], [7.6, -7.6], [6.6, -3.8, 1], [3.6, -8], [1, -4.2, 1], [-2, -8.6], [-4.6, -3.4, 1], [-7, -6], [-7.6, -1]],
    uzun: [[-9, 12, 1], [-12.2, 4], [-11.4, -7], [-7, -14.4], [0, -16.6], [6.6, -14.4], [10, -8], [10.2, 1], [9.4, 8, 1], [8.8, -2], [6.4, -8.6], [2, -11.6, 1], [-3, -7.6], [-6.8, -2], [-7.2, 5]],
    kut: [[-8, 11.5, 1], [-11.8, 10], [-12.4, 1], [-11, -8], [-7, -14.6], [0, -16.6], [6.6, -14.8], [10.4, -8.4], [11, 1], [10, 9.6, 1], [8.9, 3], [8.6, -4.6, 1], [5, -5.2], [1, -4.6], [-3, -4.9], [-6.4, -4, 1], [-7.4, 3]],
    at_kuyrugu: [[-8.8, .6, 1], [-10, -5], [-8.4, -12], [-2.6, -15.8], [4, -15.2], [8.6, -11], [9.2, -5.4, 1], [7, -9], [2, -11.4, 1], [-3.6, -8.4], [-6.6, -3.6], [-7.6, .4]],
    topuz: [[-8.8, .6, 1], [-10, -5], [-8.4, -12], [-2.6, -15.8], [4, -15.2], [8.6, -11], [9.2, -5.4, 1], [7, -9], [2, -11.4, 1], [-3.6, -8.4], [-6.6, -3.6], [-7.6, .4]] }[tip] || null;
  if (tip === 'topuz') K.sekil([[-9, -14], [-13, -14], [-14.6, -18], [-11, -21], [-7, -19.4], [-6, -16]], s, 1, sG);
  if (!on) return; K.sekil(on, s, 1.1, sG);
  const tel = { uzun: [[[2, -11.4], [-4, -12], [-9, -4]], [[2.4, -12], [7, -11], [9.2, -2]], [[-8.6, -2], [-9.8, 4], [-9, 9]]], at_kuyrugu: [[[2, -11.4], [-4, -12], [-8.6, -7]], [[5, -13], [0, -14.4], [-7, -11]]] }[tip] || [[[-6, -13.4], [-7.6, -9], [-7.8, -5]], [[0, -15], [-1.4, -12], [-2, -9]], [[5, -14.2], [5.4, -11.4], [5, -9]]];
  for (const q of tel) K.cizgi(q, .38, saydam(INK, .55));
}
function eldeCiz(K, ad, t) { // el yerel ekseni: +y parmak yönü
  const c = K.c;
  if (ad === 'fener') { K.sekil([[-2, 1], [2, 1], [2, 12], [3.6, 17], [-3.6, 17], [-2, 12]], '#2c2f33', .8); c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(0, 17, 3.3, 1, 0, 0, TAU); c.fill(); }
  else if (ad === 'levye') { K.uzuv([0, -16], [0, 46], 1.5, 1.4, '#6f2a22', '#43150f', .8); K.cizgi([[0, 46], [1, 50], [5, 51]], 3); K.cizgi([[0, 46], [1, 50], [5, 51]], 1.8, '#6f2a22'); }
  else if (ad === 'tufek') { K.uzuv([0, -30], [0, -4], 4.4, 2.4, '#5d3b22', '#352013', .8); K.uzuv([0, -4], [0, 22], 2.5, 2, '#2e3134', '#191b1d', .8); K.uzuv([0, 22], [0, 62], 1, .9, '#2e3134', null, .8); }
  else if (ad === 'telsiz') { K.sekil([[-3, -3], [3.4, -3], [3.4, 11], [-3, 11]], '#25282b', .8); K.cizgi([[2, -3], [2.4, -13]], 1.1); c.fillStyle = Math.sin(t * 6) > 0 ? '#ff4a32' : '#5a1b14'; c.beginPath(); c.arc(-1, 0, .8, 0, TAU); c.fill(); }
  else if (ad === 'fotograf') { K.sekil([[-5, 4, 1], [6, 4, 1], [6, 18, 1], [-5, 18, 1]], '#d9cfb6', .8); K.sekil([[-3.6, 5.6, 1], [4.6, 5.6, 1], [4.6, 14.4, 1], [-3.6, 14.4, 1]], '#77705f', .4); c.fillStyle = '#3d382f'; for (const x of [-1.2, 2]) { c.beginPath(); c.arc(x, 9, 1.3, 0, TAU); c.fill(); c.fillRect(x - 1.4, 10.4, 2.8, 4); } }
  else if (ad === 'konserve') { K.sekil([[-4, 1, 1], [4, 1, 1], [4, 12, 1], [-4, 12, 1]], '#9c9a92', .8); c.fillStyle = '#9b3b2a'; c.fillRect(-3.8, 3.6, 7.6, 5.6); }
}
