// 对特效截图做几何与可见性检查（不依赖视觉模型）
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, '七相仙录.html');
const PORT = 10100 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qx-vfxcheck-'));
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
      const t = setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('timeout ' + method)); } }, 25000);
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
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(x => x.type === 'page'); if (p) return p; } catch (e) {}
    await sleep(200);
  }
  throw new Error('no devtools');
}

function rectCheck(name, r, opts) {
  const issues = [];
  if (r.width < opts.minW) issues.push(`宽度过小 ${r.width.toFixed(0)}<${opts.minW}`);
  if (r.height < opts.minH) issues.push(`高度过小 ${r.height.toFixed(0)}<${opts.minH}`);
  if (r.width > opts.maxW) issues.push(`宽度过大 ${r.width.toFixed(0)}>${opts.maxW}`);
  if (r.height > opts.maxH) issues.push(`高度过大 ${r.height.toFixed(0)}>${opts.maxH}`);
  if (opts.inViewport) {
    if (r.left < -4) issues.push(`左侧溢出 ${r.left.toFixed(0)}`);
    if (r.top < -4) issues.push(`顶部溢出 ${r.top.toFixed(0)}`);
    if (r.right > opts.vw + 4) issues.push(`右侧溢出 ${r.right.toFixed(0)}>${opts.vw}`);
    if (r.bottom > opts.vh + 4) issues.push(`底部溢出 ${r.bottom.toFixed(0)}>${opts.vh}`);
  }
  if (opts.centerX && Math.abs((r.left + r.right) / 2 - opts.centerX) > (opts.tolX || 60)) {
    issues.push(`未水平居中 中心${((r.left + r.right) / 2).toFixed(0)} 期望${opts.centerX}`);
  }
  return issues;
}

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--window-size=1500,1000', 'about:blank'], { stdio: 'ignore' });
  let cdp; const report = []; let failed = 0;
  try {
    const t = await pageTarget();
    cdp = new CDP(t.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: pathToFileURL(HTML).href });
    await sleep(1200);
    // 若存在旧存档则直接进入；否则走完整创角流程
    const hasSave = await cdp.eval('!!(window.QXGame && QXGame.getState())');
    if (!hasSave) {
      await cdp.eval(`document.querySelector('[data-ob="sect"][data-id="sun"]').click()`);
      await cdp.eval(`document.querySelector('[data-ob="prof"][data-id="talisman"]').click()`);
      await cdp.eval(`document.querySelector('[data-ob="fate"][data-id="lingchong"]').click()`);
      await cdp.eval(`(() => { const i=document.getElementById('ob-name'); i.value='特效道君'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-ob-action="start"]').click(); })()`);
      await sleep(1000);
    }
    await cdp.eval(`window.QXGame.setTab('battle')`);
    await sleep(400);
    // 直接用引擎开一场首领战，保证战场与敌人卡已渲染
    await cdp.eval(`(() => {
      const s = QXGame.getState();
      if (!s.battle || s.battle.ended) { GameEngine.startBattle(s, { mode: 'boss' }); }
      window.QXGame.setTab('battle');
    })()`);
    await sleep(1000);
    for (let i = 0; i < 20 && !(await cdp.eval('!!document.querySelector(".battle-stage")')); i++) await sleep(150);

    const stageRect = await cdp.eval(`(() => { const r = document.querySelector('.battle-stage').getBoundingClientRect(); return {left:r.left,top:r.top,width:r.width,height:r.height}; })()`);
    const scx = stageRect.left + stageRect.width / 2;

    // --- 奥义领域 ---
    await sleep(300);
    await cdp.eval(`(() => { const s=QXGame.getState(); const e=s.battle.enemies.find(x=>!x.dead); BattleVFX.playEvents([
      {meta:{kind:'cast',attackerRef:'player',skillName:'五雷轰顶',skillType:'ultimate',phase:'金'}},
      {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:500,phase:'金'}},
      {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:500,phase:'金'}},
      {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:500,phase:'金'}}
    ]); })()`);
    let domainSeen = false;
    for (let i = 0; i < 30; i++) { await sleep(80); if (await cdp.eval('!!document.querySelector(".phase-domain")')) { domainSeen = true; break; } }
    report.push(['奥义领域 DOM 存在', domainSeen]);
    if (domainSeen) {
      await sleep(260);
      const info = await cdp.eval(`(() => {
        const d = document.querySelector('.phase-domain'); const dr = d.getBoundingClientRect();
        const circles = [...d.querySelectorAll('.domain-circle')].map(c => { const r = c.getBoundingClientRect(); return {w:r.width,h:r.height,op:parseFloat(getComputedStyle(c).opacity)}; });
        const runes = [...d.querySelectorAll('.domain-rune')];
        const runeVisible = runes.filter(r => { const b = r.getBoundingClientRect(); return b.width > 6 && b.height > 6 && parseFloat(getComputedStyle(r).opacity) > 0.05; }).length;
        const cs = getComputedStyle(d);
        return { dom: {w:dr.width,h:dr.height,left:dr.left,top:dr.top}, circles, runeCount: runes.length, runeVisible,
          overflow: cs.overflow, zIndex: cs.zIndex, opacity: parseFloat(cs.opacity),
          centerOffset: Math.abs((dr.left+dr.right)/2 - (${scx})) };
      })()`);
      const issues = [];
      issues.push(...rectCheck('domain', info.dom, { minW: stageRect.width * 0.9, minH: stageRect.height * 0.9, maxW: stageRect.width + 8, maxH: stageRect.height + 8 }));
      if (info.circles.length !== 3) issues.push('法阵圈数应为3，实际' + info.circles.length);
      info.circles.forEach((c, i) => { if (c.op < 0.25) issues.push(`法阵圈${i + 1}透明度过低 ${c.op}`); if (c.w < 100) issues.push(`法阵圈${i + 1}尺寸过小 ${c.w.toFixed(0)}`); });
      if (info.circles[2] && info.circles[2].w <= info.circles[1].w) issues.push('法阵圈未由内向外递增');
      if (info.runeCount < 7) issues.push('符文数量不足7个：' + info.runeCount);
      if (info.runeVisible < 5) issues.push('可见符文过少：' + info.runeVisible);
      if (info.overflow !== 'hidden') issues.push('领域未裁切溢出，可能撑破战场');
      if (!(info.zIndex >= 50 && info.zIndex < 62)) issues.push('层级 z=' + info.zIndex + ' 可能遮挡字卡或血条');
      if (info.centerOffset > 40) issues.push(`法阵未居中，偏移 ${info.centerOffset.toFixed(0)}px`);
      report.push(['奥义领域几何与层级正确', issues.length === 0, issues.join('；')]);
    }

    // --- 连击计数 ---
    let comboSeen = false;
    for (let i = 0; i < 25; i++) { await sleep(80); if (await cdp.eval('!!document.querySelector(".combo-counter")')) { comboSeen = true; break; } }
    report.push(['连击计数 DOM 存在', comboSeen]);
    if (comboSeen) {
      const ci = await cdp.eval(`(() => {
        const el = document.querySelector('.combo-counter'); const r = el.getBoundingClientRect();
        const st = document.querySelector('.battle-stage').getBoundingClientRect();
        const num = el.querySelector('.combo-num'); const nr = num.getBoundingClientRect();
        // 检查是否遮挡敌人血条或我方技能按钮
        const overlaps = [];
        document.querySelectorAll('.battle-stage [data-unit-ref], .battle-stage .skill-btn, .battle-stage .hp-bar, .battle-stage .hp-track').forEach(t => {
          const tr = t.getBoundingClientRect(); if (tr.width === 0) return;
          const hit = !(r.right < tr.left || r.left > tr.right || r.bottom < tr.top || r.top > tr.bottom);
          if (hit) overlaps.push(t.className.split(' ')[0] || t.tagName);
        });
        return { rect: {left:r.left,top:r.top,width:r.width,height:r.height,right:r.right,bottom:r.bottom},
          inside: r.left >= st.left && r.right <= st.right && r.top >= st.top && r.bottom <= st.bottom,
          numText: num.textContent, numSize: parseFloat(getComputedStyle(num).fontSize),
          overlaps: [...new Set(overlaps)], opacity: parseFloat(getComputedStyle(el).opacity) };
      })()`);
      const issues = [];
      if (!ci.inside) issues.push('连击计数超出战场边界');
      if (parseInt(ci.numText, 10) < 2) issues.push('连击数值异常：' + ci.numText);
      if (ci.numSize < 18) issues.push('连击数字字号过小 ' + ci.numSize);
      if (ci.overlaps.length) issues.push('遮挡关键元素：' + ci.overlaps.join(','));
      report.push(['连击计数位置与可读性正确', issues.length === 0, issues.join('；')]);
    }
    await sleep(1300);

    // --- 结果字卡 ---
    await cdp.eval(`BattleVFX.playEvents([], { result: 'victory' })`);
    let bannerSeen = false;
    for (let i = 0; i < 25; i++) { await sleep(80); if (await cdp.eval('!!document.querySelector(".vfx-result-banner")')) { bannerSeen = true; break; } }
    report.push(['结果字卡 DOM 存在', bannerSeen]);
    if (bannerSeen) {
      await sleep(180);
      const bi = await cdp.eval(`(() => {
        const el = document.querySelector('.vfx-result-banner'); const r = el.getBoundingClientRect();
        const w = el.querySelector('.vfx-result-word'); const wr = w.getBoundingClientRect();
        const cs = getComputedStyle(w);
        return { rect: {left:r.left,top:r.top,width:r.width,height:r.height,right:r.right,bottom:r.bottom},
          word: w.textContent, wordSize: parseFloat(cs.fontSize), letterSpacing: cs.letterSpacing,
          color: cs.color, textShadow: cs.textShadow !== 'none', wordWidth: wr.width,
          centerOffset: Math.abs((r.left+r.right)/2 - (${scx})) };
      })()`);
      const issues = [];
      if (!bi.word.includes('胜利')) issues.push('字卡文案错误：' + bi.word);
      if (bi.wordSize < 30) issues.push('字号过小 ' + bi.wordSize);
      if (bi.wordWidth > stageRect.width * 0.9) issues.push('文字过宽，可能被截断');
      if (!bi.textShadow) issues.push('缺少发光效果，暗底下难读');
      if (bi.centerOffset > 60) issues.push(`未居中，偏移 ${bi.centerOffset.toFixed(0)}px`);
      report.push(['结果字卡居中与可读性正确', issues.length === 0, issues.join('；')]);
    }

    // --- 移动端：特效元素不溢出 ---
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(600);
    const mOverflow = await cdp.eval(`(() => {
      const s = QXGame.getState();
      if (!s.battle || s.battle.ended) { GameEngine.startBattle(s, { mode: 'boss' }); QXGame.render(); }
      const e = s.battle.enemies.find(x=>!x.dead);
      BattleVFX.playEvents([{meta:{kind:'cast',attackerRef:'player',skillName:'五雷轰顶',skillType:'ultimate',phase:'金'}},
        {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:500,phase:'金'}},
        {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:500,phase:'金'}}]);
      return document.documentElement.scrollWidth;
    })()`);
    await sleep(500);
    const mCheck = await cdp.eval(`(() => {
      const de = document.documentElement;
      const out = { scrollW: de.scrollWidth, clientW: de.clientWidth, issues: [] };
      if (out.scrollW > out.clientW + 2) out.issues.push('横向溢出 ' + out.scrollW + '>' + out.clientW);
      ['.phase-domain', '.combo-counter', '.vfx-result-banner'].forEach(sel => {
        const el = document.querySelector(sel); if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.width > de.clientWidth + 6) out.issues.push(sel + ' 宽度超出视口 ' + r.width.toFixed(0));
        if (r.left < -6) out.issues.push(sel + ' 左侧溢出 ' + r.left.toFixed(0));
      });
      return out;
    })()`);
    report.push(['移动端特效不产生横向溢出', mCheck.issues.length === 0, mCheck.issues.join('；')]);

    // 输出
    console.log('\n== 特效视觉几何检查 ==');
    report.forEach(([name, ok, detail]) => {
      if (!ok) failed++;
      console.log('  ' + (ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? '  -> ' + detail : ''));
    });
    console.log(failed === 0 ? '\n特效几何检查全部通过。' : '\n有 ' + failed + ' 项未通过。');
    process.exitCode = failed === 0 ? 0 : 1;
  } catch (e) {
    console.error('ERROR', e.message);
    process.exitCode = 1;
  } finally {
    if (cdp) try { cdp.ws.close(); } catch (e) {}
    spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    setTimeout(() => process.exit(process.exitCode || 0), 200);
  }
})();
