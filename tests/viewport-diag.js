/* 多分辨率视口诊断：测量横向溢出、元素尺寸与布局 */
const { spawn } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const HTML = path.join(__dirname, '..', '七相仙录.html');
const PORT = 9500 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qixiang-vp-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl); this.seq = 1; this.pending = new Map();
    this.ready = new Promise((res, rej) => { this.ws.addEventListener('open', res); this.ws.addEventListener('error', rej); });
    this.ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
    });
  }
  send(method, params = {}) {
    const id = this.seq++;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(__dirname, name), Buffer.from(r.data, 'base64'));
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

(async () => {
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile, '--window-size=1500,1000', 'about:blank'
  ], { stdio: 'ignore' });
  let cdp;
  try {
    let target;
    for (let i = 0; i < 60; i++) {
      try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); target = l.find(x => x.type === 'page'); if (target) break; } catch (e) {}
      await sleep(200);
    }
    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: pathToFileURL(HTML).href });
    await sleep(900);
    await cdp.eval(`document.querySelector('[data-ob-action="start"]').click()`);
    await sleep(300);

    const sizes = [[360, 740], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
    for (const [w, h] of sizes) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 800 });
      await sleep(250);
      const info = await cdp.eval(`(() => {
        const q = s => document.querySelector(s);
        const box = s => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left)}; };
        const wide = [...document.querySelectorAll('body *')].filter(e => {
          const r = e.getBoundingClientRect();
          return r.width > window.innerWidth + 2 && getComputedStyle(e).position !== 'fixed';
        }).slice(0, 6).map(e => e.tagName + '.' + String(e.className).slice(0, 40) + ':' + Math.round(e.getBoundingClientRect().width));
        return {
          innerW: window.innerWidth, dpr: window.devicePixelRatio,
          scrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth,
          shell: box('.app-shell'), topbar: box('.topbar'), layout: box('.game-layout'),
          tabs: box('.main-tabs'), view: box('.view-root'),
          tabScrollW: q('.main-tabs') ? q('.main-tabs').scrollWidth : 0,
          font: getComputedStyle(document.body).fontSize,
          overflowing: wide
        };
      })()`);
      console.log(`--- ${w}x${h} ---`);
      console.log(JSON.stringify(info));
      assert(info.scrollW <= info.innerW + 2, `${w}px 不应出现横向溢出`);
      assert(info.overflowing.length === 0, `${w}px 不应有超出视口的元素: ${info.overflowing.join(', ')}`);
      assert(info.tabScrollW <= info.tabs.w + 2, `${w}px 7 个主菜单应全部可见，无需横滑`);
      assert.strictEqual(await cdp.eval(`document.querySelectorAll('.main-tabs .tab-btn').length`), 7);
      if (w <= 680) assert(info.topbar.h <= 130, `${w}px 顶栏高度应紧凑（实测 ${info.topbar.h}px）`);
      if (w >= 1900) assert(info.shell.w >= w - 16, `${w}px 电脑端应铺满全屏宽度（实测 ${info.shell.w}px）`);
      assert(await cdp.eval(`!!document.getElementById('fullscreen-btn')`), '全屏按钮应存在');
      if (w === 390 || w === 1920) await cdp.shot(`diag-${w}.png`);
      if (w === 390) {
        await cdp.eval(`document.querySelector('#more-btn').click()`);
        await sleep(150);
        await cdp.shot('diag-390-more.png');
        await cdp.eval(`document.querySelector('#more-btn').click()`);
        await cdp.eval(`document.querySelector('[data-tab="social"]').click()`);
        await sleep(200);
        await cdp.shot('diag-390-social.png');
        await cdp.eval(`document.querySelector('[data-tab="battle"]').click()`);
        await sleep(150);
        await cdp.eval(`document.querySelector('[data-action="start-battle"][data-mode="normal"]') ? document.querySelector('[data-action="start-battle"][data-mode="normal"]').click() : (document.querySelector('[data-action="start-battle"]')||{}).click()`);
        await sleep(300);
        await cdp.shot('diag-390-battle.png');
        const battleInfo = await cdp.eval(`({scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, skillBtns: document.querySelectorAll('.skill-btn').length})`);
        console.log('--- 390 battle ---', JSON.stringify(battleInfo));
      }
    }
  } finally {
    if (cdp) cdp.close();
    try { proc.kill(); } catch (e) {}
  }
})().catch(e => { console.error(e); process.exit(1); });
