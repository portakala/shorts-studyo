import sys  # usage: python3 audio/audio.py episodes/NNN-slug  -- EVENT TIMES ARE EPISODE-SPECIFIC: copy to the episode folder and edit
import numpy as np, json, subprocess
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 69.6; N = int(SR * DUR)
rng = np.random.default_rng(7)
def t_(d): return np.arange(int(SR * d)) / SR
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def env(n, a, r): e = np.ones(n); na = max(1, int(a * SR)); nr = max(1, int(r * SR)); e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def put(buf, x, t, g=1.0):
    i = int(t * SR); j = min(len(buf), i + len(x));
    if i < len(buf): buf[i:j] += x[:j - i] * g
def S(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def noise(d): return rng.standard_normal(int(SR * d))

# ---------------- music ----------------
mus = np.zeros(N)
def note(f, d, kind='pad'):
    tt = t_(d)
    if kind == 'pad':
        x = sum(np.sin(2 * np.pi * f * m * tt + rng.random() * 6) / m ** 1.3 for m in (1, 2, 3, 4)) + 0.5 * np.sin(2 * np.pi * f * 1.003 * tt)
        return lp(x, 1800) * env(len(tt), 0.8, 1.2)
    if kind == 'pluck':
        x = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 3.98 * tt) * np.exp(-tt * 9)) * np.exp(-tt * 3.2)
        return x * env(len(tt), 0.004, 0.05)
    if kind == 'bass':
        x = np.sin(2 * np.pi * f * tt) + 0.2 * np.sin(4 * np.pi * f * tt)
        return x * np.exp(-tt * 1.2) * env(len(tt), 0.01, 0.1)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
prog = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]  # Am F C G
bar = 3.2
pent = [69, 72, 74, 76, 79, 81]
t = 0.0; bi = 0
while t < DUR:
    root, ch = prog[bi % 4]
    india = False
    for m in ch: put(mus, note(hz(m), bar + 1.2, 'pad'), t, 0.10)
    put(mus, note(hz(root - 12), bar, 'bass'), t, 0.22)
    for k in range(8):
        if rng.random() < (0.75 if not india else 0.9):
            m = pent[rng.integers(len(pent))] - (12 if india and rng.random() < 0.4 else 0)
            if m % 12 not in [x % 12 for x in ch] and rng.random() < 0.5: continue
            put(mus, note(hz(m), 1.0, 'pluck'), t + k * bar / 8 + (0.02 if k % 2 else 0), 0.16)
    t += bar; bi += 1
# intro/outro fades
mus *= np.clip(np.arange(N) / (SR * 1.5), 0, 1) * np.clip((DUR - np.arange(N) / SR) / 2.0, 0, 1)

# ---------------- sfx ----------------
fx = np.zeros(N)
def thump(d=0.12, f=90): tt = t_(d); return np.sin(2 * np.pi * f * tt * (1 - tt * 2)) * np.exp(-tt * 40)
def blip(f0, f1, d=0.12): tt = t_(d); f = np.linspace(f0, f1, len(tt)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.005, d * 0.6)
def stream(d): x = bp(noise(d), 500, 4000) * (0.7 + 0.3 * np.sin(2 * np.pi * 5 * t_(d) + rng.random(len(t_(d))) * 0.3)); return x * env(len(x), 0.15, 0.3)
def whoosh(d=0.45): x = bp(noise(d), 300, 2500); return x * np.sin(np.linspace(0, np.pi, len(x))) ** 2
def crackle(d, rate=18):
    x = np.zeros(int(SR * d)); n = int(d * rate)
    for _ in range(n):
        i = rng.integers(len(x) - 800); L = rng.integers(80, 600); x[i:i + L] += hp(rng.standard_normal(L), 1500) * np.exp(-np.arange(L) / (L / 4)) * rng.uniform(0.3, 1)
    return x + lp(noise(d), 300) * 0.25
def drip(): tt = t_(0.15); f = 900 + 1400 * np.exp(-tt * 40); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 30)
def rattle(d, density=40, f=3000):
    x = np.zeros(int(SR * d))
    for _ in range(int(d * density)):
        i = rng.integers(len(x) - 400); L = rng.integers(100, 400); x[i:i + L] += bp(rng.standard_normal(L), f * 0.5, min(f * 2, 20000)) * np.exp(-np.arange(L) / (L / 5)) * rng.uniform(0.3, 1)
    return x * env(len(x), 0.02, 0.15)
def sizzle(d): x = hp(noise(d), 3000) * np.exp(-t_(d) * 1.5); return x * env(len(x), 0.01, 0.2)
def splash(): d = 0.5; x = bp(noise(d), 300, 5000) * np.exp(-t_(d) * 8); return S(x, thump(0.2, 70) * 0.8)
def boom():
    d = 1.4; tt = t_(d)
    low = np.sin(2 * np.pi * 55 * tt * (1 - tt * 0.3)) * np.exp(-tt * 4)
    crack = hp(noise(0.08), 800) * np.exp(-t_(0.08) * 50)
    body = lp(noise(d), 1500) * np.exp(-tt * 5)
    x = low * 1.2 + body * 0.8; x[:len(crack)] += crack * 1.5; return x
def chime(f, d=1.2): tt = t_(d); return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 6)) * np.exp(-tt * 3) * env(len(tt), 0.003, 0.2)
def popfx(): return S(blip(300, 900, 0.09) * 0.8, thump(0.08, 160) * 0.4)
def tick(): tt = t_(0.03); return hp(noise(0.03), 2500) * np.exp(-tt * 200)
def knock(f=1800): d = 0.12; tt = t_(d); return S(bp(noise(d), f * 0.6, f * 1.6) * np.exp(-tt * 60), np.sin(2 * np.pi * f * 0.5 * tt) * np.exp(-tt * 50) * 0.6)
def clink(f=2600): d = 0.35; tt = t_(d); return (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 2.3 * tt)) * np.exp(-tt * 18) + hp(noise(d), 3000) * np.exp(-tt * 80) * 0.6

import json as _j
W = _j.load(open(sys.argv[1] + '/words.json'))
def WT(w, after=0):
    for x in W:
        if x['s'] >= after - 0.01 and x['w'].replace('I','ı').replace('İ','i').lower().strip('.,!?;:').startswith(w): return x['s']
    return after
T = dict(elinde=WT('elinde'), sapla=WT('saplamak'), tekme=WT('tekme'), serer=WT('serer'), almanya=WT('almanya'), mizrak=WT('mızraklar'), kemik=WT('kemikleri'),
 uzak=WT('uzaktan', 19), atma=WT('atmayı'), kolun=WT('kolun', 21), kacar=WT('kaçar'), cozum=WT('çözüm'), kanca=WT('kanca'), atlatl=WT('atlatl', 29), mizragin=WT('mızrağın', 30), oturur=WT('oturur'),
 savur=WT('savurduğunda'), eklem=WT('eklem'), uzun=WT('uzun', 39), firlar=WT('fırlar'), deney=WT('bir', 42.5), acemi=WT('acemi'), atlatlla=WT('atlatlla'), yuzde=WT('yüzde'), kapandi=WT('kapandı'),
 fransa=WT('fransa'), on=WT('on', 58), kancasi=WT('kancası'), artik=WT('artık', 61), uzaktasin=WT('uzaktasın'), soru=WT('soru'), vur=WT('vurabileceğin'))
print(T)
tt = np.arange(N) / SR
zoom = ((tt >= T['almanya']) & (tt < T['uzak'])) | ((tt >= T['mizragin']) & (tt < T['savur'])) | ((tt >= T['fransa']) & (tt < T['artik']))
amb = bp(noise(DUR), 200, 1500) * 0.04
fx += amb * ~zoom
def birds(d):
    x = np.zeros(int(SR * d)); k = 0.5
    while k < d - 0.5:
        for j in range(rng.integers(2, 4)): put(x, blip(2600 + rng.random() * 900, 3600 + rng.random() * 600, 0.07), k + j * 0.11, rng.uniform(0.3, 0.7))
        k += rng.uniform(1.5, 3.5)
    return x
fx += birds(DUR) * 0.05 * ~zoom
def hooves(t0, d, rate=7, g=0.25):
    k = 0.0
    while k < d: put(fx, thump(0.06, 140 + rng.random() * 40), t0 + k, g * rng.uniform(0.6, 1)); k += 1 / rate * rng.uniform(0.7, 1.3)
def neigh(t0, g=0.12):
    d = 0.9; t2 = t_(d); f = 700 + 250 * np.sin(2 * np.pi * 9 * t2) * np.exp(-t2 * 2) - 200 * t2
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t2), 0.05, 0.4); x = bp(x + 0.3 * noise(d), 300, 3000); put(fx, x, t0, g)
put(fx, whoosh(0.4), T['sapla'] + 0.6, 0.15)
put(fx, whoosh(0.3), T['tekme'] - 0.05, 0.2); put(fx, S(thump(0.2, 90), knock(900) * 0.6), T['tekme'] + 0.1, 0.6); neigh(T['tekme'] + 0.15, 0.1)
put(fx, thump(0.25, 70), T['serer'] + 0.2, 0.5); put(fx, blip(300, 160, 0.3), T['serer'] + 0.3, 0.15)
put(fx, whoosh(0.6), T['almanya'] - 0.3, 0.15); put(fx, chime(880, 1.2), T['mizrak'], 0.09); put(fx, chime(1046, 1.2), T['kemik'], 0.08)
put(fx, whoosh(0.5), T['kolun'] + 0.3, 0.18); put(fx, thump(0.1, 160), T['kolun'] + 1.6, 0.3)
neigh(T['kacar'] - 0.5, 0.1); hooves(T['kacar'] - 0.4, 2.2, 8, 0.2); put(fx, blip(300, 160, 0.3), T['kacar'] + 0.3, 0.14)
k = T['cozum'] + 0.3
while k < T['kanca'] + 0.2: put(fx, bp(noise(0.12), 1500, 6000) * env(int(SR * 0.12), 0.01, 0.08), k, 0.1); k += 0.22
put(fx, chime(1318, 1.0), T['atlatl'], 0.08)
put(fx, whoosh(0.6), T['mizragin'] - 0.3, 0.12); put(fx, S(knock(1600), thump(0.1, 200) * 0.5), T['oturur'] + 0.2, 0.35); put(fx, chime(1046, 1.0), T['oturur'] + 0.2, 0.08)
put(fx, popfx(), T['eklem'] - 0.2, 0.12)
put(fx, bp(noise(1.6), 200, 1200) * np.linspace(0, 1, int(SR * 1.6)) ** 2, T['firlar'] - 1.6, 0.25)
put(fx, whoosh(0.35), T['firlar'] - 0.05, 0.35)
put(fx, whoosh(0.6), T['deney'] - 0.3, 0.12)
put(fx, blip(300, 600, 0.6), T['acemi'], 0.1); put(fx, blip(300, 1000, 0.9), T['atlatlla'], 0.12); put(fx, popfx(), T['yuzde'], 0.12); put(fx, chime(1318, 1.2), T['kapandi'], 0.1)
put(fx, whoosh(0.6), T['fransa'] - 0.3, 0.15); put(fx, chime(880, 1.4), T['on'], 0.09)
put(fx, whoosh(0.35), T['uzaktasin'] + 0.25, 0.35); put(fx, thump(0.12, 150), T['uzaktasin'] + 2.6, 0.2)
put(fx, chime(1046, 2.0), T['vur'] + 0.4, 0.12); put(fx, chime(1568, 2.0), T['vur'] + 0.55, 0.08)
# ---------------- mix ----------------
sr, v = wavfile.read(sys.argv[1] + '/voice.wav'); v = v.astype(np.float64) / 32768
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
e = np.sqrt(np.maximum(lp(voice ** 2, 4), 0)); e = np.clip(e / (e.max() + 1e-9) * 4, 0, 1)
duck = 1 - 0.55 * lp(e, 2)
mix = voice * 1.0 + mus * duck * 0.25 + fx * 0.65
r = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12); print("voice", r(voice), "music", r(mus * duck * 0.25), "fx", r(fx * 0.65))
mix = np.tanh(mix * 1.1) / 1.1
wavfile.write(sys.argv[1] + '/mix_raw.wav', SR, (mix / max(1, np.abs(mix).max()) * 0.95 * 32767).astype(np.int16))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', sys.argv[1] + '/mix_raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', sys.argv[1] + '/mix.wav'], check=True)
print('ok')
