// Looks at pages in a real browser: node look.mjs <folder with the site> <folder for pictures> <plan.json>. The plan is [[address, width, name, height or 0 for the whole page], ...]
// Also measures what a reader notices: things wider than the screen, contrast, size of what is loaded, words over drawings.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import zlib from 'node:zlib';
const [site, out, planFile] = process.argv.slice(2), plan = JSON.parse(fs.readFileSync(planFile, 'utf8')); fs.mkdirSync(out, { recursive: true });
const kinds = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.md': 'text/markdown' };
http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = u.startsWith('/_share/') ? path.join(site, '..', 'share', u.slice(8)) : path.join(site, u); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const e = path.extname(f), zip = /html|css|js|svg|md/.test(e), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': (kinds[e] ?? 'text/plain') + (zip ? ';charset=utf-8' : ''), ...(zip ? { 'content-encoding': 'gzip' } : {}) }); r.end(zip ? zlib.gzipSync(b) : b); }).listen(8099);
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=9222', '--user-data-dir=/tmp/look', 'about:blank'], { stdio: 'ignore' });
let tab; for (let i = 0; i < 60 && !tab; i++) { await new Promise((s) => setTimeout(s, 250)); tab = await fetch('http://127.0.0.1:9222/json').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((s) => (ws.onopen = s)); let n = 0, bytes = 0, bad = []; const open = new Map(), waits = new Map();
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { open.get(m.id)?.(m.result ?? m); open.delete(m.id); } if (m.method === 'Network.loadingFinished') bytes += m.params.encodedDataLength; if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) bad.push(m.params.response.url); if (m.method === 'Runtime.exceptionThrown') bad.push('script: ' + m.params.exceptionDetails.text); waits.get(m.method)?.(); };
const send = (method, params = {}) => new Promise((s) => { open.set(++n, s); ws.send(JSON.stringify({ id: n, method, params })); }), wait = (e) => new Promise((s) => { waits.set(e, s); setTimeout(s, 9000); });
for (const d of ['Page', 'Network', 'Runtime']) await send(d + '.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
const measure = `(async()=>{const o=[];const W=document.documentElement.clientWidth;if(document.documentElement.scrollWidth>W)o.push('wider than the screen by '+(document.documentElement.scrollWidth-W));
const lum=(c)=>{const v=c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const rgb=(s)=>(s.match(/[\\d.]+/g)||[]).map(Number);
const back=(e)=>{for(;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c.length&&(c[3]??1)>.9)return c.slice(0,3)}return[28,28,47]};
const lands=[...document.querySelectorAll('.land')].map(e=>e.getBoundingClientRect());const seen=new Set();
const walk=document.createTreeWalker(document.body,4);while(walk.nextNode()){const t=walk.currentNode,e=t.parentElement;if(!t.textContent.trim()||e.closest('script,.sr,.skip')||!e.checkVisibility())continue;const s=getComputedStyle(e),a=lum(rgb(s.color).slice(0,3)),b=lum(back(e)),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),big=parseFloat(s.fontSize)>=24;if(r<(big?3:4.5)){const k='contrast '+r.toFixed(2)+' '+t.textContent.trim().slice(0,30);if(!seen.has(k)){seen.add(k);o.push(k)}}
const g=document.createRange();g.selectNodeContents(t);const q=g.getBoundingClientRect();if(e.closest('.sky')&&!e.closest('.front'))for(const l of lands)if(q.bottom>l.top+l.height*.12&&q.top<l.bottom)o.push('words over the drawing: '+t.textContent.trim().slice(0,30));if(q.right>W+1||q.left<-1)if(!e.closest('pre,.table,.line'))o.push('cut off: '+t.textContent.trim().slice(0,30))}
document.querySelectorAll('a,button,summary').forEach(e=>{const q=e.getBoundingClientRect();if(W<500&&q.height&&q.height<24&&!e.closest('p,li,h1,h2,h3,h4'))o.push('small to press: '+e.textContent.trim().slice(0,30))});
return JSON.stringify([...new Set(o)].slice(0,12))})()`;
const result = [];
for (const [url, width, name, high = 0] of plan) {
  bytes = 0; bad = []; await send('Emulation.setDeviceMetricsOverride', { width, height: high || (width < 500 ? 812 : 900), deviceScaleFactor: 1, mobile: width < 500 });
  const loaded = wait('Page.loadEventFired'); await send('Page.navigate', { url: 'http://127.0.0.1:8099' + url }); await loaded; await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(()=>1)', awaitPromise: true }); await new Promise((s) => setTimeout(s, 250)); const first = bytes;
  const cls = 0, says = JSON.parse((await send('Runtime.evaluate', { expression: measure, awaitPromise: true })).result?.value ?? '["not measured"]');
  if (name) { if (!high) { await send('Runtime.evaluate', { expression: `document.querySelectorAll('img[loading]').forEach(i=>{i.loading='eager';i.decoding='sync'});Promise.all([...document.images].map(i=>Promise.race([i.decode().catch(()=>1),new Promise(r=>setTimeout(r,15000))]))).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))`, awaitPromise: true }); }
    const { cssContentSize: c } = await send('Page.getLayoutMetrics'); const tall = Math.min(high || c.height, 14000);
    const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 82, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: tall, scale: 1 } }); fs.writeFileSync(path.join(out, name + '.webp'), Buffer.from(shot.data, 'base64')); }
  result.push({ url, width, kb: Math.round(first / 1024), says, bad });
}
fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result)); ws.close(); chrome.kill(); process.exit(0);
