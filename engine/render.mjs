// run from repo root: EP=episodes/NNN-slug [SD=outdir] node engine/render.mjs stills 1,5,10 [scale] | EP=... node engine/render.mjs video out.mp4 [fps] [t0] [t1]
// usage: node render.mjs stills 1,5,10 [scale]   |  node render.mjs video out.mp4 [fps] [t0] [t1]
import puppeteer from 'puppeteer-core';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EP = process.env.EP || 'episodes/001-su';  // episode folder relative to repo root
const OUT = process.env.SD ? path.resolve(process.env.SD) : path.resolve('stills');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const port = srv.address().port;
const [mode, arg, a3, a4, a5] = process.argv.slice(2);
const scale = mode === 'stills' ? (a3 || '0.5') : '1';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage();
page.on('console', m => console.log('[page]', m.text())); page.on('pageerror', e => console.log('[err]', e.message));
await page.setViewport({ width: 600, height: 1000 });
const sceneQ = fs.existsSync(path.join(root, EP, 'scene.js')) ? `&scene=/${EP}/scene.js` : '';
await page.goto(`http://localhost:${port}/engine/index.html?scale=${scale}&ep=/${EP}${sceneQ}`);
await page.waitForFunction('window.READY === true', { timeout: 60000 });
const grab = async t => Buffer.from((await page.evaluate(t => window.frameJPEG(t, 0.93), t)).split(',')[1], 'base64');
if (mode === 'stills') {
  fs.mkdirSync(OUT, { recursive: true });
  for (const t of arg.split(',').map(Number)) { const t0 = Date.now(); fs.writeFileSync(path.join(OUT, `s_${t.toFixed(2)}.jpg`), await grab(t)); console.log('still', t, Date.now() - t0, 'ms'); }
} else {
  const fps = +(a3 || 30), t0 = +(a4 || 0), t1 = +(a5 || await page.evaluate('window.DUR'));
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', arg], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round((t1 - t0) * fps); const st = Date.now();
  for (let i = 0; i < n; i++) { const b = await grab(t0 + i / fps); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (i % 60 === 0) console.log(`frame ${i}/${n} ${((Date.now() - st) / 1000 / (i + 1)).toFixed(2)}s/f`); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await browser.close(); srv.close();
