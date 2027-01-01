// node render.mjs isler.json [isci]  -> her iş: video (mp4, sessiz) ya da kareler (jpg)
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url); let pw; for (const ad of ['playwright', 'playwright-core', process.env.PLAYWRIGHT_YOLU].filter(Boolean)) { try { pw = req(ad); break; } catch { } }
if (!pw) { console.error('HATA: playwright bulunamadı. Bkz. references/kurulum.md'); process.exit(3); }
const [, , isDosya, isciArg] = process.argv, isler = JSON.parse(fs.readFileSync(isDosya, 'utf8')), burasi = path.dirname(fileURLToPath(import.meta.url));
const ac = { args: ['--disable-web-security', '--allow-file-access-from-files'] }; if (process.env.CHROMIUM_YOLU) ac.executablePath = process.env.CHROMIUM_YOLU;
let sira = 0, hata = 0; const N = Math.min(isler.length, Number(isciArg) || 1), bas = Date.now();
async function isci() {
  const b = await pw.chromium.launch(ac); const s = await b.newPage(); s.on('pageerror', e => console.error('sayfa:', e.message));
  while (sira < isler.length) {
    const i = isler[sira++]; try {
      await s.goto(pathToFileURL(path.join(burasi, 'sahne.html')).href); if (i.resimDosya) { const u = path.extname(i.resimDosya).slice(1).replace('jpg', 'jpeg'); i.resim = `data:image/${u};base64,` + fs.readFileSync(i.resimDosya).toString('base64'); }
      await s.evaluate(x => window.hazirla(x), i);
      if (i.kareler) { for (const [n, yol] of i.kareler) fs.writeFileSync(yol, Buffer.from(await s.evaluate(x => window.kareAl(x), n), 'base64')); }
      else {
        const gec = i.cikti.replace(/\.mp4$/, '.yarim.mp4'), f = spawn(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(i.fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(i.crf || 17), '-pix_fmt', 'yuv420p', '-r', String(i.fps), '-video_track_timescale', '90000', gec], { stdio: ['pipe', 'inherit', 'inherit'] });
        const bitti = new Promise((r, x) => { f.setMaxListeners(0); f.stdin.setMaxListeners(0); f.on('close', k => k ? x(new Error('ffmpeg ' + k)) : r()); f.on('error', x); f.stdin.on('error', () => { }); });
        for (let n = 0; n < i.kare; n++) if (!f.stdin.write(Buffer.from(await s.evaluate(x => window.kareAl(x), n), 'base64'))) await new Promise(r => { const s = () => { f.stdin.off('drain', s); f.off('close', s); r(); }; f.stdin.once('drain', s); f.once('close', s); });
        f.stdin.end(); await bitti; fs.renameSync(gec, i.cikti);
      }
      console.log(`tamam ${i.id} (${((Date.now() - bas) / 1000).toFixed(0)} sn)`);
    } catch (e) { hata++; console.error(`HATA ${i.id}: ${e.message}`); }
  } await b.close();
}
await Promise.all(Array.from({ length: N }, isci)); process.exit(hata ? 1 : 0);
