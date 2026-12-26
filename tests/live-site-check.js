// 验证线上站点（GitHub Pages）能正常加载并运行游戏
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://zlks2012.github.io/qixiang-xianlu/';
const PORT = 10400 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qx-live-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 1; this.pending = new Map();
    this.ready = new Promise((res, rej) => { this.ws.addEventListener('open', res); this.ws.addEventListener('error', rej); });
    this.ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
    });
  }
  send(method, params = {}) {
    const id = this.seq++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('timeout ' + method)); } }, 60000);
      this.pending.set(id, { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
}

async function pageTarget() {
  for (let i = 0; i < 80; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(x => x.type === 'page'); if (p) return p; } catch (e) {}
    await sleep(250);
  }
  throw new Error('no devtools');
}

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--mute-audio', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=1500,1000', 'about:blank'], { stdio: 'ignore' });
  let cdp; const checks = []; let failed = 0;
  try {
    const t = await pageTarget();
    cdp = new CDP(t.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: URL });
    // 等待加载完成（站点 5MB）
    for (let i = 0; i < 120; i++) {
      await sleep(500);
      const ready = await cdp.eval('document.readyState');
      if (ready === 'complete') break;
    }
    await sleep(2500);
    const title = await cdp.eval('document.title');
    checks.push(['页面标题正确', title.includes('七相仙录'), title]);
    checks.push(['无 Cloudflare/404 拦截页', !(await cdp.eval(`/404|not found|just a moment|cloudflare/i.test(document.body.innerText)`))]);
    checks.push(['游戏模块已加载', await cdp.eval('!!(window.GAME_DATA && window.GameEngine && window.QXGame)')]);
    checks.push(['立绘资源已内嵌', await cdp.eval('!!(window.GAME_ASSETS && Object.keys(GAME_ASSETS.portraits||{}).length === 7)')]);
    checks.push(['音乐资源已内嵌', await cdp.eval('!!(window.GAME_AUDIO && Object.keys(GAME_AUDIO.tracks||{}).length === 3)')]);
    checks.push(['音乐管理器可用', await cdp.eval('!!(window.GameBGM && GameBGM.scenes().length === 3)')]);
    checks.push(['特效系统可用', await cdp.eval('!!(window.BattleVFX && typeof BattleVFX.playEvents === "function")')]);
    checks.push(['创角界面已渲染', await cdp.eval('!!document.querySelector(".onboarding-shell")'),
      'sect cards: ' + await cdp.eval('document.querySelectorAll("[data-ob=sect]").length')]);
    // 完整创角进入游戏
    await cdp.eval(`document.querySelector('[data-ob="sect"][data-id="sun"]').click()`);
    await cdp.eval(`document.querySelector('[data-ob="prof"][data-id="talisman"]').click()`);
    await cdp.eval(`document.querySelector('[data-ob="fate"][data-id="lingchong"]').click()`);
    await cdp.eval(`(() => { const i=document.getElementById('ob-name'); i.value='线上道君'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-ob-action="start"]').click(); })()`);
    await sleep(1500);
    checks.push(['创角完成进入主界面', await cdp.eval('!!(QXGame.getState() && QXGame.getState().name)')]);
    checks.push(['门派立绘样式表已注入', await cdp.eval('!!document.getElementById("qx-asset-styles")')]);
    checks.push(['门派立绘背景已应用', await cdp.eval(`(() => {
      const el = document.querySelector('.portrait-art-p-sun, .portrait-art');
      if (!el) return false;
      const bg = getComputedStyle(el).backgroundImage;
      return bg.includes('data:image/webp') && bg.length > 200;
    })()`)]);
    // 进入战斗
    await cdp.eval(`(() => { const b=document.querySelector('[data-action="start-battle"][data-mode="normal"]'); if (b) b.click(); })()`);
    await sleep(1200);
    checks.push(['战斗可正常进入', await cdp.eval('!!(QXGame.getState().battle && !QXGame.getState().battle.ended)')]);
    checks.push(['战场特效画布已挂载', await cdp.eval('!!document.querySelector(".battle-stage > .ambient-canvas")')]);
    // 音乐解码
    await cdp.eval('GameBGM.unlock(); GameBGM.play("battle", {fade:0.05})');
    let musicOk = false;
    for (let i = 0; i < 50; i++) { await sleep(200); if (await cdp.eval('GameBGM.getState().loaded.length > 0')) { musicOk = true; break; } }
    checks.push(['背景音乐可解码播放', musicOk, 'loaded: ' + JSON.stringify(await cdp.eval('GameBGM.getState().loaded'))]);
    // 截图
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(__dirname, 'shot-live-site.png'), Buffer.from(shot.data, 'base64'));
    console.log('\n== 线上站点验证 (' + URL + ') ==');
    checks.forEach(([n, ok, d]) => { if (!ok) failed++; console.log('  ' + (ok ? 'PASS' : 'FAIL') + ' ' + n + (d ? '  -> ' + d : '')); });
    console.log(failed === 0 ? '\n线上站点验证全部通过。' : '\n有 ' + failed + ' 项未通过。');
    process.exitCode = failed === 0 ? 0 : 1;
  } catch (e) {
    console.error('ERROR', e.message); process.exitCode = 1;
  } finally {
    if (cdp) try { cdp.ws.close(); } catch (e) {}
    spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    setTimeout(() => process.exit(process.exitCode || 0), 200);
  }
})();
