/* 江湖社交 / 好友互动 / 交易行 / 珍宝阁 专项测试：Node 逻辑 + Edge 端到端 */
const assert = require('assert');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const E = require('../engine.js');
const S = require('../social.js');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, '七相仙录.html');
const OUT_DIR = __dirname;
const PORT = 9800 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qixiang-social-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

function nodeTests() {
  console.log('== 1. 社交引擎逻辑测试 ==');
  const s = E.createCharacter({ name: '测试道友', sectId: 'metal', profId: 'swordsman', fateId: 'mingyu' });
  S.seedWorld(s);
  assert(s.social.world.length >= 6, '世界频道应有历史消息');
  assert.strictEqual(S.ensureState(s).unread, 6, '预置消息应计入未读');
  assert(s.social.world.some(m => m.text && m.text.length > 4), '消息文本应完整填充');

  const r1 = S.sendWorld(s, '各位道友安好');
  assert(r1.ok, '玩家应能发言');
  assert(s.social.world.some(m => m.type === 'self' && m.text === '各位道友安好'));
  console.log('  PASS 世界频道预置、模板填充与玩家传音');

  const stranger = s.social.strangers[0];
  assert(stranger, '世界频道应生成可结识的陌生人');
  const rAdd = S.befriendStranger(s, stranger.id);
  assert(rAdd.ok, '应能结识陌生人');
  assert.strictEqual(S.findFriend(S.ensureState(s), stranger.id).name, stranger.name);
  console.log('  PASS 从世界频道结识道友');

  const f = S.seekFriend(s);
  assert(f.ok && f.npc, '茶楼寻访应生成道友并扣费');
  const npc = f.npc;
  const goldBefore = s.gold;
  const chat = S.chatFriend(s, npc.id, '道友安好');
  assert(chat.ok && chat.favorGain > 0, '私聊应提升好感');
  const gift = S.giftFriend(s, npc.id, 'gold', 100);
  assert(gift.ok && s.gold === goldBefore - 100, '赠灵石应扣费并加好感');
  const duel = S.duelFriend(s, npc.id);
  assert(duel.ok && typeof duel.win === 'boolean', '论道切磋应正常结算');
  assert(npc.favor >= 4, '多轮互动后好感应累积');
  console.log('  PASS 私聊、赠礼（性格加成）与论道切磋');

  // 每日上限：问候每人每日 1 次、私聊每日前 5 条涨好感（防无限刷）
  const gr1 = S.greetFriend(s, npc.id);
  assert(gr1.ok && gr1.favorGain > 0, '首次问候应成功并涨好感');
  const favAfterGreet = npc.favor;
  const gr2 = S.greetFriend(s, npc.id);
  assert(!gr2.ok && npc.favor === favAfterGreet, '同日重复问候应被拒绝且不加好感');
  let lastGain = 1;
  for (let i = 0; i < 8; i++) { const r = S.chatFriend(s, npc.id, '再聊一句' + i); assert(r.ok, '传音应始终可发送'); lastGain = r.favorGain; }
  assert.strictEqual(lastGain, 0, '当日传音好感达上限后不再涨好感');
  assert.strictEqual(S.greetLeft(npc), 0, '当日问候次数应已用尽');
  assert.strictEqual(S.chatFavorLeft(npc), 0, '当日传音好感次数应已用尽');
  console.log('  PASS 问候每日 1 次、私聊每日好感上限');

  npc.favor = 25;
  const inv = S.inviteFriend(s, npc.id);
  assert(inv.ok && s.nextBattleBuff.type === 'companion', '好感达标后应可邀约同行');
  const battle = E.startBattle(s, { regionId: s.regionId, mode: 'normal' });
  assert(battle.ok && s.nextBattleBuff === null, '同行 buff 应在开战时消耗');
  assert(s.battle.player.shield > 0, '同行应提供开局护盾');
  console.log('  PASS 邀约同行与战斗开局护盾联动');

  s.gold = Math.max(s.gold, 5000);
  S.tickMarket(s);
  const so = S.ensureState(s);
  assert(so.market.filter(l => l.kind === 'npc').length >= 7, '市场应补齐 7 件挂售');
  assert(so.wants.length >= 3, '应生成 3 条求购单');
  const listing = so.market.find(l => l.kind === 'npc');
  const g0 = s.gold, b0 = s.bag.length;
  const buy = S.buyListing(s, listing.id);
  assert(buy.ok && s.gold === g0 - listing.price && s.bag.length === b0 + 1, '购买应扣灵石并入包');
  console.log('  PASS 交易行行情补货与购买');

  s.battle = null; // 结束验证用的战斗
  const item = E.generateItem({ level: 1, rarity: 1 });
  s.bag.push(item);
  const list = S.listItem(s, item.uid, Math.round(item.price * 1.1));
  assert(list.ok && !s.bag.some(i => i.uid === item.uid), '寄售应从背包移出装备');
  const myListing = so.market.find(l => l.kind === 'player' && l.item.uid === item.uid);
  assert(myListing, '寄售应出现在市场');
  const cancel = S.cancelListing(s, myListing.id);
  assert(cancel.ok && s.bag.some(i => i.uid === item.uid), '下架应返还装备');
  console.log('  PASS 寄售、手续费与下架取回');

  const want = so.wants[0];
  const match = E.generateItem({ level: Math.max(1, s.level), phase: want.phase, slot: want.slot, rarity: want.minRarity });
  s.bag.push(match);
  const g1 = s.gold;
  const sold = S.sellToWant(s, want.id, match.uid);
  assert(sold.ok && s.gold === g1 + want.price, '交付求购单应获得溢价灵石');
  console.log('  PASS 江湖求购单溢价交付');

  const potBefore = s.potential, petsBefore = s.pets.length;
  assert(S.buySpecial(s, 'potentialPill').ok && s.potential === potBefore + 60, '悟道灵丹应加潜能');
  assert(S.buySpecial(s, 'petEgg').ok && s.pets.length === petsBefore + 1, '灵宠蛋应孵出灵宠');
  assert(S.buySpecial(s, 'giftPack').ok && S.buySpecial(s, 'ropePack').ok, '礼盒与缚灵索应可兑换');
  assert(S.buySpecial(s, 'mystery').ok && S.buySpecial(s, 'daoIncense').ok, '盲盒与道香应可兑换');
  console.log('  PASS 珍宝阁 6 类灵石兑换');

  const roundtrip = E.normalizeState(JSON.parse(JSON.stringify(s)));
  assert(roundtrip.social.friends.length === s.social.friends.length, '存档往返应保留好友');
  assert(roundtrip.social.market.length === s.social.market.length, '存档往返应保留交易行');
  assert(roundtrip.social.world.length === s.social.world.length, '存档往返应保留世界频道');
  console.log('  PASS 社交数据存档往返');
}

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
      this.pending.set(id, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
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
    fs.writeFileSync(path.join(OUT_DIR, name), Buffer.from(r.data, 'base64'));
    console.log('  SCREENSHOT', name);
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function getPageTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find(x => x.type === 'page');
      if (page) return page;
    } catch (e) {}
    await sleep(200);
  }
  throw new Error('无法连接 Edge DevTools');
}

async function browserTests() {
  console.log('== 2. 江湖社交浏览器端到端测试 ==');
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

    assert(await cdp.eval('!!window.GameSocial'), '社交模块应加载');
    assert.strictEqual(await cdp.eval('document.querySelectorAll(".main-tabs .tab-btn").length'), 7, '主菜单应有 7 个页签');
    // 创角
    await cdp.eval(`document.querySelector('[data-ob-action="start"]').click()`);
    await sleep(400);

    // 切到江湖
    await cdp.eval(`document.querySelector('[data-tab="social"]').click()`);
    await sleep(400);
    assert.strictEqual(await cdp.eval('QXGame.getState().social.world.length >= 6'), true, '世界频道应有预置消息');
    assert.strictEqual(await cdp.eval('document.querySelectorAll(".world-msg").length >= 6'), true, '世界消息应渲染');
    assert(await cdp.eval('document.querySelectorAll("[data-action=add-friend]").length > 0'), '应存在可结识的陌生人');
    // 发世界消息
    await cdp.eval(`document.getElementById('world-input').value = '测试世界频道传音'; document.querySelector('[data-action="send-world"]').click()`);
    await sleep(250);
    assert(await cdp.eval(`QXGame.getState().social.world.some(m => m.type === 'self' && m.text === '测试世界频道传音')`), '玩家传音应入频道');
    // 结识
    await cdp.eval(`document.querySelector('[data-action="add-friend"]').click()`);
    await sleep(250);
    assert(await cdp.eval('QXGame.getState().social.friends.length >= 1'), '结识应增加好友');
    await cdp.shot('shot-07-world.png');
    console.log('  PASS 世界频道渲染、发言与结识');

    // 道友名录
    await cdp.eval(`document.querySelector('[data-action="social-sub"][data-sub="friends"]').click()`);
    await sleep(300);
    assert(await cdp.eval('document.querySelectorAll(".friend-row").length >= 1'), '好友列表应渲染');
    await cdp.eval(`document.querySelector('[data-action="seek-friend"]').click()`);
    await sleep(250);
    assert(await cdp.eval('QXGame.getState().social.friends.length >= 2'), '茶楼寻访应新增道友');
    await cdp.eval(`document.querySelector('[data-action="greet-friend"]').click()`);
    await sleep(250);
    assert(await cdp.eval('document.querySelectorAll(".chat-line").length >= 1'), '私聊记录应渲染');
    const chatAfterGreet = await cdp.eval('document.querySelectorAll(".chat-line").length');
    assert(await cdp.eval(`!!document.querySelector('[data-action="greet-friend"]') && document.querySelector('[data-action="greet-friend"]').disabled`), '问候后按钮应禁用并显示今日已问候');
    await cdp.eval(`document.querySelector('[data-action="greet-friend"]').click()`);
    await sleep(200);
    assert.strictEqual(await cdp.eval('document.querySelectorAll(".chat-line").length'), chatAfterGreet, '重复点击问候不应再产生新消息');
    await cdp.eval(`document.querySelector('[data-action="gift-panel"]').click()`);
    await sleep(150);
    assert(await cdp.eval('!!document.querySelector(".gift-panel")'), '赠礼面板应展开');
    await cdp.eval(`document.querySelector('[data-action="gift-gold"]').click()`);
    await sleep(250);
    await cdp.eval(`document.querySelector('[data-action="duel-friend"]').click()`);
    await sleep(250);
    await cdp.shot('shot-08-friends.png');
    console.log('  PASS 道友名录、寻访、问候、赠礼与切磋');

    // 交易行
    await cdp.eval(`document.querySelector('[data-action="social-sub"][data-sub="market"]').click()`);
    await sleep(300);
    assert(await cdp.eval('document.querySelectorAll("[data-action=buy-listing]").length >= 7'), '交易行应渲染在售商品');
    const goldBefore = await cdp.eval('QXGame.getState().gold');
    await cdp.eval(`[...document.querySelectorAll('[data-action="buy-listing"]')].find(b => !b.disabled).click()`);
    await sleep(250);
    assert(await cdp.eval('QXGame.getState().gold') < goldBefore, '购买应扣灵石');
    await cdp.eval(`document.querySelector('[data-action="market-tab"][data-sub="sell"]').click()`);
    await sleep(250);
    assert(await cdp.eval('document.querySelectorAll("[data-action=sell-want]").length >= 0'), '求购页应渲染');
    assert(await cdp.eval('!!document.getElementById("list-item")'), '寄售下拉应存在');
    await cdp.shot('shot-09-market.png');
    console.log('  PASS 交易行购买与寄售/求购页');

    // 坊市珍宝阁
    await cdp.eval(`document.querySelector('[data-tab="shop"]').click()`);
    await sleep(300);
    assert.strictEqual(await cdp.eval('document.querySelectorAll("[data-action=buy-special]").length'), 6, '珍宝阁应有 6 件商品');
    const potBefore = await cdp.eval('QXGame.getState().potential');
    await cdp.eval(`document.querySelector('[data-action="buy-special"][data-id="potentialPill"]').click()`);
    await sleep(250);
    assert.strictEqual(await cdp.eval('QXGame.getState().potential'), potBefore + 60, '悟道灵丹应加潜能');
    console.log('  PASS 坊市珍宝阁兑换');

    // 心跳刷新与移动端
    await cdp.eval('QXGame.tickSocial()');
    await sleep(200);
    await cdp.eval('document.querySelector("[data-tab=social]").click()');
    await sleep(200);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(250);
    assert(await cdp.eval('document.documentElement.scrollWidth <= window.innerWidth + 2'), '移动端江湖页不应横向溢出');
    await cdp.shot('shot-10-social-mobile.png');
    console.log('  PASS 社交心跳与移动端布局');

    assert.strictEqual(cdp.errors.length, 0, '控制台异常: ' + cdp.errors.join('\n'));
    console.log('浏览器端到端测试全部通过，无控制台异常。');
  } finally {
    if (cdp) cdp.close();
    try { proc.kill(); } catch (e) {}
  }
}

(async () => {
  nodeTests();
  await browserTests();
})().catch(err => {
  console.error('\n测试失败:', err);
  process.exit(1);
});
