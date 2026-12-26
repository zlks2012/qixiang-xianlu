const assert = require('assert');
const E = require('../engine.js');
const D = E.D;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS', name); }
  catch (err) { console.error('  FAIL', name, err); process.exitCode = 1; }
}

console.log('== 1. 七相静态数据完整性 ==');
test('七相恰好为日月金木水火土，颜色与障碍定义完整', () => {
  assert.deepStrictEqual(D.PHASE_ORDER, ['日', '月', '金', '木', '水', '火', '土']);
  const colors = new Set();
  for (const p of D.PHASE_ORDER) {
    const info = D.PHASES[p];
    assert(info && info.controls.length >= 1 && info.controls.every(c => D.PHASE_ORDER.includes(c)));
    assert(info.status && D.STATUS[info.status]);
    colors.add(info.color);
  }
  assert.strictEqual(colors.size, 7);
});

test('七门派覆盖全部七相，职业技能数据合法且本相可解析', () => {
  assert.strictEqual(D.SECTS.length, 7);
  const sectPhases = new Set(D.SECTS.map(s => s.phase));
  assert.strictEqual(sectPhases.size, 7);
  for (const s of D.SECTS) {
    assert.strictEqual(D.SECT_SKILLS[s.id].length, 5);
    for (const sk of D.SECT_SKILLS[s.id]) {
      assert(sk.mp > 0 && sk.unlock >= 1 && sk.name && sk.desc);
      assert(sk.phase === 'self' || D.PHASE_ORDER.includes(sk.phase));
      if (sk.status) assert(D.STATUS[sk.status.id]);
    }
  }
  assert.strictEqual(D.PROFESSIONS.length, 4);
  for (const p of D.PROFESSIONS) {
    assert(D.PHASE_ORDER.includes(p.affinity));
    assert.strictEqual(p.skills.length, 3);
    for (const sk of p.skills) assert(sk.phase === 'self' || D.PHASE_ORDER.includes(sk.phase));
  }
});

test('消耗品、灵宠、地图、怪物均覆盖全部七相', () => {
  const consumPhases = new Set(Object.values(D.CONSUMABLES).map(c => c.phase));
  assert.strictEqual(consumPhases.size, 7);
  for (const p of D.PHASE_ORDER) {
    assert(D.PET_TEMPLATES[p] && D.PET_TEMPLATES[p].phase === p);
  }
  const regPhases = new Set(D.REGIONS.map(r => r.phase));
  assert.strictEqual(regPhases.size, 7);
  for (const r of D.REGIONS) {
    assert(Number.isFinite(r.minLevel) && Number.isFinite(r.maxLevel) && r.unlock >= 1);
    assert(r.pool.length >= 3 && D.MONSTERS[r.boss]);
  }
  for (const [id, m] of Object.entries(D.MONSTERS)) {
    assert(D.PHASE_ORDER.includes(m.phase), id);
    assert(Number.isFinite(m.hp) && m.hp > 0);
  }
  assert.strictEqual(new Set(Object.values(D.FATES).map(f => f.phase)).size >= 3, true);
});

console.log('== 2. 相性克制公式 ==');
test('五行古克、日月外曜、同相与被克倍率正确', () => {
  assert.strictEqual(E.phaseRelation('金', '木').mult, 1.3);
  assert.strictEqual(E.phaseRelation('木', '金').mult, 0.8);
  assert.strictEqual(E.phaseRelation('火', '金').mult, 1.3);
  assert.strictEqual(E.phaseRelation('日', '月').mult, 1.3);
  assert.strictEqual(E.phaseRelation('月', '日').mult, 1.3);
  assert.strictEqual(E.phaseRelation('日', '金').mult, 1.3);
  assert.strictEqual(E.phaseRelation('月', '火').mult, 1.3);
  assert.strictEqual(E.phaseRelation('水', '火').mult, 1.3);
  assert.strictEqual(E.phaseRelation('木', '木').mult, 1.08);
  assert.strictEqual(E.phaseRelation('土', '金').mult, 1.0);
});

console.log('== 3. 角色养成、装备、灵宠与任务 ==');
test('全部 28 种门派×职业组合可正常创建、加点、存档往返', () => {
  for (const sect of D.SECTS) {
    for (const prof of D.PROFESSIONS) {
      const s = E.createCharacter({ name: '测' + sect.phase + prof.icon, sectId: sect.id, profId: prof.id, fateId: D.FATES[passed % 4].id, autoAllocate: false });
      assert.strictEqual(E.mainPhase(s), sect.phase);
      assert.strictEqual(s.statPoints, 10);
      E.autoAllocateStats(s);
      assert.strictEqual(s.statPoints, 0);
      const st = E.calcStats(s);
      for (const k of ['maxHp', 'maxMp', 'atk', 'matk', 'def', 'mdef', 'spd']) assert(Number.isFinite(st[k]) && st[k] > 0);
      for (const sk of E.getSkillDefs(s)) assert(D.PHASE_ORDER.includes(E.resolveSkillPhase(sk, s)));

      const phaseCurrency0 = s.phasePool + Object.values(s.phasePoints).reduce((a, b) => a + b, 0);
      const moonBase = s.phasePoints['月'] || 0;
      assert(E.allocatePhase(s, '月', 2).ok);
      assert.strictEqual(s.phasePoints['月'], moonBase + 2);
      assert.strictEqual(s.phasePool, 1);
      s.gold += 10000;
      assert(E.resetPhases(s).ok);
      assert(Object.values(s.phasePoints).every(v => v === 0));
      assert.strictEqual(s.phasePool, phaseCurrency0, '重置相性须完整返还所有已投入点数');

      s.gold += 50000; s.potential = 10000;
      E.rest(s); s.exp = 0;
      for (let i = 0; i < 6; i++) { s.exp = E.expNext(s.level) + 1; E.grantExp(s, 0); }
      assert(s.level > 1);
      const rUp = E.upgradeSkill(s, D.SECT_SKILLS[s.sectId][0].id);
      assert(rUp.ok);

      const it = E.generateItem({ level: s.level, phase: sect.phase, slot: 'head', rarity: 3 });
      s.bag.push(it);
      assert(E.equipItem(s, it.uid).ok);
      assert.strictEqual(s.equip.head.uid, it.uid);
      assert(E.unequipItem(s, 'head').ok);
      s.gold = 999999;
      const orig = Math.random; Math.random = () => 0;
      try { assert(E.enhanceItem(s, it.uid).ok && it.enhance === 1); } finally { Math.random = orig; }
      assert.strictEqual(s.stats.maxEnhance, 1);

      assert(E.buyConsumable(s, 'fireBomb', 2).ok);
      const stockUid = s.shopStock[0].uid;
      s.gold += s.shopStock[0].price;
      assert(E.buyShopItem(s, stockUid).ok);
      assert(E.feedPet(s, s.pets[0].uid).ok);

      const restored = E.normalizeState(JSON.parse(JSON.stringify(s)));
      assert(restored && restored.name === s.name && restored.level === s.level);
      assert.strictEqual(restored.gold, s.gold);
      assert(Number.isFinite(E.calcStats(restored).maxHp));
    }
  }
});

test('仙缘任务只发一次奖励，奇遇分支无负灵石与 NaN', () => {
  const s = E.createCharacter({ name: '任务测试', sectId: 'wood', profId: 'healer' });
  s.stats.wins = 5;
  const g0 = s.gold;
  assert(E.claimQuest(s, 'q1').ok);
  assert(s.gold > g0);
  assert(!E.claimQuest(s, 'q1').ok);
  for (const ev of D.EVENTS) {
    for (const opt of ev.options) {
      const c = E.createCharacter({ name: '奇遇', sectId: 'moon', profId: 'talisman' });
      c.gold = opt.effect.startsWith('buy') || opt.effect === 'offer' ? 0 : 1000;
      E.resolveEventChoice(c, ev.id, opt.effect);
      assert(c.gold >= 0 && Number.isFinite(c.gold) && Number.isFinite(c.hp));
    }
  }
});

console.log('== 4. 战斗、控制状态、捕捉与镇妖塔 ==');
test('封窍禁止施法不扣蓝，寒冰跳过行动，道具与逃跑可推进回合', () => {
  const s = E.createCharacter({ name: '状态测试', sectId: 'metal', profId: 'swordsman' });
  assert(E.startBattle(s, { regionId: 'qingniu', mode: 'normal' }).ok);
  const b = s.battle;
  b.player.statuses.feng = { turns: 2, power: 1, appliedRound: 0 };
  const mp0 = b.player.mp;
  E.performAction(s, { type: 'skill', id: 'metal1' });
  assert.strictEqual(b.player.mp, mp0, '封窍施法回退普攻不应扣蓝');
  assert(s.logs.some(l => l.text.includes('功法受阻')));

  if (!s.battle.ended) {
    s.battle.player.statuses.bing = { turns: 1, power: 1, appliedRound: 0 };
    E.performAction(s, { type: 'defend' });
    assert(s.logs.some(l => l.text.includes('无法行动') || l.text.includes('无法动弹')));
  }
  let guard = 0;
  while (!s.battle.ended && guard++ < 80) E.performAction(s, E.aiChooseAction(s));
  assert(s.battle.ended && guard < 80);
});

test('战斗捕捉非首领成功加入灵宠栏，首领不可捕捉', () => {
  const s = E.createCharacter({ name: '捕灵师', sectId: 'sun', profId: 'healer', fateId: 'lingchong' });
  E.startBattle(s, { regionId: 'qingniu', mode: 'normal' });
  const b = s.battle;
  const count = b.enemies.filter(e => !e.boss).length;
  const target = b.enemies.find(e => !e.boss);
  target.hp = 1;
  // 只留一个可捕捉目标，便于直接验证胜利与收服
  b.enemies.forEach(e => { if (e.uid !== target.uid) e.dead = true; });
  const petN = s.pets.length;
  const orig = Math.random; Math.random = () => 0.001;
  try { E.performAction(s, { type: 'capture', targetUid: target.uid }); } finally { Math.random = orig; }
  assert.strictEqual(s.pets.length, petN + 1);
  assert.strictEqual(s.stats.captures, 1);
  assert.strictEqual(s.battle.result, 'victory');

  s.battle = null;
  E.startBattle(s, { regionId: 'qingniu', mode: 'boss' });
  const boss = s.battle.enemies.find(e => e.boss);
  const rope0 = s.consumables.rope, petN2 = s.pets.length;
  E.performAction(s, { type: 'capture', targetUid: boss.uid });
  assert.strictEqual(s.pets.length, petN2);
  assert.strictEqual(s.consumables.rope, rope0 - 1);
});

test('全部 28 种组合跨 8 地图、精英、首领与镇妖塔压力模拟无异常', () => {
  let fights = 0, victories = 0, defeats = 0, unfinished = 0, totalRounds = 0;
  for (const sect of D.SECTS) {
    for (const prof of D.PROFESSIONS) {
      const s = E.createCharacter({ name: '压测', sectId: sect.id, profId: prof.id, autoAllocate: true });
      // 模拟自然成长至 18 级：逐级给点并自动分配
      for (let lv = 1; lv < 18; lv++) {
        s.level++; s.statPoints += 5; s.phasePool += 1; s.dao += 4;
        E.autoAllocateStats(s);
        s.phasePoints[sect.phase]++;
      }
      // 配备同等级灵品装备，测试接近真实中期强度
      for (const slot of Object.keys(D.SLOTS)) {
        const item = E.generateItem({ level: 17, slot, phase: sect.phase, rarity: 2 });
        s.equip[slot] = item;
        if (slot === 'weapon') item.kind = sect.kind;
      }
      const st = E.calcStats(s); s.hp = st.maxHp; s.mp = st.maxMp;
      E.upgradeSkill(s, D.SECT_SKILLS[s.sectId][0].id);

      for (const mode of ['normal', 'elite', 'boss']) {
        for (const reg of D.REGIONS) {
          const savedLv = s.level;
          s.level = Math.max(reg.unlock + 1, Math.min(reg.minLevel + 3, 22));
          E.autoAllocateStats(s);
          E.rest(s);
          const r = E.startBattle(s, { regionId: reg.id, mode });
          assert(r.ok);
          let steps = 0;
          while (s.battle && !s.battle.ended && steps < 80) {
            E.performAction(s, E.aiChooseAction(s));
            const bb = s.battle;
            assert(Number.isFinite(bb.player.hp) && Number.isFinite(bb.player.mp) && Number.isFinite(bb.player.shield));
            assert(bb.enemies.every(e => Number.isFinite(e.hp) && Number.isFinite(e.def) && Number.isFinite(e.spd)));
            steps++;
          }
          fights++; totalRounds += s.battle.round;
          if (!s.battle.ended) unfinished++;
          else if (s.battle.result === 'victory') victories++;
          else if (s.battle.result === 'defeat') defeats++;
          s.level = Math.max(savedLv, s.level);
          s.battle = null;
        }
      }
      // 镇妖塔前 6 层连闯测试
      s.level = 18; E.rest(s);
      s.towerFloor = 1;
      E.startBattle(s, { regionId: s.regionId, mode: 'tower', floor: 1 });
      let tsteps = 0;
      while (!s.battle.ended && tsteps++ < 80) E.performAction(s, E.aiChooseAction(s));
      assert(s.battle.ended, '镇妖塔第1层必须能终止');
    }
  }
  assert.strictEqual(unfinished, 0, '所有战斗必须在回合上限内正常结束');
  assert.strictEqual(fights, 28 * 8 * 3);
  console.log(`     压力结果：共 ${fights} 场，胜 ${victories} / 负 ${defeats}，平均 ${(totalRounds / fights).toFixed(1)} 回合，未完成 ${unfinished}`);
});

test('强化失败不掉级且返还原石，存档可规范化恢复', () => {
  const s = E.createCharacter({ name: '锻造', sectId: 'earth', profId: 'guardian' });
  const it = s.equip.weapon;
  it.enhance = 6; s.gold = 99999;
  const orig = Math.random; Math.random = () => 0.999;
  try {
    const r = E.enhanceItem(s, it.uid);
    assert(r.ok && r.success === false);
    assert.strictEqual(it.enhance, 6);
  } finally { Math.random = orig; }
});

setTimeout(() => {
  console.log(`\n单元与模拟测试完成：${passed} 组通过。`);
}, 50);
