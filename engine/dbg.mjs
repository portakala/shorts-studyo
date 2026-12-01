import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const root='/root/su-short/render'; const srv=http.createServer((q,s)=>{const p=path.join(root,q.url.split('?')[0]);fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':'text/html'});s.end(d);});}).listen(0);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const pg=await b.newPage(); pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html?scale=0.25`); await pg.waitForFunction('window.READY===true');
for(const t of process.argv.slice(2)) console.log(t, await pg.evaluate(t=>window.dbg(+t),t));
await b.close(); srv.close();
