// Vücut hareketi: ayakları yere kilitli adım planı, ters kinematik bacak, ağırlık aktarımı, gecikmeli geçiş, konuşma jesti. Hepsi t'nin saf fonksiyonu.
// Yerel birim: 178 cm'lik beden. Ayak bileği hedefi {x: kalçaya göre ileri, y: yerden yükseklik, a: taban eğimi (+ parmak aşağı, derece)}.
'use strict';
const UB = 45, AB = 43, TABAN = 6.4, TOPUK = -5.5, PARMAK = 8, UZAN = UB + AB - .4;
const kalcaX = k => { const g = k.cinsiyet === 'k' ? 8 : 8.5; return [-g * .45, g * .55]; };
// Topuk ya da parmak ucu yerde sabitken bileğin yeri
function bilek(x, a) { const r = a * D2R, px = a < 0 ? TOPUK : PARMAK; return { x: x + px - (px * Math.cos(r) - TABAN * Math.sin(r)), y: px * Math.sin(r) + TABAN * Math.cos(r), a }; }

const konumX = (k, t) => { // kalkış ve duruşta hızlanma/yavaşlama; çekim ortasından giren yürüyüş sabit hızda
  if (k.x2 == null) return k.x; const b = k.bas ?? 0, s = k.son ?? D.is.sure, T = Math.max(.01, s - b), u = clamp((t - b) / T); if (k.yumusak) return lerp(k.x, k.x2, yumusak(u));
  const A = b > 0 ? Math.min(.55 / T, .4) : 0, B = s < D.is.sure - .02 ? Math.min(.6 / T, .4) : 0, v = 1 / (1 - A / 2 - B / 2), q = u < A ? v * u * u / (2 * A) : u > 1 - B && B ? 1 - v * (1 - u) * (1 - u) / (2 * B) : v * (u - A / 2); return lerp(k.x, k.x2, q);
};

function adimPlani(k) { // çekim boyunca sabit: adım boyu, kalkış/duruş bilgisi
  if (k._plan !== undefined) return k._plan; if (k.x2 == null || Math.abs(k.x2 - k.x) < 12) return k._plan = null;
  const o = (k.kart.boy || 178) / 178, yol = Math.abs(k.x2 - k.x) / o, b = k.bas ?? 0, s = k.son ?? D.is.sure, v = yol / Math.max(.1, s - b), h = k.kart.tur === 'hasta', kos = v > 210, ileri = Math.sign(k.x2 - k.x) * (k.yon || 1);
  let kalk = !!k.yumusak || b > 0, dur = !!k.yumusak || s < D.is.sure - .02; if (ileri < 0) [kalk, dur] = [dur, kalk];
  let a = kos ? clamp(.4 * v, 84, 124) : h ? clamp(24 + .2 * v, 24, 46) : clamp(33 + .27 * v, 27, 70) * (ileri < 0 ? .72 : 1), kay = 0; if (kalk && dur) a = yol / Math.max(1, Math.ceil(yol / a - .1)); else if (dur) kay = Math.ceil(yol / a + 3) * a - yol; else if (!kalk) kay = (3 + (k.tohum % 7) / 3.5) * a;
  return k._plan = { a, kay, yol, v, kos, h, ileri, kalk, dur, o, son: dur ? yol + kay : 1e9, par: k.tohum % 2 };
}
const ilerleme = (k, P, t) => { const d = Math.abs(konumX(k, t) - k.x) / P.o; return P.kay + (P.ileri > 0 ? d : P.yol - d); };

const KOSU = [[0, .27, 0, -6], [.14, .04, 0, 0], [.3, -.34, 0, 42], [.46, -.42, 40, 62], [.62, -.1, 47, 40], [.78, .3, 33, 6], [.92, .4, 13, -12], [1, .27, 0, -6]];
function kosuAyak(f, a) { f = ((f % 1) + 1) % 1; let i = 0; while (KOSU[i + 1][0] < f) i++; const A = KOSU[i], B = KOSU[i + 1], u = (f - A[0]) / (B[0] - A[0]); if (i < 2) { const q = f / .3, x = lerp(.27, -.34, q) * a, e = q < .2 ? lerp(-6, 0, q / .2) : q < .5 ? 0 : 42 * yumusak((q - .5) / .5); return bilek(x, e); }
  const C = KOSU[Math.max(2, i - 1)], E = KOSU[i + 2] || [1.14, .04, 0, 0], g = n => { const w = n === 1 ? a : 1, p = [C[n] * w, A[n] * w, B[n] * w, E[n] * w]; return .5 * (2 * p[1] + (p[2] - p[0]) * u + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * u * u + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * u * u * u); }; const z = bilek(g(1), g(3)); return { ...z, y: z.y + Math.max(0, g(2)) }; }

// S: ileri yol. ayakta: durma konumundaki bilek hedefleri [Y, U]. Dönüş: iki bilek, kalça yüksekliği, hareket ağırlığı, kol evresi
function adim(P, S, ayakta, H0) {
  const { a, h } = P, w = yumusak(Math.min(P.kalk ? S / (a * .5) : 1, P.dur ? (P.son - S) / (a * .5) : 1));
  if (P.kos) { const c = S / (2 * a), T = [kosuAyak(c, a), kosuAyak(c + .5, a)].map((z, i) => ({ x: lerp(ayakta[i].x, z.x, w), y: lerp(ayakta[i].y, z.y, w), a: lerp(ayakta[i].a, z.a, w) })), f = (S / a) % 1; return { T, H: lerp(H0, 84 - 4.5 * Math.cos((f - .3) * TAU), w), w, evre: c * TAU - Math.PI * .1 }; }
  // sınırlar: 0, a/2, 3a/2, ... son. i. adımda (i+par)%2 ayağı havada
  const sinir = i => i <= 0 ? 0 : Math.min(P.son, (i - .5) * a), i = Math.max(0, Math.min(Math.floor(S / a + .5), P.dur ? Math.round(P.son / a) : 1e9)), b0 = sinir(i), b1 = sinir(i + 1), f = clamp((S - b0) / Math.max(.01, b1 - b0)), hav = (i + P.par) % 2, yer = 1 - hav;
  const inis = (j, ay) => { if (j < 0) return ayakta[ay].x; const x = (j + 1) * a; return P.dur && x > P.son - a * .25 ? P.son + ayakta[ay].x : x; }; // j. adım sonunda basılan yer
  const ilk = P.kalk && i === 0, sonuncu = P.dur && b1 >= P.son - .01, kes = ilk ? .25 : .11, cek = h ? (hav ? 2.5 : 6) : lerp(5, 9, clamp(P.v / 130)), T = [0, 0];
  const pBas = (h ? -4 : -17) * clamp(a / 52), pKalk = (h ? 20 : 40) * clamp(a / 50) , eg = (j) => P.dur && (j + 1) * a > P.son - a * .25 ? 0 : pBas; // topuk vuruşu, parmak itişi
  { const g = i > 0 ? eg(i - 1) : 0, e = f < .16 ? lerp(g, 0, yumusak(f / .16)) : sonuncu ? 0 : pKalk * .42 * yumusak((f - .66) / .34); const z = bilek(inis(i - 1, yer), e); T[yer] = { ...z, x: z.x - S }; }
  { const x0 = inis(i - 2, hav), x1 = inis(i, hav), e0 = i === 0 && P.kalk ? 0 : pKalk * .42; if (f < kes) { const z = bilek(x0, lerp(e0, pKalk, yumusak(f / kes))); T[hav] = { ...z, x: z.x - S }; }
    else { const u = (f - kes) / (1 - kes), A = bilek(x0, pKalk), B = bilek(x1, eg(i)), m = u * u * (3 - 2 * u) * .55 + u * .45 , q = clamp(m); T[hav] = { x: lerp(A.x, B.x, q) - S, y: lerp(A.y, B.y, yumusak(u)) + cek * Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), 1.2), a: u < .45 ? lerp(pKalk, 4, yumusak(u / .45)) : lerp(4, eg(i), yumusak((u - .45) / .55)) }; } }
  const q = Math.pow(Math.sin(Math.PI / 2 * (ilk ? f : sonuncu ? 1 - f : Math.abs(1 - 2 * f))), 2), dx = q * a * .5, H = TABAN - (h ? 5 : 0) + Math.sqrt(87.5 * 87.5 - dx * dx) - (h && hav ? 2.2 * Math.sin(Math.PI * f) : 0);
  return { T, H: lerp(H0, H, w), w, evre: (i + f + P.par) * Math.PI - Math.PI / 2, yerde: yer, hav, f, kes, i };
}
const gecis = x => x <= 0 ? 0 : lerp(0, 1 - Math.exp(-5.4 * x) * Math.cos(3.9 * x), yumusak(x / .55)); // hafif taşıp oturan geçiş
function pozGec(a, b, t, an, sur) { const g = n => gecis((t - an - n) / (sur * 1.35)), q = (A, B, u) => Array.isArray(A) ? A.map((v, i) => lerp(v, B[i], u)) : lerp(A, B, u); // baş önce, gövde, omuz, dirsek sırayla
  const y = clamp((t - an) / (sur * 1.5)), boy = q => Math.max(...[q.bY, q.bU].map(([h, z]) => Math.cos(h * D2R) * UB + Math.cos((h - z) * D2R) * AB)), kd = boy(a) > 72 && boy(b) > 72 ? .7 : 0; return { ...a, b: q(a.b, b.b, g(0)), g: q(a.g, b.g, g(.05)), kY: [lerp(a.kY[0], b.kY[0], g(.07)), lerp(a.kY[1], b.kY[1], g(.14))], kU: [lerp(a.kU[0], b.kU[0], g(.1)), lerp(a.kU[1], b.kU[1], g(.18))], bY: q(a.bY, b.bY, yumusak(y * (1 + kd))), bU: q(a.bU, b.bU, yumusak(y * (1 + kd) - kd)), _ka: kd ? [Math.sin(Math.PI * clamp(y * (1 + kd))), Math.sin(Math.PI * clamp(y * (1 + kd) - kd))] : [0, 0] }; }
function konusma(k, n) { const a = D.is.agiz && D.is.agiz[k.k]; if (!a) return { var: 0, vur: 0 }; const o = m => m < 0 || m >= a.length || !a[m] ? 0 : a[m][0], ort = (r, w) => { let s = 0, z = 0; for (let i = -r; i <= r; i++) { const q = 1 + Math.cos(Math.PI * i / (r + 1)); s += q * o(n + i + w); z += q; } return s / z; }; const fps = D.is.fps / 24; return { var: clamp(ort(Math.round(13 * fps), 3) * 3.4), vur: clamp(ort(Math.round(3 * fps), 1) * 1.7) }; }

function pozHesap(k, t) {
  const hz = hizi(k, t), h = k.kart.tur === 'hasta', al = ad => { const z = POZLAR[ad]; if (!z) throw new Error('Bilinmeyen poz: ' + ad); return z; }, s = k.tohum, ad = k.poz || (h ? 'hasta' : 'dur'), an = k.an ?? D.is.sure * .5;
  let p = { ...al(ad) }, ka = [0, 0]; if (k.poz2) { p = pozGec(p, al(k.poz2), t, an, k.gecis || .6); ka = p._ka; }
  const aktif = k.poz2 && t > an ? k.poz2 : ad, K = kalcaX(k.kart), P = adimPlani(k);
  // durma hedefleri: pozdan, tabanlar yere basık
  const poz = ([a, z], i) => { const r = a * D2R, q = (a - z) * D2R; return { x: K[i] + Math.sin(r) * UB + Math.sin(q) * AB, d: Math.cos(r) * UB + Math.cos(q) * AB, a: clamp(-(a - z) * .55, -40, 32) }; }, B = [poz(p.bY, 0), poz(p.bU, 1)], en = Math.max(B[0].d, B[1].d), dik = yumusak((en - 52) / 27) * yumusak((28 - Math.abs(B[0].d - B[1].d)) / 17);
  const ayakta = B.map((z, i) => ({ x: z.x, y: lerp(en - z.d, 0, dik) + TABAN + ka[i] * (k.poz2 && Math.abs(poz(al(k.poz2)[i ? 'bU' : 'bY'], i).x - poz(al(ad)[i ? 'bU' : 'bY'], i).x) > 5 ? 4.5 : 0), a: z.a * (1 - dik) }));
  let T = ayakta, H = en + TABAN, w = 0, sx = 0;
  const G = P && dik > .5 ? adim(P, ilerleme(k, P, t), ayakta, H) : null;
  if (G) { T = G.T; H = G.H; w = G.w; const c = Math.sin(G.evre), cg = Math.sin(G.evre - .38), c2 = Math.sin(G.evre * 2), ser = ['nisan', 'tetikte', 'hasta', 'uzan', 'isaret', 'el_goster', 'kavusuk'].includes(aktif), gen = P.kos ? 46 : clamp(7 + .15 * P.v, 8, 27) * (P.ileri < 0 ? .5 : 1), taban = P.kos ? 74 : 13;
    p.g = lerp(p.g, p.g * .5 + P.ileri * (P.kos ? 13 : h ? 9 : clamp(P.v / 38, 1, 4.5)) + c2 * (P.kos ? 2 : 1.1), w); p.b = lerp(p.b, p.b - c2 * 1.5 - (P.kos ? 6 : 1.5), w); p.bur = c * w * (P.kos ? 3.4 : 2.2) * clamp(P.a / 55); p.salin = Math.sin(G.evre * 2 - 1.3) * w * (P.kos ? 3.4 : 1.5) - P.ileri * w * (P.kos ? 6 : clamp(P.v / 60) * 1.6);
    if (!ser) { const kol = (q, g) => [-q * gen + 1.5, taban + Math.max(0, -g) * (P.kos ? 26 : 17) + (P.kos ? 0 : 3)]; const y = kol(c, cg), u = kol(-c, -cg); p.kY = p.kY.map((v, i) => lerp(v, y[i], w)); p.kU = k.elde && !k.eldeYakin ? p.kU.map((v, i) => lerp(v, i ? u[1] * .7 + 10 : u[0] * .45 + 5, w)) : p.kU.map((v, i) => lerp(v, u[i], w)); }
    else { p.kY = [p.kY[0] - c * 3 * w, p.kY[1] + c2 * 3 * w]; p.kU = [p.kU[0] + c * 3 * w, p.kU[1] - c2 * 3 * w]; if (h) { p.g += c * 4 * w; p.b += cg * 8 * w; } } }
  const dur = (1 - w) * dik, ag = gurultu(t * .21, s + 11); // ağırlık bir bacaktan ötekine geçer; ayak yerinden oynamaz
  sx = dur * (ag * 2.6 + Math.sin(t * 1.1 + s) * .35); T = T.map(z => ({ ...z, x: z.x - sx })); H -= dur * (1.1 * Math.abs(ag) + .5);
  p.g += gurultu(t * .5, s) * (h ? 4 : .9) * (1 - w * .5) - sx * .55; p.b += gurultu(t * .6, s + 9) * (h ? 7 : 2) + sx * .5; const kn = 1 - w;
  p.kY = [p.kY[0] + gurultu(t * .55, s + 2) * 2.2 * kn - sx * .5, p.kY[1] + gurultu(t * .6, s + 3) * 3 * kn]; p.kU = [p.kU[0] + gurultu(t * .5, s + 4) * 2.2 * kn - sx * .5, p.kU[1] + gurultu(t * .7, s + 5) * 3 * kn];
  // konuşurken el ve baş cümlenin vurgusuna uyar
  const kon = konusma(k, Math.round(t * D.is.fps)), jest = ['dur', 'rahat', 'anlat', 'bak_yukari'].includes(aktif) ? kon.var * (1 - w * .6) * (k.jest ?? 1) : 0, dal = gurultu(t * .75, s + 21);
  if (jest > .01) { const el = k.elde && k.eldeYakin ? 'kU' : 'kY', A = p[el]; p[el] = [A[0] + jest * (9 + 8 * dal), A[1] + jest * ((aktif === 'anlat' ? 14 : 44) + 15 * dal + 13 * kon.vur)]; p.g += jest * (1.6 + dal * 1.6); }
  p.b += kon.var * dal * 3.2 + kon.vur * 1.6; 
  const ser2 = G && !P.kos && w > 0 ? G.hav : -1; T.forEach((z, i) => { const bos = i === ser2 ? 40 * (1 - yumusak((G.f - .5) / .5)) : 0; H = Math.min(H, bos + z.y + Math.sqrt(Math.max(400, UZAN * UZAN - (z.x - K[i]) ** 2))); }); // basan bacak yetişmiyorsa kalça iner
  T = T.map((z, i) => { const dx = z.x - K[i], dy = H - z.y, L = Math.hypot(dx, dy); return L > UZAN ? { ...z, x: K[i] + dx * UZAN / L, y: H - dy * UZAN / L } : z; }); // havalanan ayak bacağın boyunu aşmaz
  p.ik = { T, H, sx }; p.zip = 0; p.nefes = ['korku', 'aci', 'saskin'].includes(k.ifade) || (P && P.kos) ? 3.4 : h ? 1.1 : 1.9; p._g = G; return { p, hz };
}
