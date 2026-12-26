// 用无头 Edge 打开 Pixabay Music 搜索页，列出曲目（曲名、作者、时长、页面链接）
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const query = process.argv[2] || 'guzheng';
const port = 9700 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qx-pixabay-'));
const URL = 'https://pixabay.com/music/search/' + encodeURIComponent(query) + '/';

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
        else p.resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.seq++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)); }
      }, 30000);
      this.pending.set(id, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面脚本执行异常: ' + JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function getPageTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/json/list');
      const list = await res.json();
      const page = list.find(x => x.type === 'page');
      if (page) return page;
    } catch (e) {}
    await sleep(200);
  }
  throw new Error('无法连接 Edge DevTools');
}

(async () => {
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio', '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile, '--window-size=1400,2200', 'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    const target = await getPageTarget();
    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.setUserAgentOverride', {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      acceptLanguage: 'en-US,en;q=0.9'
    });
    await cdp.send('Page.navigate', { url: URL });
    await sleep(8000);
    console.log('URL:', await cdp.eval('location.href'));
    console.log('TITLE:', await cdp.eval('document.title'));
    const info = await cdp.eval(`(() => {
      const out = [];
      document.querySelectorAll('a[href*="/music/"]').forEach(a => {
        const m = a.href.match(/pixabay\\.com\\/music\\/([a-z0-9-]+)-(\\d+)\\/?$/i);
        if (!m) return;
        const txt = (a.textContent || '').replace(/\\s+/g, ' ').trim();
        if (!txt) return;
        out.push({ slug: m[1], id: m[2], title: txt.slice(0, 100), href: a.href });
      });
      const seen = new Set();
      return out.filter(x => { if (seen.has(x.id)) return false; seen.add(x.id); return true; })
        .filter(x => !/^(search|discover|genres|moods|themes|instruments|royalty-free|downloads|latest|editors|collections)/i.test(x.slug));
    })()`);
    console.log('COUNT:', info.length);
    info.slice(0, 40).forEach((t, i) => console.log(String(i + 1).padStart(2, ' '), '#' + t.id, '|', t.title));
  } catch (e) {
    console.error('ERROR', e.message);
  } finally {
    if (cdp) cdp.close();
    spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    process.exit(0);
  }
})();
