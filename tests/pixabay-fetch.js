// 从 Pixabay Music 曲目页的 JSON-LD 读取 contentUrl，并用 curl 下载 MP3
// 用法：node tests/pixabay-fetch.js <trackId> <trackSlug> <outputFileName>
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [trackId, slug, outName] = process.argv.slice(2);
if (!trackId || !slug || !outName) { console.error('usage: node pixabay-fetch.js <id> <slug> <outFile>'); process.exit(1); }

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'audio');
fs.mkdirSync(OUT_DIR, { recursive: true });
const OUT = path.join(OUT_DIR, outName);
const port = 9800 + Math.floor(Math.random() * 150);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qx-pixabay-'));
const URL = 'https://pixabay.com/music/' + slug + '-' + trackId + '/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';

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
    '--user-data-dir=' + profile, '--window-size=1400,1000', 'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    const target = await getPageTarget();
    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.setUserAgentOverride', { userAgent: UA, acceptLanguage: 'en-US,en;q=0.9' });
    await cdp.send('Page.navigate', { url: URL });
    await sleep(6000);

    const meta = await cdp.eval(`(() => {
      let ld = null;
      document.querySelectorAll('script[type="application/ld+json"]').forEach(s => {
        try {
          const j = JSON.parse(s.textContent);
          const arr = Array.isArray(j) ? j : (j['@graph'] || [j]);
          const a = arr.find(o => o && (o['@type'] === 'AudioObject' || o.contentUrl));
          if (a) ld = a;
        } catch (e) {}
      });
      const ogAudio = document.querySelector('meta[property="og:audio"]');
      const title = document.querySelector('meta[property="og:title"]') || {};
      const desc = document.querySelector('meta[name="description"]') || {};
      return {
        contentUrl: (ld && (ld.contentUrl || ld.contentURL)) || (ogAudio && ogAudio.content) || '',
        name: (ld && ld.name) || title.content || document.title,
        creator: (ld && ld.creator && (ld.creator.name || ld.creator)) || '',
        duration: (ld && ld.duration) || '',
        description: desc.content || '',
        pageUrl: location.href
      };
    })()`);

    console.log('TRACK :', meta.name);
    console.log('ARTIST:', meta.creator);
    console.log('LENGTH:', meta.duration);
    console.log('MP3   :', meta.contentUrl ? meta.contentUrl.slice(0, 140) + '...' : '(none)');
    console.log('PAGE  :', meta.pageUrl);
    if (!meta.contentUrl) throw new Error('页面未找到 contentUrl');

    const cfg = path.join(os.tmpdir(), 'qx-curl-' + port + '.cfg');
    fs.writeFileSync(cfg, 'user-agent = "' + UA + '"\nreferer = "https://pixabay.com/"\n');
    const dl = spawnSync('curl', ['-sS', '-L', '-m', '300', '--config', cfg, meta.contentUrl, '-o', OUT, '-w', '%{http_code} %{size_download} %{content_type}'], { encoding: 'utf8' });
    fs.unlinkSync(cfg);
    console.log('DOWNLOAD:', (dl.stdout || '').trim(), dl.stderr ? dl.stderr.trim() : '');
    if (fs.existsSync(OUT)) {
      const buf = fs.readFileSync(OUT);
      const isMp3 = (buf.length > 3 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) || (buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0);
      console.log('SAVED :', OUT, '|', buf.length, 'bytes |', isMp3 ? 'valid MPEG/MP3 header' : 'UNEXPECTED FORMAT');
      if (!isMp3 || buf.length < 50000) { console.error('ERROR: 下载内容不是有效音频'); process.exitCode = 2; }
    }
    fs.writeFileSync(OUT + '.meta.json', JSON.stringify(meta, null, 2));
  } catch (e) {
    console.error('ERROR', e.message);
    process.exitCode = 1;
  } finally {
    if (cdp) cdp.close();
    spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    process.exit(process.exitCode || 0);
  }
})();
