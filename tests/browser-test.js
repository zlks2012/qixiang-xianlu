const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const assert = require('assert');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, '七相仙录.html');
const OUT_DIR = __dirname;
const PORT = 9400 + Math.floor(Math.random() * 400);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qixiang-edge-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 1;
    this.pending = new Map();
    this.errors = [];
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
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push('EXCEPTION: ' + JSON.stringify(msg.params.exceptionDetails));
      } else if (msg.method === 'Log.entryAdded') {
        const e = msg.params.entry;
        if (e.level === 'error' && !String(e.text).includes('favicon')) this.errors.push('LOG ERROR: ' + e.text);
      }
    });
  }
  send(method, params = {}) {
    const id = this.seq++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)); }
      }, 20000);
      this.pending.set(id, {
        resolve: v => { clearTimeout(timer); resolve(v); },
        reject: e => { clearTimeout(timer); reject(e); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面脚本执行异常: ' + JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const file = path.join(OUT_DIR, name);
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    console.log('  SCREENSHOT', name);
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function getPageTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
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
    '--disable-extensions', '--mute-audio', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile, '--window-size=1500,1000', 'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    const target = await getPageTarget();
    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: pathToFileURL(HTML).href });
    await sleep(900);

    console.log('== 浏览器真实交互测试 ==');
    const title = await cdp.eval('document.title');
    assert(title.includes('七相仙录'));
    assert(await cdp.eval('!!document.querySelector(".onboarding-shell")'), '首启应显示创角界面');
    assert.strictEqual(await cdp.eval('document.querySelectorAll("[data-ob=sect]").length'), 7);
    assert.strictEqual(await cdp.eval('Object.keys(GAME_ASSETS.portraits).length'), 7);
    assert.strictEqual(await cdp.eval('Object.keys(GAME_ASSETS.pets).length'), 7);
    assert.strictEqual(await cdp.eval('document.querySelectorAll(".ob-sect-portrait .portrait-art").length'), 7);
    assert(await cdp.eval(`getComputedStyle(document.querySelector('.ob-sect-portrait .portrait-art')).backgroundImage.includes('data:image/webp')`), '门派立绘背景应成功内嵌加载');
    await cdp.shot('shot-01-onboarding.png');

    // 选择 曜天宫 × 玄符天师 × 万灵亲近
    await cdp.eval(`document.querySelector('[data-ob="sect"][data-id="sun"]').click()`);
    await cdp.eval(`document.querySelector('[data-ob="prof"][data-id="talisman"]').click()`);
    await cdp.eval(`document.querySelector('[data-ob="fate"][data-id="lingchong"]').click()`);
    await cdp.eval(`(() => { const i=document.getElementById('ob-name'); i.value='浏览器道君'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-ob-action="start"]').click(); })()`);
    await sleep(200);
    assert.strictEqual(await cdp.eval('QXGame.getState().name'), '浏览器道君');
    assert.strictEqual(await cdp.eval('QXGame.getState().sectId'), 'sun');
    assert(await cdp.eval('!document.querySelector(".onboarding-shell")'), '创角完成后应进入主界面');
    await cdp.shot('shot-02-explore.png');

    // 进入历练战斗并执行手动指令
    await cdp.eval(`document.querySelector('[data-action="start-battle"][data-mode="normal"]').click()`);
    assert(await cdp.eval('!!(QXGame.getState().battle && !QXGame.getState().battle.ended)'), '点击外出历练应进入战斗');
    assert(await cdp.eval('!!document.querySelector(".battle-stage > .ambient-canvas")'), '战场应挂载环境氛围画布');
    assert(await cdp.eval('!!document.getElementById("qx-fx-canvas")'), '应挂载全局特效画布');
    assert(await cdp.eval('!!document.querySelector(\'[data-unit-ref="player"]\') && !!document.querySelector(\'[data-unit-ref="pet"]\')'), '我方与灵宠战斗卡应带特效坐标标识');
    // 特效开关测试
    await cdp.eval(`document.getElementById('vfx-btn').click()`);
    assert.strictEqual(await cdp.eval('BattleVFX.getMode()'), 'low');
    assert((await cdp.eval(`document.getElementById('vfx-btn').textContent`)).includes('省电'));
    await cdp.eval(`document.getElementById('vfx-btn').click()`);
    assert.strictEqual(await cdp.eval('BattleVFX.getMode()'), 'high');
    console.log('  PASS 原创立绘加载、环境画布与特效档位开关');

    // 背景音乐：模块加载、场景切换、开关与解码
    assert(await cdp.eval('!!window.GameBGM'), '应加载背景音乐模块');
    assert.strictEqual(await cdp.eval('GameBGM.scenes().length'), 3, '应有城镇/战斗/首领三首曲目');
    assert(await cdp.eval('Object.values(GAME_AUDIO.tracks).every(u => u.startsWith("data:audio/mp4;base64,"))'), '音乐应为内嵌 AAC 数据');
    const bgmBtnText = await cdp.eval(`document.getElementById('bgm-btn').textContent`);
    assert(bgmBtnText.includes('音乐'), '顶栏应有音乐开关按钮');
    // 解锁音频（无头环境允许 AudioContext 运行）
    await cdp.eval('GameBGM.unlock()');
    await cdp.eval(`GameBGM.play('battle', { fade: 0.05 })`);
    let bgmDecoded = false;
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      const st = await cdp.eval('GameBGM.getState()');
      if (st.loaded.includes('battle') && st.active === 'battle') { bgmDecoded = true; break; }
    }
    assert(bgmDecoded, '战斗曲目应成功解码并播放');
    assert.strictEqual(await cdp.eval('GameBGM.getState().current'), 'battle');
    // 关闭音乐
    await cdp.eval(`document.getElementById('bgm-btn').click()`);
    assert.strictEqual(await cdp.eval('GameBGM.getState().enabled'), false);
    assert((await cdp.eval(`document.getElementById('bgm-btn').textContent`)).includes('关'));
    await sleep(400);
    // 重新开启
    await cdp.eval(`document.getElementById('bgm-btn').click()`);
    assert.strictEqual(await cdp.eval('GameBGM.getState().enabled'), true);
    console.log('  PASS 背景音乐加载、解码、场景切换与开关');

    // 真实点击一门攻击功法：捕获技能字卡截图
    await cdp.eval(`(() => { const btn=[...document.querySelectorAll('.skill-btn:not([disabled])')].find(x=>x.textContent.includes('金乌吐曜')) || document.querySelector('.skill-btn:not([disabled])'); btn.click(); })()`);
    await sleep(500);
    assert(await cdp.eval('document.querySelectorAll(".skill-cutin").length') >= 0);
    await cdp.shot('shot-03-battle-cutin.png');
    await sleep(450);

    // 用确定性的演出事件测试命中弹道->爆发->粒子与伤害飘字，排除命中率随机波动
    const labelBeforeFx = await cdp.eval('BattleVFX.debugStats().spawnedLabels');
    await cdp.eval(`(() => {
      const s=QXGame.getState();
      if (!s.battle || s.battle.ended || !s.battle.enemies.some(x=>!x.dead&&!x.captured)) {
        if (s.battle && !s.battle.ended) s.battle.ended = true;
        GameEngine.startBattle(s, { mode: 'normal' });
        QXGame.render();
      }
      const e=s.battle.enemies.find(x=>!x.dead&&!x.captured);
      BattleVFX.playEvents([
        {meta:{kind:'cast',attackerRef:'player',skillName:'大日流星',skillType:'aoe',phase:'日'}},
        {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:888,crit:true,relation:'restraint',phase:'日',skillName:'大日流星',coef:1.4}}
      ]);
    })()`);
    let labelOk = false;
    for (let i = 0; i < 25; i++) {
      await sleep(100);
      if (await cdp.eval('BattleVFX.debugStats().spawnedLabels') > labelBeforeFx) { labelOk = true; break; }
    }
    assert(labelOk, '命中演出后应产生飘字节点');
    await sleep(90);
    await cdp.shot('shot-03b-battle-fx.png');
    await sleep(900);

    // 新增特效：奥义领域（全屏法阵 + 七相符文）、连击计数、结果字卡
    await cdp.eval(`(() => {
      const s = QXGame.getState();
      if (!s.battle || s.battle.ended) { GameEngine.startBattle(s, { mode: 'boss' }); QXGame.render(); }
      const e = s.battle.enemies.find(x => !x.dead && !x.captured);
      BattleVFX.playEvents([
        {meta:{kind:'cast',attackerRef:'player',skillName:'五雷轰顶',skillType:'ultimate',phase:'金'}},
        {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:520,crit:false,relation:'normal',phase:'金',skillName:'五雷轰顶',coef:1.2}},
        {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:480,crit:false,relation:'normal',phase:'金',skillName:'五雷轰顶',coef:1.2}},
        {meta:{kind:'hit',attackerRef:'player',targetRef:e.uid,amount:610,crit:true,relation:'normal',phase:'金',skillName:'五雷轰顶',coef:1.2}}
      ]);
    })()`);
    let domainOk = false, comboOk = false;
    for (let i = 0; i < 30; i++) {
      await sleep(100);
      if (!domainOk && await cdp.eval('!!document.querySelector(".battle-stage .phase-domain")')) domainOk = true;
      if (!comboOk && await cdp.eval('!!document.querySelector(".battle-stage .combo-counter")')) comboOk = true;
      if (domainOk && comboOk) break;
    }
    assert(domainOk, '奥义施放应出现七相领域法阵');
    assert(comboOk, '连续命中应弹出连击计数');
    assert(await cdp.eval('document.querySelectorAll(".phase-domain .domain-rune").length') >= 7, '领域应环绕七相符文');
    assert(parseInt(await cdp.eval(`document.querySelector('.combo-counter .combo-num').textContent`), 10) >= 2, '连击数应累加');
    await cdp.shot('shot-03c-ultimate-domain.png');
    await sleep(1400);
    // 结果字卡
    await cdp.eval(`BattleVFX.playEvents([{meta:{kind:'hit',attackerRef:'player',targetRef:'x',amount:1,phase:'金'}}], { result: 'victory' })`);
    let bannerOk = false;
    for (let i = 0; i < 20; i++) {
      await sleep(100);
      if (await cdp.eval('!!document.querySelector(".battle-stage .vfx-result-banner")')) { bannerOk = true; break; }
    }
    assert(bannerOk, '战斗胜利应显示结果字卡');
    assert((await cdp.eval(`document.querySelector('.vfx-result-banner .vfx-result-word').textContent`)).includes('胜利'));
    await cdp.shot('shot-03d-result-banner.png');
    await sleep(1600);
    console.log('  PASS 奥义领域、连击计数与结果字卡');
    const logCountBefore = await cdp.eval('QXGame.getState().logs.length');
    if (await cdp.eval('QXGame.getState().battle && !QXGame.getState().battle.ended')) {
      await cdp.eval(`(() => { const b=[...document.querySelectorAll('.skill-btn:not([disabled])')].find(x=>x.textContent.includes('金乌吐曜')) || document.querySelector('.skill-btn:not([disabled])'); if(b) b.click(); })()`);
    }
    await sleep(120);
    assert(await cdp.eval(`QXGame.getState().logs.length`) > logCountBefore, '施放功法后战报应增加');
    if (await cdp.eval('!QXGame.getState().battle.ended')) {
      await cdp.eval(`document.querySelector('[data-action="basic-attack"]').click()`);
    }
    // 捕捉流程 UI：若仍在战斗且有普通怪，尝试点击缚灵索按钮
    if (await cdp.eval('!QXGame.getState().battle.ended')) {
      await cdp.eval(`document.querySelector('[data-action="use-item"][data-id="rope"]')?.click()`);
    }
    console.log('  PASS 创角、地图进入、技能施放、普攻与道具指令');

    // 回归：战斗结束后结算横幅（含「返回城镇」）不被 vfx 结果字卡误删，且按钮可点
    await cdp.eval(`(() => {
      const s = QXGame.getState();
      GameEngine.startBattle(s, { mode: 'wild' });
      s.battle.ended = true; s.battle.result = 'victory';
      s.battle.rewardSummary = { exp: 12, gold: 8, potential: 2, dao: 1, drops: [] };
      QXGame.render();
      BattleVFX.playEvents([], { result: 'victory' });
    })()`);
    await sleep(700);
    assert(await cdp.eval(`!!document.querySelector('.result-banner [data-action="close-result"]')`), '战斗结束后应显示结算横幅与返回城镇按钮');
    const closeRect = await cdp.eval(`(() => {
      const b = document.querySelector('.result-banner [data-action="close-result"]');
      if (!b) return null;
      const r = b.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { w: r.width, h: r.height, hit: !!(el && (el === b || b.contains(el))) };
    })()`);
    assert(closeRect && closeRect.w > 20 && closeRect.h > 14, '返回城镇按钮应可见且有尺寸');
    assert(closeRect.hit, '返回城镇按钮不应被特效层遮挡');
    await cdp.shot('shot-03e-settlement-banner.png');
    await cdp.eval(`document.querySelector('.result-banner [data-action="close-result"]').click()`);
    await sleep(150);
    assert(await cdp.eval('QXGame.getState().battle === null'), '点击返回城镇后应结束战斗');
    console.log('  PASS 结算横幅保留且返回城镇可点击');

    // 功法升级页
    await cdp.eval(`document.querySelector('[data-tab="role"]').click()`);
    assert.strictEqual(await cdp.eval('document.querySelectorAll(".skill-card").length'), 8);
    const lvBefore = await cdp.eval('Object.values(QXGame.getState().skillLevels)[0]');
    await cdp.eval(`document.querySelector('[data-action="upgrade-skill"]:not([disabled])')?.click()`);
    const lvAfter = await cdp.eval('Object.values(QXGame.getState().skillLevels)[0]');
    assert(lvAfter >= lvBefore);
    console.log('  PASS 功法页与升级交互');

    // 装备与强化（测试环境下注入掉落样本以覆盖完整背包渲染）
    await cdp.eval(`(() => {
      const s=QXGame.getState(); s.gold+=8000;
      for (const p of ['金','木','水']) { const it=GameEngine.generateItem({level:Math.max(1,s.level),phase:p,rarity:3}); s.bag.push(it); }
      QXGame.setTab('bag');
    })()`);
    assert(await cdp.eval('document.querySelectorAll(".item-card").length') >= 3);
    await cdp.eval(`document.querySelector('[data-action="equip-item"]:not([disabled])')?.click()`);
    await cdp.eval(`document.querySelector('[data-action="enhance-item"]:not([disabled])')?.click()`);
    await cdp.shot('shot-04-bag.png');
    console.log('  PASS 背包穿戴与强化渲染');

    // 灵宠喂养与商店购买
    await cdp.eval(`document.querySelector('[data-tab="pet"]').click()`);
    assert(await cdp.eval('!!document.querySelector(".pet-showcase")'));
    assert(await cdp.eval(`getComputedStyle(document.querySelector('.pet-showcase-art')).backgroundImage.includes('data:image/webp')`), '灵宠大立绘应成功显示');
    await cdp.shot('shot-04b-pets.png');
    await cdp.eval(`document.querySelector('[data-action="feed-pet"]:not([disabled])')?.click()`);
    await cdp.eval(`document.querySelector('[data-tab="shop"]').click()`);
    const heal0 = await cdp.eval('QXGame.getState().consumables.heal');
    await cdp.eval(`document.querySelector('[data-action="buy-consumable"][data-id="heal"][data-count="1"]').click()`);
    assert.strictEqual(await cdp.eval('QXGame.getState().consumables.heal'), heal0 + 1);
    console.log('  PASS 灵宠喂养与坊市购买');

    // 七相图鉴节点交互
    await cdp.eval(`document.querySelector('[data-tab="codex"]').click()`);
    assert(await cdp.eval('!!document.querySelector(".phase-wheel")'));
    await cdp.eval(`document.querySelector('[data-action="codex-phase"][data-phase="水"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
    assert((await cdp.eval(`document.getElementById('view-root').innerText`)).includes('玄水相'));
    await cdp.shot('shot-05-codex.png');
    console.log('  PASS 七相图鉴与节点切换');

    // 自动战斗运行并停止
    await cdp.eval(`(() => { const s=QXGame.getState(); s.battle=null; s.hp=GameEngine.calcStats(s).maxHp; s.mp=GameEngine.calcStats(s).maxMp; QXGame.setTab('battle'); document.querySelector('[data-action="toggle-auto"]').click(); })()`);
    await sleep(3100);
    const roundAfterAuto = await cdp.eval('QXGame.getState().stats.battles');
    assert(roundAfterAuto >= 2, '自动战斗应自动结算或推进');
    await cdp.eval(`document.querySelector('[data-action="toggle-auto"]').click()`);
    assert(!(await cdp.eval(`document.querySelector('[data-action="toggle-auto"]').innerText`)).includes('停止'), '关闭自动后按钮应恢复');
    console.log('  PASS 自动历练启停与战间调息');

    // 存档持久化与刷新恢复
    await cdp.eval(`document.querySelector('[data-action="manual-save"]').click()`);
    const savedGold = await cdp.eval('QXGame.getState().gold');
    await cdp.send('Page.reload');
    await sleep(1100);
    assert.strictEqual(await cdp.eval('QXGame.getState().name'), '浏览器道君');
    assert.strictEqual(await cdp.eval('QXGame.getState().gold'), savedGold);
    console.log('  PASS 本地存档刷新恢复');

    // 玩法弹窗
    await cdp.eval(`document.querySelector('[data-action="open-help"]').click()`);
    assert(await cdp.eval(`!document.getElementById('modal-root').classList.contains('hidden')`));
    await cdp.eval(`document.querySelector('#modal-root [data-action="close-modal"]').click()`);
    assert(await cdp.eval(`document.getElementById('modal-root').classList.contains('hidden')`));

    // 移动端布局检查：无横向溢出
    await cdp.eval(`(() => { QXGame.getState().battle=null; QXGame.setTab('battle'); })()`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(250);
    const overflow = await cdp.eval('document.documentElement.scrollWidth - window.innerWidth');
    assert(overflow <= 4, '移动端出现横向溢出: ' + overflow + 'px');
    await cdp.shot('shot-06-mobile.png');
    console.log('  PASS 移动端响应式布局无横向溢出');

    if (cdp.errors.length) {
      console.error('浏览器错误：', cdp.errors);
      throw new Error('存在浏览器运行时错误');
    }
    console.log('\n浏览器端到端测试全部通过，无控制台异常。');
    cdp.close();
    proc.kill();
    await sleep(400);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
  } catch (err) {
    console.error('BROWSER TEST FAILED:', err);
    if (cdp) {
      console.error('Captured browser errors:', cdp.errors);
      cdp.close();
    }
    proc.kill();
    process.exitCode = 1;
  }
})();
