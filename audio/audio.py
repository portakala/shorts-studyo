import sys  # usage: python3 audio/audio.py episodes/NNN-slug  -- EVENT TIMES ARE EPISODE-SPECIFIC: copy to the episode folder and edit
import numpy as np, json, subprocess
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 73.0; N = int(SR * DUR)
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
pent = [69, 72, 74, 76, 79, 81, 84]
t = 0.0; bi = 0
while t < DUR:
    root, ch = prog[bi % 4]
    india = 57 <= t < 65.85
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

# ambience: wind + birds (outdoor), room tone indoors
amb = lp(noise(DUR), 500) * 0.06 + bp(noise(DUR), 2000, 6000) * 0.008
tt = np.arange(N) / SR
outdoor = ~((tt >= 57) & (tt < 65.85))
amb *= outdoor
for k in range(26):
    ts = rng.uniform(0.5, 56)
    for j in range(rng.integers(2, 5)): put(fx, blip(3200 + rng.uniform(-400, 600), 4200, 0.07), ts + j * 0.11, 0.05)
fx += amb
# footsteps
for i in range(6): put(fx, S(thump(0.1, 110), hp(noise(0.05), 1500) * 0.1), 0.25 + i * 0.37, 0.35)
put(fx, thump(0.2, 70), 2.3, 0.4)  # kneel
for i, f in enumerate([700, 900, 800, 1100]): put(fx, blip(f, f * 1.5, 0.08), 3.65 + i * 0.14, 0.18)  # microbes appear
put(fx, blip(500, 160, 0.6), 7.35, 0.25)  # sick
put(fx, stream(1.6), 9.2, 0.18); put(fx, splash(), 9.25, 0.12)
put(fx, whoosh(1.5), 11.3, 0.12)
put(fx, rattle(0.6, 60, 2500), 17.75, 0.25)
put(fx, rattle(0.6, 160, 6000), 18.9, 0.12)
put(fx, rattle(0.6, 30, 1800), 21.25, 0.3)
put(fx, stream(2.8), 23.0, 0.16)
k = 23.9
while k < 31.6: put(fx, drip(), k, 0.16); k += 0.45 + rng.uniform(-0.05, 0.05)
put(fx, chime(1318, 1.4), 26.0, 0.12)
for i, f in enumerate([800, 1000, 700, 1200]): put(fx, blip(f, f * 1.4, 0.07), 29.75 + i * 0.12, 0.15)
fire = crackle(DUR - 31.0) * 0.12
fe = np.ones(len(fire)); ft = 31.0 + np.arange(len(fire)) / SR
fe *= np.where((ft >= 57) & (ft < 65.85), 0.0, 1.0); fe *= np.clip((ft - 31.0) / 0.5, 0, 1)
fe *= np.where((ft >= 51.35) & (ft < 57), 0.5, 1.0)
put(fx, fire * fe, 31.0)
put(fx, popfx(), 36.3, 0.25); put(fx, blip(220, 140, 0.25), 37.15, 0.2)
put(fx, sizzle(2.4), 39.0, 0.05)
put(fx, rattle(0.8, 25, 3000), 43.6, 0.2)
put(fx, boom(), 44.396, 0.9)
for i in range(5): put(fx, S(thump(0.08, 300), hp(noise(0.04), 2000) * 0.2), 44.9 + i * 0.13, 0.15)
put(fx, sizzle(1.6) * 1.0, 45.55, 0.12)
for i, d in enumerate([49.63, 50.08, 50.53]): put(fx, whoosh(0.3), d, 0.08); put(fx, splash(), d + 0.55, 0.3); put(fx, sizzle(1.2), d + 0.58, 0.12)
bub = np.zeros(int(SR * 21))
for _ in range(1400):
    i = rng.integers(len(bub) - 3000); f = rng.uniform(300, 900); L = 2000; tb = np.arange(L) / SR
    bub[i:i + L] += np.sin(2 * np.pi * f * tb * (1 + tb * 8)) * np.exp(-tb * 60)
bt = 51.4 + np.arange(len(bub)) / SR
be = np.clip((bt - 51.4) / 2.0, 0, 1) * np.where((bt >= 57) & (bt < 65.85), 0, 1) * np.where(bt > 65.85, np.clip(1 - (bt - 66) / 4, 0, 1) * 0.5, 1)
put(fx, bub * be, 51.4, 0.05)
for i in range(13): put(fx, tick(), 53.48 + i * 0.25, 0.25)
for i, f in enumerate([900, 800, 700, 600, 500]): put(fx, blip(f, f * 0.6, 0.18), 55.1 + i * 0.28, 0.12)
# india: writing scratches + icon pops
k = 57.2
while k < 65.5:
    put(fx, bp(noise(0.12), 2500, 7000) * env(int(SR * 0.12), 0.02, 0.06), k, 0.05); k += 0.3 + rng.uniform(0, 0.25)
put(fx, popfx(), 63.08, 0.3); put(fx, chime(880, 1.0), 63.1, 0.1)
put(fx, popfx(), 63.87, 0.3); put(fx, chime(1175, 1.0), 63.9, 0.1)
# finale
put(fx, S(blip(400, 600, 0.25) * 0.5, lp(noise(0.3), 1200) * 0.2), 70.3, 0.2)  # sip
put(fx, chime(1046, 2.0), 71.4, 0.12); put(fx, chime(1568, 2.0), 71.55, 0.08)
# transitions
for c in [3.45, 8.6, 16.6, 27.05, 31.65, 45.4, 47.2, 51.35, 57.0, 65.85]: put(fx, whoosh(0.4), c - 0.2, 0.06)

# ---------------- mix ----------------
sr, v = wavfile.read(sys.argv[1] + '/voice.wav'); v = v.astype(np.float64) / 32768
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
e = np.sqrt(np.maximum(lp(voice ** 2, 4), 0)); e = np.clip(e / (e.max() + 1e-9) * 4, 0, 1)
duck = 1 - 0.55 * lp(e, 2)
mix = voice * 1.0 + mus * duck * 0.3 + fx * 0.5
r = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12); print("voice", r(voice), "music", r(mus * duck * 0.3), "fx", r(fx * 0.5))
mix = np.tanh(mix * 1.1) / 1.1
wavfile.write(sys.argv[1] + '/mix_raw.wav', SR, (mix / max(1, np.abs(mix).max()) * 0.95 * 32767).astype(np.int16))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', sys.argv[1] + '/mix_raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', sys.argv[1] + '/mix.wav'], check=True)
print('ok')
