/* 《七相仙录》规则引擎：纯数据、可存档、可在浏览器与 Node 中运行 */
(function (root) {
  'use strict';

  var D = root.GAME_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);
  var PHASES = D.PHASE_ORDER;
  var STATUS_PHASE = { feng: '金', du: '木', bing: '水', sleep: '火', hun: '土', mang: '日', shi: '月', burn: '火', weaken: '金' };
  var uidCounter = 1;

  function uid(prefix) {
    uidCounter += 1;
    return (prefix || 'id') + '_' + Date.now().toString(36).slice(-5) + '_' + uidCounter.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function randInt(min, max) { return Math.floor(rand(min, max + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function validPhase(p) { return PHASES.indexOf(p) !== -1; }
  function mainPhase(state) { return D.SECTS.filter(function (s) { return s.id === state.sectId; })[0].phase; }
  function getSect(state) { return D.SECTS.filter(function (s) { return s.id === state.sectId; })[0]; }
  function getProf(state) { return D.PROFESSIONS.filter(function (p) { return p.id === state.profId; })[0]; }
  function getRegion(id) { return D.REGIONS.filter(function (r) { return r.id === id; })[0] || D.REGIONS[0]; }
  function expNext(level) { return Math.round(85 * Math.pow(level, 1.32)); }
  function petExpNext(level) { return Math.round(50 * Math.pow(level, 1.26)); }

  function emptyPhaseMap(value) {
    var out = {};
    PHASES.forEach(function (p) { out[p] = value || 0; });
    return out;
  }

  function phaseRelation(attPhase, defPhase) {
    if (!validPhase(attPhase) || !validPhase(defPhase)) return { type: 'normal', mult: 1, label: '无涉' };
    if (D.PHASES[attPhase].controls.indexOf(defPhase) !== -1) {
      return { type: 'restraint', mult: 1.30, label: '克制' };
    }
    if (D.PHASES[defPhase].controls.indexOf(attPhase) !== -1) {
      return { type: 'weak', mult: 0.80, label: '被克' };
    }
    if (attPhase === defPhase) {
      return { type: 'same', mult: 1.08, label: '同相' };
    }
    return { type: 'normal', mult: 1, label: '平和' };
  }

  function weightedRarity(weights) {
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var r = Math.random() * total;
    for (var i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function weaponKindForPhase(phase) {
    return (phase === '金' || phase === '土') ? 'phy' : 'mag';
  }

  function generateItem(opts) {
    opts = opts || {};
    var phase = validPhase(opts.phase) ? opts.phase : pick(PHASES);
    var slotKeys = Object.keys(D.SLOTS);
    var slot = D.SLOTS[opts.slot] ? opts.slot : pick(slotKeys);
    var rarity = typeof opts.rarity === 'number' ? clamp(opts.rarity, 0, 4) : weightedRarity([55, 30, 12, 2.8, 0.2]);
    var level = Math.max(1, Math.round(opts.level || 1));
    var rInfo = D.RARITIES[rarity];
    var mult = rInfo.mult * (1 + (level - 1) * 0.15);
    var stats = {};
    var kind = weaponKindForPhase(phase);

    if (slot === 'weapon') {
      var baseA = 15 * mult;
      if (phase === '金' || phase === '土') { stats.atk = Math.round(baseA * 1.22); stats.matk = Math.round(baseA * 0.68); }
      else { stats.matk = Math.round(baseA * 1.2); stats.atk = Math.round(baseA * 0.68); }
      stats.spd = Math.round(2 * mult);
    } else if (slot === 'head') {
      stats.def = Math.round(6 * mult); stats.mdef = Math.round(9 * mult);
      stats.hp = Math.round(38 * mult); stats.mp = Math.round(18 * mult);
    } else if (slot === 'robe') {
      stats.hp = Math.round(72 * mult); stats.def = Math.round(11 * mult); stats.mdef = Math.round(8 * mult);
    } else if (slot === 'pendant') {
      if (phase === '金' || phase === '土') stats.atk = Math.round(10 * mult);
      else stats.matk = Math.round(11 * mult);
      stats.mp = Math.round(28 * mult); stats.crit = +(1.5 + rarity * 0.6).toFixed(1);
    } else {
      stats.spd = Math.round(6 * mult); stats.dodge = +(1.5 + level * 0.03 + rarity * 0.4).toFixed(1);
      stats.hp = Math.round(22 * mult); stats.def = Math.round(4 * mult);
    }

    var names = D.ITEM_NAMES[phase][slot];
    var name = opts.name || pick(names);
    var affixPool = [
      { type: 'phaseDmg', phase: phase, value: +(0.05 + rarity * 0.018).toFixed(3), label: phase + '相伤害 +' + Math.round((0.05 + rarity * 0.018) * 100) + '%' },
      { type: 'statusHit', phase: phase, value: +(0.04 + rarity * 0.015).toFixed(3), label: phase + '相障碍成算 +' + Math.round((0.04 + rarity * 0.015) * 100) + '%' },
      { type: 'phaseResist', phase: pick(PHASES), value: 0.07 + rarity * 0.02, label: '' },
      { type: 'crit', value: +(2 + rarity * 1.3).toFixed(1), label: '' },
      { type: 'hpPct', value: +(0.035 + rarity * 0.012).toFixed(3), label: '' },
      { type: 'allPhaseDmg', value: +(0.025 + rarity * 0.01).toFixed(3), label: '' }
    ];
    affixPool[2].label = affixPool[2].phase + '相抗性 +' + Math.round(affixPool[2].value * 100) + '%';
    affixPool[3].label = '暴击率 +' + affixPool[3].value + '%';
    affixPool[4].label = '气血上限 +' + Math.round(affixPool[4].value * 100) + '%';
    affixPool[5].label = '全相功法伤害 +' + Math.round(affixPool[5].value * 100) + '%';
    // 打乱词条池，避免同稀有度词条雷同
    for (var i = affixPool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = affixPool[i]; affixPool[i] = affixPool[j]; affixPool[j] = tmp;
    }
    var affixes = affixPool.slice(0, rInfo.affixes);
    var price = Math.round((75 + level * 25) * rInfo.price);
    return {
      uid: uid('eq'), isEquipment: true, name: name, slot: slot, phase: phase, kind: kind,
      rarity: rarity, level: level, enhance: 0, stats: stats, affixes: affixes,
      price: price
    };
  }

  function createSpecialItem(kind, level) {
    var item;
    if (kind === 'towerSword') {
      item = generateItem({ level: Math.max(level || 1, 10), phase: '日', slot: 'weapon', rarity: 3, name: '七曜镇妖剑' });
      item.kind = 'phy';
      item.stats.atk = Math.round(item.stats.atk * 1.22);
      item.stats.matk = Math.round(item.stats.matk * 0.75);
    } else {
      item = generateItem({ level: Math.max(level || 1, 25), phase: '日', slot: 'head', rarity: 4, name: '混元七曜冠' });
      item.affixes.push({ type: 'allPhaseDmg', value: 0.08, label: '全相功法伤害 +8%' });
    }
    return item;
  }

  function itemStats(item) {
    var m = 1 + (item.enhance || 0) * 0.08;
    var out = {};
    Object.keys(item.stats || {}).forEach(function (k) { out[k] = item.stats[k] * m; });
    return out;
  }

  function itemSellPrice(item) {
    return Math.max(12, Math.round(item.price * 0.36 * (1 + (item.enhance || 0) * 0.18)));
  }

  function enhanceInfo(item) {
    var lv = item.enhance || 0;
    var cost = Math.round((45 + item.level * 13) * (lv + 1) * (1 + item.rarity * 0.18));
    var rate = lv < 3 ? 1 : Math.max(0.5, 0.96 - lv * 0.04);
    return { cost: cost, rate: rate, max: lv >= 12 };
  }

  function createPet(phase, level) {
    var tpl = D.PET_TEMPLATES[validPhase(phase) ? phase : '木'];
    var pet = { uid: uid('pet'), templateId: tpl.id, phase: tpl.phase, name: tpl.name, level: Math.max(1, level || 1), exp: 0, hp: 1 };
    var st = getPetStats(pet);
    pet.hp = st.maxHp;
    return pet;
  }

  function getPetStats(pet) {
    var tpl = D.PET_TEMPLATES[pet.phase];
    var L = pet.level;
    var scale = 1 + (L - 1) * 0.028;
    var maxHp = Math.round((125 + L * 30) * tpl.hp * scale);
    return {
      maxHp: maxHp,
      maxMp: 80 + L * 8,
      atk: Math.round((27 + L * 4.9) * tpl.atk * scale),
      matk: Math.round((27 + L * 4.9) * tpl.atk * scale),
      def: Math.round((14 + L * 2.6) * tpl.def * scale),
      mdef: Math.round((13 + L * 2.4) * tpl.def * scale),
      spd: Math.round(32 + L * 2.4),
      crit: 8,
      dodge: 5,
      dao: L * 5 + 8
    };
  }

  function findPetTplById(id) {
    var keys = Object.keys(D.PET_TEMPLATES);
    for (var i = 0; i < keys.length; i++) if (D.PET_TEMPLATES[keys[i]].id === id) return D.PET_TEMPLATES[keys[i]];
    return D.PET_TEMPLATES['木'];
  }

  function addLog(state, text, type, phase, battleRound, meta) {
    if (!state.logs) state.logs = [];
    var entry = {
      id: uid('log'), round: typeof battleRound === 'number' ? battleRound : (state.battle && !state.battle.ended ? state.battle.round : 0),
      text: text, type: type || 'info', phase: phase || null, time: Date.now(), meta: meta || null
    };
    state.logs.push(entry);
    if (state.logs.length > 260) state.logs.splice(0, state.logs.length - 260);
    if (state.battle && state.battle._collecting) state.battle._events.push(entry);
    return entry;
  }

  function recordChronicle(state, text) {
    if (!state.chronicle) state.chronicle = [];
    state.chronicle.unshift({ text: text, time: Date.now(), level: state.level });
    if (state.chronicle.length > 30) state.chronicle.length = 30;
  }

  function createCharacter(opts) {
    opts = opts || {};
    var sect = D.SECTS.filter(function (s) { return s.id === opts.sectId; })[0] || D.SECTS[0];
    var prof = D.PROFESSIONS.filter(function (p) { return p.id === opts.profId; })[0] || D.PROFESSIONS[0];
    var fate = D.FATES.filter(function (f) { return f.id === opts.fateId; })[0] || D.FATES[0];
    var phasePoints = emptyPhaseMap(0);
    phasePoints[sect.phase] = 3;
    var skillLevels = {};
    sect.skills = D.SECT_SKILLS[sect.id];
    sect.skills.forEach(function (sk) { skillLevels[sk.id] = 1; });
    prof.skills.forEach(function (sk) { skillLevels[sk.id] = 1; });

    var state = {
      version: D.VERSION,
      name: (opts.name || '').trim() || '无名散修',
      sectId: sect.id,
      profId: prof.id,
      fateId: fate.id,
      level: 1,
      exp: 0,
      alloc: { con: 0, int: 0, str: 0, agi: 0 },
      statPoints: 10,
      phasePoints: phasePoints,
      phasePool: 3,
      dao: 16 + (fate.mods.dao || 0),
      gold: 950 + (fate.mods.gold || 0),
      potential: 90,
      equip: { weapon: null, head: null, robe: null, pendant: null, boots: null },
      bag: [],
      consumables: { heal: 12, mana: 10, cure: 4, revivePet: 3, rope: 6, petExp: 3, fireBomb: 5 },
      pets: [],
      activePetUid: null,
      skillLevels: skillLevels,
      regionId: D.REGIONS[0].id,
      towerFloor: 1,
      maxTower: 0,
      nextBattleBuff: null,
      questsClaimed: [],
      title: 'novice',
      unlockedTitles: ['novice'],
      stats: { wins: 0, kills: 0, bossKills: 0, restraints: 0, captures: 0, maxEnhance: 0, battles: 0, damageDealt: 0 },
      codexMonsters: {},
      codexItems: {},
      logs: [],
      chronicle: [],
      shopStock: [],
      battle: null,
      createdAt: Date.now()
    };
    for (var i = 0; i < 6; i++) state.shopStock.push(generateItem({ level: 1 + randInt(0, 2), rarity: weightedRarity([25, 45, 24, 5, 1]) }));

    var w = generateItem({ level: 1, phase: sect.phase, slot: 'weapon', rarity: 1, name: sect.name + '入门剑' });
    w.kind = sect.kind;
    if (sect.kind === 'mag') { w.stats.matk = Math.round(w.stats.matk * 1.35); w.stats.atk = Math.round(w.stats.atk * 0.7); }
    else { w.stats.atk = Math.round(w.stats.atk * 1.35); w.stats.matk = Math.round(w.stats.matk * 0.7); }
    var robe = generateItem({ level: 1, phase: sect.phase, slot: 'robe', rarity: 1, name: sect.name + '道袍' });
    state.equip.weapon = w;
    state.equip.robe = robe;
    recordItemCodex(state, w);
    recordItemCodex(state, robe);

    var pet = createPet(sect.phase, 1 + (fate.mods.petBonus || 0));
    state.pets.push(pet);
    state.activePetUid = pet.uid;

    var st = calcStats(state);
    state.hp = st.maxHp;
    state.mp = st.maxMp;
    if (opts.autoAllocate !== false) autoAllocateStats(state);
    addLog(state, '你拜入【' + sect.name + '】，成为了一名【' + prof.name + '】，主修【' + sect.phase + '】相。', 'system', sect.phase, 0);
    addLog(state, '命格【' + fate.name + '】觉醒：' + fate.desc + ' 初始灵宠「' + pet.name + '」已与你缔结契约。', 'phase', sect.phase, 0);
    recordChronicle(state, '拜入' + sect.name + '，以' + prof.name + '之身踏上七相仙途。');
    return state;
  }

  function recordItemCodex(state, item) {
    if (!state.codexItems[item.name]) state.codexItems[item.name] = { phase: item.phase, slot: item.slot, rarity: item.rarity };
  }

  function calcStats(state) {
    var alloc = state.alloc || { con: 0, int: 0, str: 0, agi: 0 };
    var con = 5 + (alloc.con || 0), int = 5 + (alloc.int || 0), str = 5 + (alloc.str || 0), agi = 5 + (alloc.agi || 0);
    var L = state.level || 1;
    var raw = {
      hp: 175 + con * 18 + L * 26,
      mp: 90 + int * 11 + L * 11,
      atk: 32 + str * 4.3 + L * 3.4,
      matk: 30 + int * 4.6 + L * 3.5,
      def: 15 + con * 2.4 + L * 2.0,
      mdef: 14 + int * 2.1 + con * 0.8 + L * 1.9,
      spd: 36 + agi * 2.8 + L * 1.35,
      crit: 8 + agi * 0.16,
      dodge: 5 + agi * 0.12
    };
    var pct = { hp: 0, mp: 0, atk: 0, matk: 0, def: 0, mdef: 0, spd: 0 };
    var flat = { hp: 0, mp: 0, atk: 0, matk: 0, def: 0, mdef: 0, spd: 0, crit: 0, dodge: 0 };
    var phaseDmg = emptyPhaseMap(0), phaseResist = emptyPhaseMap(0), statusHit = emptyPhaseMap(0);
    var allPhaseDmg = 0, resistAll = 0;

    Object.keys(D.SLOTS).forEach(function (slot) {
      var item = state.equip && state.equip[slot];
      if (!item) return;
      var is = itemStats(item);
      Object.keys(is).forEach(function (k) { if (flat[k] !== undefined) flat[k] += is[k]; });
      (item.affixes || []).forEach(function (af) {
        if (af.type === 'phaseDmg') phaseDmg[af.phase] += af.value;
        else if (af.type === 'phaseResist') phaseResist[af.phase] += af.value;
        else if (af.type === 'statusHit') statusHit[af.phase] += af.value;
        else if (af.type === 'allPhaseDmg') allPhaseDmg += af.value;
        else if (flat[af.type] !== undefined) flat[af.type] += af.value;
      });
    });

    var sect = getSect(state), prof = getProf(state);
    if (prof.id === 'swordsman') pct.atk += 0.22;
    if (prof.id === 'talisman') { pct.matk += 0.24; pct.mp += 0.18; }
    if (prof.id === 'guardian') { pct.hp += 0.18; pct.def += 0.12; pct.mdef += 0.12; }
    if (prof.id === 'healer') pct.matk += 0.12;
    if (sect.id === 'earth') pct.hp += 0.12;
    if (sect.id === 'sun') flat.crit += 7;

    var fate = D.FATES.filter(function (f) { return f.id === state.fateId; })[0];
    if (fate) {
      Object.keys(fate.mods || {}).forEach(function (k) {
        if (pct[k] !== undefined) pct[k] += fate.mods[k];
        if (flat[k] !== undefined) flat[k] += fate.mods[k];
      });
    }
    var title = D.TITLES.filter(function (t) { return t.id === state.title; })[0];
    if (title) {
      var b = title.bonus;
      if (b.hpPct) pct.hp += b.hpPct;
      if (b.atkPct) { pct.atk += b.atkPct; pct.matk += b.atkPct; }
      if (b.resistAll) resistAll += b.resistAll;
      if (b.allPhaseDmg) allPhaseDmg += b.allPhaseDmg;
      if (b.crit) flat.crit += b.crit;
    }

    var out = {};
    out.maxHp = Math.round((raw.hp + flat.hp) * (1 + pct.hp));
    out.maxMp = Math.round((raw.mp + flat.mp) * (1 + pct.mp));
    out.atk = Math.round((raw.atk + flat.atk) * (1 + pct.atk));
    out.matk = Math.round((raw.matk + flat.matk) * (1 + pct.matk));
    out.def = Math.round((raw.def + flat.def) * (1 + pct.def));
    out.mdef = Math.round((raw.mdef + flat.mdef) * (1 + pct.mdef));
    out.spd = Math.round(raw.spd + flat.spd);
    out.crit = +clamp(raw.crit + flat.crit, 2, 75).toFixed(1);
    out.dodge = +clamp(raw.dodge + flat.dodge, 0, 35).toFixed(1);
    out.phaseDmg = phaseDmg; out.phaseResist = phaseResist; out.statusHit = statusHit;
    out.allPhaseDmg = allPhaseDmg; out.resistAll = resistAll;
    out.con = con; out.int = int; out.str = str; out.agi = agi;
    return out;
  }

  function weaponInfo(state) {
    var w = state.equip && state.equip.weapon;
    if (!w) return { phase: mainPhase(state), kind: getSect(state).kind, name: '空手' };
    return { phase: w.phase, kind: w.kind || weaponKindForPhase(w.phase), name: w.name };
  }

  function getSkillDefs(state) {
    var list = [];
    D.SECT_SKILLS[state.sectId].forEach(function (sk) {
      list.push(Object.assign({}, sk, { origin: 'sect', level: state.skillLevels[sk.id] || 1, unlocked: state.level >= sk.unlock }));
    });
    var prof = getProf(state);
    prof.skills.forEach(function (sk) {
      list.push(Object.assign({}, sk, { origin: 'prof', level: state.skillLevels[sk.id] || 1, unlocked: state.level >= sk.unlock }));
    });
    return list;
  }

  function resolveSkillPhase(skill, state) {
    return skill.phase === 'self' ? mainPhase(state) : skill.phase;
  }

  function findSkill(state, skillId) {
    var defs = getSkillDefs(state);
    for (var i = 0; i < defs.length; i++) if (defs[i].id === skillId) return defs[i];
    return null;
  }

  function allocateStat(state, key, amount) {
    if (['con', 'int', 'str', 'agi'].indexOf(key) === -1) return { ok: false, msg: '未知属性' };
    var n = Math.min(state.statPoints || 0, Math.max(1, amount || 1));
    if (state.statPoints <= 0) return { ok: false, msg: '没有可用的属性点' };
    state.alloc[key] = (state.alloc[key] || 0) + n;
    state.statPoints -= n;
    var st = calcStats(state);
    state.hp = Math.min(st.maxHp, (state.hp || st.maxHp) + 15 * n);
    state.mp = Math.min(st.maxMp, (state.mp || st.maxMp) + 8 * n);
    return { ok: true, msg: '属性已提升' };
  }

  function autoAllocateStats(state) {
    var preset = {
      swordsman: { str: 0.6, agi: 0.25, con: 0.15 },
      talisman: { int: 0.65, agi: 0.2, con: 0.15 },
      guardian: { con: 0.5, str: 0.35, agi: 0.15 },
      healer: { int: 0.5, con: 0.3, agi: 0.2 }
    }[state.profId] || { str: 0.5, con: 0.5 };
    var keys = Object.keys(preset);
    while (state.statPoints > 0) {
      var best = keys[0], bestDeficit = -1;
      var usedTotal = (state.alloc.str || 0) + (state.alloc.int || 0) + (state.alloc.con || 0) + (state.alloc.agi || 0) + 1;
      keys.forEach(function (k) {
        var deficit = preset[k] * usedTotal - (state.alloc[k] || 0);
        if (deficit > bestDeficit) { bestDeficit = deficit; best = k; }
      });
      allocateStat(state, best, 1);
    }
    return { ok: true, msg: '已按职业推荐方案分配属性点' };
  }

  function resetStats(state) {
    if (state.statPoints >= 0) {
      var cost = 150 + state.level * 30;
      if (state.gold < cost) return { ok: false, msg: '灵石不足（需 ' + cost + '）' };
      var refund = (state.alloc.con || 0) + (state.alloc.int || 0) + (state.alloc.str || 0) + (state.alloc.agi || 0);
      if (!refund) return { ok: false, msg: '当前没有已分配的自由属性点' };
      state.gold -= cost;
      state.statPoints += refund;
      state.alloc = { con: 0, int: 0, str: 0, agi: 0 };
      return { ok: true, msg: '洗髓成功，返还 ' + refund + ' 点属性点' };
    }
    return { ok: false, msg: '无法洗髓' };
  }

  function allocatePhase(state, phase, amount) {
    if (!validPhase(phase)) return { ok: false, msg: '相性无效' };
    var n = Math.min(state.phasePool || 0, Math.max(1, amount || 1));
    if (state.phasePool <= 0) return { ok: false, msg: '没有可用的相性点' };
    state.phasePoints[phase] = (state.phasePoints[phase] || 0) + n;
    state.phasePool -= n;
    return { ok: true, msg: '相性修为提升' };
  }

  function resetPhases(state) {
    var cost = 200 + state.level * 35;
    var sum = PHASES.reduce(function (a, p) { return a + (state.phasePoints[p] || 0); }, 0);
    if (!sum) return { ok: false, msg: '尚未投入相性点' };
    if (state.gold < cost) return { ok: false, msg: '灵石不足（需 ' + cost + '）' };
    state.gold -= cost;
    PHASES.forEach(function (p) { state.phasePoints[p] = 0; });
    state.phasePool += sum;
    return { ok: true, msg: '已重置全部相性修炼，返还 ' + sum + ' 点相性点' };
  }

  function skillUpgradeCost(level) { return Math.round(18 * Math.pow(level, 1.45)); }

  function upgradeSkill(state, skillId) {
    var sk = findSkill(state, skillId);
    if (!sk) return { ok: false, msg: '未找到该功法' };
    if (!sk.unlocked) return { ok: false, msg: '需人物达到 ' + sk.unlock + ' 级方可修习' };
    var cap = Math.min(20, state.level + 4);
    if (sk.level >= cap) return { ok: false, msg: '功法等级已达当前上限（' + cap + '）' };
    var cost = skillUpgradeCost(sk.level);
    if (state.potential < cost) return { ok: false, msg: '潜能不足（需 ' + cost + '）' };
    state.potential -= cost;
    state.skillLevels[skillId] = sk.level + 1;
    return { ok: true, msg: '【' + sk.name + '】提升至 ' + (sk.level + 1) + ' 重' };
  }

  function equipItem(state, itemUid) {
    if (state.battle && !state.battle.ended) return { ok: false, msg: '战斗中无法更换装备' };
    var idx = state.bag.findIndex(function (it) { return it.uid === itemUid; });
    if (idx === -1) return { ok: false, msg: '背包中未找到该装备' };
    var item = state.bag[idx];
    if (state.level < item.level) return { ok: false, msg: '需要人物等级达到 ' + item.level + ' 级' };
    state.bag.splice(idx, 1);
    var old = state.equip[item.slot];
    if (old) state.bag.push(old);
    state.equip[item.slot] = item;
    return { ok: true, msg: '已装备【' + item.name + '】' };
  }

  function unequipItem(state, slot) {
    if (state.battle && !state.battle.ended) return { ok: false, msg: '战斗中无法卸下装备' };
    var old = state.equip[slot];
    if (!old) return { ok: false, msg: '该部位未穿戴装备' };
    if (state.bag.length >= 80) return { ok: false, msg: '背包已满，请先清理装备' };
    state.equip[slot] = null;
    state.bag.push(old);
    return { ok: true, msg: '已卸下【' + old.name + '】' };
  }

  function findItemAnywhere(state, itemUid) {
    var inBag = state.bag.filter(function (it) { return it.uid === itemUid; })[0];
    if (inBag) return inBag;
    var slots = Object.keys(state.equip);
    for (var i = 0; i < slots.length; i++) {
      var it = state.equip[slots[i]];
      if (it && it.uid === itemUid) return it;
    }
    return null;
  }

  function enhanceItem(state, itemUid) {
    var item = findItemAnywhere(state, itemUid);
    if (!item) return { ok: false, msg: '装备不存在' };
    var info = enhanceInfo(item);
    if (info.max) return { ok: false, msg: '已达强化上限 +12' };
    if (state.gold < info.cost) return { ok: false, msg: '灵石不足（需 ' + info.cost + '）' };
    state.gold -= info.cost;
    if (Math.random() <= info.rate) {
      item.enhance = (item.enhance || 0) + 1;
      state.stats.maxEnhance = Math.max(state.stats.maxEnhance || 0, item.enhance);
      addLog(state, '锻造炉火大盛！【' + item.name + '】强化至 +' + item.enhance + '。', 'reward', item.phase, 0);
      return { ok: true, msg: '强化成功！' };
    } else {
      var refund = Math.round(info.cost * 0.4);
      state.gold += refund;
      return { ok: true, success: false, msg: '炉火不稳，强化未成功（装备无损，返还 ' + refund + ' 灵石）' };
    }
  }

  function sellItem(state, itemUid) {
    var idx = state.bag.findIndex(function (it) { return it.uid === itemUid; });
    if (idx === -1) return { ok: false, msg: '只能出售背包中的装备' };
    var item = state.bag[idx];
    var value = itemSellPrice(item);
    state.bag.splice(idx, 1);
    state.gold += value;
    return { ok: true, msg: '售出【' + item.name + '】，获得 ' + value + ' 灵石' };
  }

  function buyConsumable(state, key, qty) {
    var c = D.CONSUMABLES[key];
    if (!c) return { ok: false, msg: '商品不存在' };
    qty = Math.max(1, Math.min(99, qty || 1));
    var cost = c.price * qty;
    if (state.gold < cost) return { ok: false, msg: '灵石不足（需 ' + cost + '）' };
    state.gold -= cost;
    state.consumables[key] = (state.consumables[key] || 0) + qty;
    return { ok: true, msg: '购得【' + c.name + '】×' + qty };
  }

  function buyShopItem(state, itemUid) {
    var idx = state.shopStock.findIndex(function (it) { return it.uid === itemUid; });
    if (idx === -1) return { ok: false, msg: '该商品已售出' };
    var item = state.shopStock[idx];
    if (state.gold < item.price) return { ok: false, msg: '灵石不足（需 ' + item.price + '）' };
    if (state.bag.length >= 80) return { ok: false, msg: '背包已满，请先出售装备' };
    state.gold -= item.price;
    state.bag.push(item);
    recordItemCodex(state, item);
    state.shopStock[idx] = generateItem({ level: Math.max(1, state.level + randInt(-1, 2)), rarity: weightedRarity([22, 42, 27, 8, 1]) });
    return { ok: true, msg: '购入【' + item.name + '】' };
  }

  function refreshShop(state) {
    var cost = 60 + state.level * 10;
    if (state.gold < cost) return { ok: false, msg: '灵石不足（需 ' + cost + '）' };
    state.gold -= cost;
    state.shopStock = [];
    for (var i = 0; i < 6; i++) {
      state.shopStock.push(generateItem({ level: Math.max(1, state.level + randInt(-1, 3)), rarity: weightedRarity([15, 36, 32, 14, 3]) }));
    }
    return { ok: true, msg: '坊市已换上一批新货' };
  }

  function setActivePet(state, petUid) {
    if (state.battle && !state.battle.ended) return { ok: false, msg: '战斗中无法更换出战灵宠' };
    var pet = state.pets.filter(function (p) { return p.uid === petUid; })[0];
    if (!pet) return { ok: false, msg: '灵宠不存在' };
    state.activePetUid = pet.uid;
    return { ok: true, msg: pet.name + ' 已出战' };
  }

  function feedPet(state, petUid) {
    if ((state.consumables.petExp || 0) <= 0) return { ok: false, msg: '没有灵兽丹了，可在坊市购买' };
    var pet = state.pets.filter(function (p) { return p.uid === petUid; })[0];
    if (!pet) return { ok: false, msg: '灵宠不存在' };
    state.consumables.petExp -= 1;
    var oldMax = getPetStats(pet).maxHp;
    pet.exp += 100;
    var ups = 0;
    while (pet.exp >= petExpNext(pet.level)) {
      pet.exp -= petExpNext(pet.level);
      pet.level += 1;
      ups += 1;
    }
    var st = getPetStats(pet);
    pet.hp = Math.min(st.maxHp, (pet.hp || 0) + (st.maxHp - oldMax) + (ups ? Math.round(st.maxHp * 0.25) : 0));
    return { ok: true, msg: pet.name + ' 食用灵兽丹，经验 +100' + (ups ? '，连升 ' + ups + ' 级！' : '') };
  }

  function grantPetExp(pet, amount) {
    pet.exp = (pet.exp || 0) + Math.round(amount);
    var ups = 0;
    while (pet.exp >= petExpNext(pet.level)) {
      pet.exp -= petExpNext(pet.level);
      pet.level += 1;
      ups++;
    }
    if (ups) pet.hp = getPetStats(pet).maxHp;
    return ups;
  }

  function rest(state) {
    if (state.battle && !state.battle.ended) return { ok: false, msg: '战斗中无法回城调息' };
    var st = calcStats(state);
    state.hp = st.maxHp;
    state.mp = st.maxMp;
    state.pets.forEach(function (p) { p.hp = getPetStats(p).maxHp; });
    return { ok: true, msg: '吐纳调息完毕，人物与灵宠状态已完全恢复' };
  }

  // ---------------- 战斗内部工具 ----------------

  function makeEnemy(templateId, level, rank, extra) {
    var tpl = D.MONSTERS[templateId];
    var rHp = rank === '精英' ? 1.78 : 1.0;
    var rAtk = rank === '精英' ? 1.22 : (tpl.boss ? 1.22 : 1.0);
    var rDef = rank === '精英' ? 1.18 : (tpl.boss ? 1.14 : 1.0);
    var rDao = rank === '精英' ? 1.22 : (tpl.boss ? 1.5 : 1.0);
    var bossExtra = tpl.boss ? 1.55 : 1.0;
    var maxHp = Math.round((165 + level * 46) * tpl.hp * rHp * bossExtra * (extra.hpScale || 1));
    var e = {
      uid: uid('enemy'), templateId: templateId, name: tpl.name, phase: tpl.phase, kind: tpl.kind,
      level: level, rank: tpl.boss ? '首领' : rank, boss: !!tpl.boss, ai: tpl.ai,
      maxHp: maxHp, hp: maxHp, maxMp: 120 + level * 12, mp: 120 + level * 12,
      atk: Math.round((32 + level * 7.1) * tpl.atk * rAtk * (extra.atkScale || 1)),
      matk: Math.round((32 + level * 7.3) * tpl.atk * rAtk * (extra.atkScale || 1)),
      def: Math.round((28 + level * 6.2) * tpl.def * rDef * (extra.defScale || 1)),
      mdef: Math.round((28 + level * 6.1) * tpl.def * rDef * (extra.defScale || 1)),
      spd: Math.round((30 + level * 2.4) * tpl.spd), crit: tpl.boss ? 12 : 7, dodge: 4,
      dao: Math.round((10 + level * 4.6) * rDao),
      statuses: {}, cds: {}, shield: 0, defending: false, dead: false, captured: false,
      expValue: Math.round((22 + level * 9) * (tpl.boss ? 5 : rank === '精英' ? 2.3 : 1)),
      goldValue: Math.round((18 + level * 7) * (tpl.boss ? 5.5 : rank === '精英' ? 2.5 : 1)),
      potentialValue: Math.round(8 + level * 2.2) * (tpl.boss ? 4 : rank === '精英' ? 2 : 1),
      daoValue: +(0.7 + level * 0.24).toFixed(1) * (tpl.boss ? 4 : rank === '精英' ? 2.2 : 1)
    };
    return e;
  }

  function activeEnemies(b) {
    return b.enemies.filter(function (e) { return !e.dead && !e.captured; });
  }

  function unitView(state, b, ref) {
    if (ref === 'player') {
      var st = calcStats(state), p = b.player;
      var v = {
        ref: 'player', type: 'player', name: state.name, phase: mainPhase(state), level: state.level,
        statuses: p.statuses, cds: p.cds, data: p, crit: st.crit, dodge: st.dodge, dao: state.dao, shield: p.shield
      };
      bindVitals(v, p, st);
      v.atkBase = st.atk; v.matkBase = st.matk; v.defBase = st.def; v.mdefBase = st.mdef; v.spdBase = st.spd;
      applyStatusStats(v, st.phaseResist);
      return v;
    }
    if (ref === 'pet') {
      var petInst = state.pets.filter(function (x) { return x.uid === state.activePetUid; })[0];
      if (!petInst || !b.pet) return null;
      var pst = getPetStats(petInst), bp = b.pet;
      var pv = {
        ref: 'pet', type: 'pet', name: petInst.name, phase: petInst.phase, level: petInst.level,
        statuses: bp.statuses, cds: bp.cds, data: bp, crit: pst.crit, dodge: pst.dodge, dao: Math.round(state.dao * 0.85 + petInst.level * 3),
        atkBase: pst.atk, matkBase: pst.matk, defBase: pst.def, mdefBase: pst.mdef, spdBase: pst.spd
      };
      bindVitals(pv, bp, pst);
      applyStatusStats(pv, {});
      return pv;
    }
    var e = b.enemies.filter(function (en) { return en.uid === ref; })[0];
    if (!e) return null;
    var ev = {
      ref: e.uid, type: 'enemy', name: e.name, phase: e.phase, level: e.level, statuses: e.statuses, cds: e.cds, data: e,
      crit: e.crit, dodge: e.dodge, dao: e.dao, atkBase: e.atk, matkBase: e.matk, defBase: e.def, mdefBase: e.mdef, spdBase: e.spd
    };
    bindVitals(ev, e, { maxHp: e.maxHp, maxMp: e.maxMp });
    applyStatusStats(ev, {});
    return ev;
  }

  function bindVitals(v, data, base) {
    Object.defineProperties(v, {
      hp: { enumerable: true, get: function () { return data.hp; }, set: function (x) { data.hp = x; } },
      maxHp: { enumerable: true, get: function () { return base.maxHp; } },
      mp: { enumerable: true, get: function () { return data.mp; }, set: function (x) { data.mp = x; } },
      maxMp: { enumerable: true, get: function () { return base.maxMp; } },
      shield: { enumerable: true, get: function () { return data.shield || 0; }, set: function (x) { data.shield = Math.max(0, x); } },
      defending: { enumerable: true, get: function () { return !!data.defending; }, set: function (x) { data.defending = x; } }
    });
  }

  function applyStatusStats(v, phaseResist) {
    var st = v.statuses || {};
    v.atk = v.atkBase * (st.weaken ? 0.82 : 1) * (st.atkUp ? 1.22 : 1);
    v.matk = v.matkBase * (st.weaken ? 0.82 : 1) * (st.matkUp ? 1.22 : 1) * (st.shi ? 0.85 : 1);
    v.def = v.defBase * (st.defUp ? 1.2 : 1) * (st.du ? 0.88 : 1);
    v.mdef = v.mdefBase * (st.defUp ? 1.2 : 1) * (st.du ? 0.88 : 1);
    v.spd = v.spdBase * (st.hun ? 0.88 : 1);
    v.phaseResist = phaseResist || {};
    v.shield = v.shield;
  }

  function aliveView(state, b, ref) {
    var u = unitView(state, b, ref);
    return u && u.hp > 0 && !u.data.dead && !u.data.captured ? u : null;
  }

  function firstEnemyRef(b, preferredUid) {
    var list = activeEnemies(b);
    if (!list.length) return null;
    var found = list.filter(function (e) { return e.uid === preferredUid; })[0];
    return (found || list[0]).uid;
  }

  function statusList(u) {
    var out = [];
    Object.keys(u.statuses || {}).forEach(function (k) {
      if (u.statuses[k] && u.statuses[k].turns > 0) out.push(Object.assign({ id: k }, u.statuses[k]));
    });
    return out;
  }

  function hasStatus(u, id) { return !!(u.statuses && u.statuses[id] && u.statuses[id].turns > 0); }

  function cdRemaining(u, skillId) {
    var c = u.cds && u.cds[skillId];
    return c && c.left > 0 ? c.left : 0;
  }

  function setCooldown(u, skillId, cd, round) {
    if (cd > 0) u.cds[skillId] = { left: cd, usedRound: round };
  }

  function addStatusObj(u, statusId, turns, power, round) {
    var cur = u.statuses[statusId];
    if (cur) {
      cur.turns = Math.max(cur.turns, turns);
      cur.power = Math.max(cur.power || 1, power || 1);
    } else {
      u.statuses[statusId] = { turns: turns, power: power || 1, appliedRound: round };
    }
  }

  function cleanseUnit(state, b, u, count) {
    var negatives = statusList(u).filter(function (s) { return D.STATUS[s.id].negative; });
    var priority = { bing: 1, sleep: 2, feng: 3, hun: 4 };
    negatives.sort(function (a, c) { return (priority[a.id] || 10) - (priority[c.id] || 10); });
    var removed = [];
    negatives.slice(0, count || 1).forEach(function (s) {
      delete u.data.statuses[s.id];
      removed.push(D.STATUS[s.id].name);
    });
    if (removed.length) addLog(state, u.name + ' 身上的【' + removed.join('、') + '】被净化了。', 'heal', '月');
    return removed.length;
  }

  function healUnit(state, b, u, amount, reason, phase) {
    if (u.hp <= 0) return 0;
    var actual = Math.max(0, Math.min(u.maxHp - u.hp, Math.round(amount)));
    u.hp += actual;
    addLog(state, '【' + (reason || '回春') + '】令 ' + u.name + ' 恢复 ' + actual + ' 点气血。', 'heal', phase || '木', b.round, { kind: 'heal', targetRef: u.ref, amount: actual, phase: phase || '木' });
    return actual;
  }

  function applyDirectStatus(state, b, target, statusId, turns, power, sourceLabel) {
    addStatusObj(target, statusId, turns, power || 1, b.round);
    var meta = D.STATUS[statusId];
    addLog(state, target.name + ' 陷入了【' + meta.name + '】（' + turns + '回合）！', 'control', STATUS_PHASE[statusId] || target.phase, b.round, { kind: 'status', targetRef: target.ref, statusId: statusId, statusName: meta.name, phase: STATUS_PHASE[statusId] || phase });
  }

  function tryApplyStatus(state, b, caster, target, spec, phase) {
    if (!spec || target.hp <= 0) return false;
    var sourcePhase = STATUS_PHASE[spec.id] || phase || caster.phase;
    var casterMastery = caster.type === 'player' ? (state.phasePoints[sourcePhase] || 0) : (caster.type === 'pet' ? Math.floor(caster.level / 3) : Math.floor(caster.level / 4));
    var statusBonus = caster.type === 'player' ? ((calcStats(state).statusHit[sourcePhase] || 0)) : 0;
    var daoRatio = clamp((caster.dao + 20) / (target.dao + 20), 0.5, 1.8);
    var chance = spec.chance * (0.72 + 0.28 * daoRatio) * (1 + casterMastery * 0.009 + statusBonus);
    var rel = phaseRelation(sourcePhase, target.phase);
    if (rel.type === 'restraint') chance *= 1.10;
    var targetResist = 0;
    if (target.type === 'player') {
      targetResist = (state.phasePoints[sourcePhase] || 0) * 0.011 + (calcStats(state).resistAll || 0);
    } else if (target.type === 'enemy') {
      if (target.data.boss) targetResist += 0.20;
      else if (target.data.rank === '精英') targetResist += 0.09;
    }
    chance = clamp(chance - Math.min(0.42, targetResist), 0.06, 0.94);
    var pctText = Math.round(chance * 100) + '%';
    if (Math.random() <= chance) {
      applyDirectStatus(state, b, target, spec.id, spec.turns || 2, spec.power || 1, phase);
      return true;
    }
    addLog(state, '【' + D.STATUS[spec.id].name + '】被 ' + target.name + ' 的道行护体抵挡（成算 ' + pctText + '）。', 'muted', sourcePhase, b.round, { kind: 'resist', targetRef: target.ref, statusId: spec.id, phase: sourcePhase });
    return false;
  }

  function startUnitTurn(state, b, ref) {
    var u = unitView(state, b, ref);
    if (!u || u.hp <= 0) return u;
    // 正面状态在其拥有者行动前衰减（当回合新施加的不衰减）
    Object.keys(u.statuses).forEach(function (k) {
      var s = u.statuses[k];
      if (!D.STATUS[k].negative && s.appliedRound < b.round) s.turns -= 1;
      if (s.turns <= 0) delete u.statuses[k];
    });
    if (u.statuses.regen) healUnit(state, b, u, u.maxHp * 0.05, '回春', '木');
    if (u.statuses.du) {
      var duPower = u.statuses.du.power || 1;
      var dmg = Math.max(4, u.maxHp * 0.03 * duPower);
      u.hp = Math.max(0, u.hp - Math.round(dmg));
      addLog(state, '蛊毒发作，' + u.name + ' 损失 ' + Math.round(dmg) + ' 点气血。', 'damage', '木', b.round, { kind: 'dot', targetRef: u.ref, amount: Math.round(dmg), phase: '木' });
    }
    if (u.hp > 0 && u.statuses.burn) {
      var burnDmg = Math.max(3, u.maxHp * 0.02 * (u.statuses.burn.power || 1));
      u.hp = Math.max(0, u.hp - Math.round(burnDmg));
      addLog(state, '烈焰灼身，' + u.name + ' 受到 ' + Math.round(burnDmg) + ' 点灼烧伤害。', 'damage', '火', b.round, { kind: 'dot', targetRef: u.ref, amount: Math.round(burnDmg), phase: '火' });
    }
    if (u.hp > 0 && u.statuses.shi) {
      var mpLoss = Math.round(u.maxMp * 0.08 * (u.statuses.shi.power || 1));
      var realLoss = Math.min(u.mp, mpLoss);
      u.mp -= realLoss;
      addLog(state, '蚀灵之力侵蚀灵海，' + u.name + ' 流失 ' + realLoss + ' 点法力。', 'control', '月', b.round, { kind: 'mpDrain', targetRef: u.ref, amount: realLoss, phase: '月' });
    }
    if (u.hp <= 0) {
      handleUnitDeath(state, b, u, '持续伤害');
      return null;
    }
    return unitView(state, b, ref);
  }

  function endUnitTurn(state, b, u) {
    if (!u) return;
    var data = u.data;
    Object.keys(data.statuses || {}).forEach(function (k) {
      var s = data.statuses[k];
      if (D.STATUS[k].negative) s.turns -= 1;
      if (s.turns <= 0) delete data.statuses[k];
    });
  }

  function handleUnitDeath(state, b, u, byName) {
    u.hp = 0;
    if (u.type === 'enemy') {
      if (!u.data.dead) {
        u.data.dead = true;
        state.stats.kills += 1;
        addLog(state, '【' + u.name + '】被击败，化作点点灵光散去！', 'kill', u.phase);
      }
    } else if (u.type === 'pet') {
      addLog(state, '灵宠【' + u.name + '】重伤倒地！可在道具中使用回魂丹。', 'danger', u.phase);
    } else {
      addLog(state, '你不支倒地，眼前陷入一片昏黑……', 'danger', u.phase);
    }
  }

  function dealDamage(state, b, att, def, cfg) {
    if (!att || !def || att.hp <= 0 || def.hp <= 0) return { damage: 0, hit: false };
    // 命中判定：曜盲令携带者出手命中 -35%；攻击曜盲者时暴击率提高
    var hitChance = 0.96 + (att.level - def.level) * 0.004;
    if (hasStatus(att, 'mang')) hitChance -= 0.35;
    if (hasStatus(def, 'mang')) hitChance += 0.06;
    hitChance = clamp(hitChance - Math.min(0.24, def.dodge / 100), 0.28, 0.99);
    if (Math.random() > hitChance) {
      addLog(state, att.name + ' 的一击未能命中 ' + def.name + '（被闪避/目眩失手）。', 'muted', cfg.phase, b.round, { kind: 'miss', attackerRef: att.ref, targetRef: def.ref, phase: cfg.phase });
      return { damage: 0, hit: false };
    }

    var phase = validPhase(cfg.phase) ? cfg.phase : att.phase;
    var rel = phaseRelation(phase, def.phase);
    var kind = cfg.kind || 'phy';
    var atkVal = kind === 'phy' ? att.atk : att.matk;
    var pierce = cfg.pierce || 0;
    if (att.type === 'player' && state.sectId === 'metal') pierce = Math.max(pierce, 0.10);
    var defVal = (kind === 'phy' ? def.def : def.mdef) * (1 - pierce);
    var skillMult = cfg.isBasic ? 1 : (1 + ((cfg.skillLevel || 1) - 1) * 0.065);
    var raw = atkVal * (cfg.coef || 1) * skillMult * (100 / (100 + Math.max(0, defVal) * 1.05));

    var mult = rel.mult;
    if (att.type === 'player') {
      mult *= 1 + (state.phasePoints[phase] || 0) * 0.02;
      var pst = calcStats(state);
      mult *= 1 + (pst.phaseDmg[phase] || 0) + (pst.allPhaseDmg || 0);
      if (state.sectId === 'sun' && hasStatus(def, 'mang')) mult *= 1.15;
      if (state.sectId === 'moon' && hasStatus(def, 'shi')) mult *= 1.12;
      if (state.sectId === 'metal' && kind === 'phy' && hasStatus(def, 'feng')) mult *= 1.15;
      if (state.sectId === 'earth' && hasStatus(def, 'hun')) mult *= 1.12;
      if (state.sectId === 'fire' && b.round <= 2) mult *= 1.18;
      if (state.profId === 'talisman' && rel.type === 'restraint') mult *= 1.10;
    } else if (att.type === 'pet') {
      mult *= 1 + Math.min(0.5, att.level * 0.004);
    }
    if (b.regionPhase === phase) mult *= 1.12;
    if (att.type === 'enemy' && b.round > 24) mult *= 1 + (b.round - 24) * 0.06;

    var brokeIce = false, wokeSleep = false;
    if (hasStatus(def, 'bing')) { mult *= 1.12; brokeIce = true; }
    if (hasStatus(def, 'sleep')) wokeSleep = true;

    var critChance = (att.crit || 8) + (cfg.critBonus ? cfg.critBonus * 100 : 0) + (hasStatus(def, 'mang') ? 15 : 0);
    if (att.type === 'player' && state.sectId === 'fire' && hasStatus(def, 'sleep') && !b.fireCritDone) {
      critChance += 25;
      b.fireCritDone = true;
    }
    var isCrit = Math.random() * 100 < clamp(critChance, 2, 85);
    if (isCrit) mult *= 1.65;

    if (def.statuses.taunt) mult *= 0.85;
    if (def.defending) mult *= 0.60;
    mult *= rand(0.94, 1.06);

    var dmg = Math.max(1, Math.round(raw * mult));
    var absorbed = 0;
    if (def.shield > 0) {
      absorbed = Math.min(def.shield, dmg);
      def.shield -= absorbed;
      dmg -= absorbed;
    }
    def.hp = Math.max(0, def.hp - dmg);
    if (att.type === 'player' || att.type === 'pet') state.stats.damageDealt += dmg;
    if (att.type === 'player' && rel.type === 'restraint') state.stats.restraints += 1;

    if (brokeIce && def.statuses.bing) delete def.data.statuses.bing;
    if (wokeSleep && def.statuses.sleep) delete def.data.statuses.sleep;

    var tags = '';
    if (rel.type === 'restraint') tags += '〔克制×1.3〕';
    else if (rel.type === 'weak') tags += '〔被克〕';
    else if (rel.type === 'same') tags += '〔同相〕';
    if (b.regionPhase === phase) tags += '〔地脉加持〕';
    if (isCrit) tags += '【暴击】';
    if (absorbed) tags += '（护盾抵消 ' + absorbed + '）';

    addLog(state, att.name + ' 以【' + (cfg.label || '攻击') + '】(' + phase + '相) 击中 ' + def.name + '，造成 ' + dmg + ' 点伤害' + tags + '。', isCrit || rel.type === 'restraint' ? 'crit' : 'damage', phase, b.round, {
      kind: 'hit', attackerRef: att.ref, targetRef: def.ref, amount: dmg, absorbed: absorbed, crit: isCrit,
      relation: rel.type, phase: phase, skillName: cfg.label || '攻击', attackKind: kind, label: cfg.label || '攻击', coef: cfg.coef || 1
    });

    if (brokeIce) addLog(state, def.name + ' 的玄冰碎裂！额外承受了碎冰伤害。', 'control', '水');
    if (wokeSleep && def.hp > 0) addLog(state, def.name + ' 受痛惊醒，脱离了昏睡。', 'info', '火');

    // 武尊反震
    if (def.type === 'player' && state.profId === 'guardian' && att.hp > 0 && dmg > 0) {
      var reflect = Math.max(1, Math.round(dmg * 0.12));
      att.hp = Math.max(0, att.hp - reflect);
      addLog(state, '金刚道体反震，' + att.name + ' 受到 ' + reflect + ' 点反震伤害。', 'damage', '土');
      if (att.hp <= 0) handleUnitDeath(state, b, att, '反震');
    }

    if (def.hp <= 0) handleUnitDeath(state, b, def, att.name);
    return { damage: dmg, hit: true };
  }

  function basicAttack(state, b, att, targetRef, label, extraPhase, extraKind, coef) {
    var def = aliveView(state, b, targetRef);
    if (!def) {
      var alt = att.type === 'enemy' ? firstPlayerSideRef(state, b, att) : firstEnemyRef(b, null);
      if (!alt) return;
      targetRef = alt;
      def = aliveView(state, b, targetRef);
    }
    if (!def) return;
    var weapon = att.type === 'player' ? weaponInfo(state) : null;
    var phase = extraPhase || (weapon ? weapon.phase : att.phase);
    var kind = extraKind || (weapon ? weapon.kind : (att.data.kind || 'phy'));
    var cfg = { label: label || '普攻', phase: phase, kind: kind, coef: coef || 1, isBasic: !coef };
    dealDamage(state, b, att, def, cfg);

    if (att.type === 'player' && state.profId === 'swordsman' && def.hp >= 0) {
      var swordTarget = aliveView(state, b, def.ref);
      if (swordTarget && Math.random() < 0.18) {
        addLog(state, '【剑心通灵】触发：剑气去而复返，追加一击！', 'phase', phase, b.round, { kind: 'cast', attackerRef: 'player', skillName: '剑心通灵', skillType: 'damage', phase: phase, mini: true });
        dealDamage(state, b, att, swordTarget, { label: '剑气追击', phase: phase, kind: kind, coef: 0.45, isBasic: true });
      }
    }
  }

  function firstPlayerSideRef(state, b, att) {
    // 镇岳嘲讽优先
    var p = aliveView(state, b, 'player'), pet = aliveView(state, b, 'pet');
    var pool = [];
    if (p) pool.push('player');
    if (pet) pool.push('pet');
    if (!pool.length) return null;
    if (p && p.statuses.taunt && Math.random() < 0.7) return 'player';
    return pick(pool);
  }

  function executeSkill(state, b, caster, skill, targetUid) {
    var phase = skill.phase === 'self' ? (caster.type === 'player' ? mainPhase(state) : caster.phase) : skill.phase;
    if (!validPhase(phase)) phase = caster.phase;
    var level = caster.type === 'player' ? skill.level : Math.min(12, 1 + Math.floor(caster.level / 2));
    caster.mp = Math.max(0, caster.mp - skill.mp);
    setCooldown(caster, skill.id, skill.cd || 0, b.round);
    if (caster.type === 'pet') caster.data.lastSkillRound = b.round;
    addLog(state, caster.name + ' 运转真元，施展【' + skill.name + '】！', 'skill', phase, b.round, { kind: 'cast', attackerRef: caster.ref, skillId: skill.id, skillName: skill.name, skillType: skill.type, phase: phase });

    var sideIsPlayer = caster.type !== 'enemy';
    function targetPool() {
      if (sideIsPlayer) {
        var list = activeEnemies(b).map(function (e) { return e.uid; });
        var pref = firstEnemyRef(b, targetUid || b.targetUid);
        if (pref && list.indexOf(pref) !== -1) {
          // 优先攻击指定目标，其余目标给群攻使用
          return [pref].concat(list.filter(function (x) { return x !== pref; }));
        }
        return list;
      }
      var p = aliveView(state, b, 'player'), pt = aliveView(state, b, 'pet');
      var refs = [];
      if (p) refs.push('player');
      if (pt) refs.push('pet');
      return refs;
    }

    if (skill.type === 'buff') {
      (skill.buffs || []).forEach(function (bid) {
        addStatusObj(caster, bid, skill.buffsDuration || 3, 1, b.round);
      });
      var shieldAmt = Math.round(caster.maxHp * (skill.shield || 0) * (1 + (level - 1) * 0.04));
      if (shieldAmt > 0) caster.shield += shieldAmt;
      if (skill.mpRestore) caster.mp = Math.min(caster.maxMp, caster.mp + Math.round(caster.maxMp * skill.mpRestore));
      addLog(state, caster.name + ' 获得护体加持（护盾 ' + shieldAmt + '，持续增益）。', 'heal', phase, b.round, { kind: 'buff', targetRef: caster.ref, amount: shieldAmt, phase: phase });
      return;
    }

    if (skill.type === 'heal') {
      var bonus = caster.type === 'player' && state.sectId === 'wood' ? 1.15 : 1;
      if (caster.type === 'player' && state.profId === 'healer') bonus *= 1.28;
      var healAmt = caster.maxHp * (skill.heal || 0.25) + (caster.matk * 0.45) * bonus;
      healUnit(state, b, caster, healAmt, skill.name, phase);
      if (skill.shield) caster.shield += Math.round(caster.maxHp * skill.shield);
      if (skill.buffs) skill.buffs.forEach(function (bid) { addStatusObj(caster, bid, 3, 1, b.round); });
      if (skill.cleanse) cleanseUnit(state, b, caster, skill.cleanse);
      if (caster.type === 'player') {
        var petU = aliveView(state, b, 'pet');
        if (petU) healUnit(state, b, petU, healAmt * 0.55, '灵宠共享药力', phase);
      }
      return;
    }

    var pool = targetPool();
    if (!pool.length) return;
    var targets = skill.targetGroup === 'all' || skill.type === 'aoe' || skill.type === 'controlAoe' ? pool : [pool[0]];
    targets.forEach(function (tRef) {
      var t = aliveView(state, b, tRef);
      if (!t || t.hp <= 0) return;
      var cfg = { label: skill.name, phase: phase, kind: skill.kind || 'mag', coef: skill.coef || 1, skillLevel: level, pierce: skill.pierce || 0, critBonus: skill.critBonus || 0 };
      var result = dealDamage(state, b, caster, t, cfg);
      // 控制效果在伤害结算后判定，避免本招打出的伤害立刻震醒自己施加的昏睡/冰封
      var freshTarget = aliveView(state, b, tRef);
      if (freshTarget && freshTarget.hp > 0 && skill.status && result.hit) {
        tryApplyStatus(state, b, caster, freshTarget, skill.status, phase);
      }
    });

    if (skill.selfShield) caster.shield += Math.round(caster.maxHp * skill.selfShield);
    if (skill.selfBuff) addStatusObj(caster, skill.selfBuff, 3, 1, b.round);

    if (caster.type === 'player' && state.profId === 'swordsman' && skill.tags && skill.tags.indexOf('sword') !== -1) {
      var chaseT = firstEnemyRef(b, targetUid || b.targetUid);
      if (chaseT && Math.random() < 0.24) {
        addLog(state, '剑意连绵不绝，触发了破锋追击！', 'phase', phase);
        basicAttack(state, b, caster, chaseT, '破锋追击', phase, skill.kind || 'phy', 0.5);
      }
    }
  }

  function petAction(state, b) {
    if (!b.pet) return;
    var u = unitView(state, b, 'pet');
    if (!u || u.hp <= 0) return;
    var stance = b.petStance || 'skill';
    var tpl = D.PET_TEMPLATES[u.phase];
    var targetRef = firstEnemyRef(b, b.targetUid);
    if (!targetRef) return;

    if (stance === 'guard') {
      var playerU = unitView(state, b, 'player');
      if (tpl.skillType === 'heal' && playerU.hp < playerU.maxHp * 0.78 && (u.data.lastSkillRound !== b.round - 1)) {
        petSkill(state, b, u, tpl, targetRef);
        return;
      }
      var shieldGain = Math.round(playerU.maxHp * (0.09 + u.level * 0.002));
      playerU.shield += shieldGain;
      addLog(state, u.name + ' 守在你身前，为你加持了 ' + shieldGain + ' 点灵兽护盾。', 'heal', u.phase, b.round, { kind: 'buff', targetRef: 'player', amount: shieldGain, phase: u.phase });
      return;
    }

    var skillReady = (u.data.lastSkillRound === undefined || b.round - u.data.lastSkillRound >= 3);
    if (stance === 'skill' && skillReady) {
      petSkill(state, b, u, tpl, targetRef);
    } else {
      basicAttack(state, b, u, targetRef, '灵兽扑击');
    }
  }

  function petSkill(state, b, u, tpl, targetRef) {
    var fakeSkill = {
      id: tpl.skill, name: tpl.skill, phase: tpl.phase, kind: tpl.kind,
      type: tpl.skillType, mp: 0, cd: 0, coef: tpl.coef || 1, heal: tpl.heal || 0,
      status: tpl.status, targetGroup: tpl.skillType === 'aoe' ? 'all' : 'one'
    };
    if (tpl.skillType === 'heal') {
      var p = unitView(state, b, 'player');
      var amount = p.maxHp * tpl.heal + u.matk * 0.8;
      healUnit(state, b, p, amount, tpl.skill, tpl.phase);
      healUnit(state, b, u, u.maxHp * 0.15, '灵鹿自愈', tpl.phase);
      addLog(state, '灵兽神通【' + tpl.skill + '】生效（冷却 2 回合）。', 'info', tpl.phase);
    } else {
      executeSkill(state, b, u, fakeSkill, targetRef);
    }
    if (tpl.restoreMp) {
      var pl = unitView(state, b, 'player');
      var r = Math.round(pl.maxMp * tpl.restoreMp);
      pl.mp = Math.min(pl.maxMp, pl.mp + r);
      addLog(state, u.name + ' 牵引月华，为你回复了 ' + r + ' 点法力。', 'heal', '月');
    }
    if (tpl.ownerShield) {
      var pl2 = unitView(state, b, 'player');
      pl2.shield += Math.round(pl2.maxHp * tpl.ownerShield);
      addLog(state, u.name + ' 以厚土之力为你覆上一层护盾。', 'heal', '土');
    }
    u.data.lastSkillRound = b.round;
  }

  function chooseEnemyAction(state, b, e) {
    var u = unitView(state, b, e.uid);
    if (!u || u.hp <= 0) return;
    var targetRef = firstPlayerSideRef(state, b, u);
    if (!targetRef) return;

    var hun = hasStatus(u, 'hun') && Math.random() < 0.5;
    if (hun) {
      var allies = activeEnemies(b).filter(function (x) { return x.uid !== e.uid; }).map(function (x) { return x.uid; });
      allies.push('self_' + e.uid);
      var pickRef = pick(allies);
      addLog(state, u.name + ' 受到迷魂影响，敌我不分，调转兵刃！', 'control', '土');
      if (pickRef.indexOf('self_') === 0) basicAttack(state, b, u, e.uid, '迷魂自伤', u.phase, u.kind, 0.8);
      else basicAttack(state, b, u, pickRef, '迷魂误伤', u.phase, u.kind, 0.85);
      return;
    }

    var hpRatio = u.hp / u.maxHp;
    var ai = u.data.ai || 'rage';
    var pTarget = unitView(state, b, targetRef);
    var phase = u.phase;

    // 怪物主动技能按 AI 风格选择，频率适中并带冷却
    if (hpRatio < 0.32 && (ai === 'bossPoison' || ai === 'bossMoon') && cdRemaining(u, 'healSelf') === 0) {
      healUnit(state, b, u, u.maxHp * 0.12, '妖元自愈', phase);
      setCooldown(u, 'healSelf', 4, b.round);
      return;
    }

    var controlStatus = D.PHASES[phase].status;
    var alreadyControlled = hasStatus(pTarget, controlStatus);
    var canControl = !alreadyControlled && cdRemaining(u, 'enemyControl') === 0;

    if (ai === 'seal' || ai === 'bossSeal') {
      if (canControl && Math.random() < 0.42) { enemyCastControl(state, b, u, pTarget, '锁脉咒', 0.46, 2); return; }
      if (Math.random() < 0.35) { enemyCastDamage(state, b, u, pTarget, '庚金剑气', 'mag', 1.35); return; }
    } else if (ai === 'poison' || ai === 'bossPoison') {
      if (canControl && Math.random() < 0.44) { enemyCastControl(state, b, u, pTarget, '蚀骨妖雾', 0.55, 3); return; }
      if (Math.random() < 0.32) { enemyCastAoe(state, b, u, '毒藤蔓延', 0.72, { id: 'du', chance: 0.26, turns: 3 }); return; }
    } else if (ai === 'ice' || ai === 'bossIce') {
      if (canControl && Math.random() < 0.36) { enemyCastControl(state, b, u, pTarget, '玄冰冻气', 0.42, 1); return; }
      if (Math.random() < 0.35) { enemyCastAoe(state, b, u, '寒潮涌动', 0.78, { id: 'bing', chance: 0.16, turns: 1 }); return; }
    } else if (ai === 'fire' || ai === 'bossFire') {
      if (canControl && ai === 'bossFire' && Math.random() < 0.30) { enemyCastControl(state, b, u, pTarget, '红莲妖梦', 0.52, 2); return; }
      if (Math.random() < 0.40) { enemyCastAoe(state, b, u, '赤焰燎原', 0.84, { id: 'burn', chance: 0.38, turns: 3 }); return; }
    } else if (ai === 'confuse' || ai === 'bossConfuse') {
      if (canControl && Math.random() < 0.40) { enemyCastControl(state, b, u, pTarget, '震魂魔音', 0.48, 2); return; }
      if (Math.random() < 0.30) { enemyCastAoe(state, b, u, '裂地重击', 0.88, null); return; }
    } else if (ai === 'drain' || ai === 'bossMoon') {
      if (canControl && Math.random() < 0.40) { enemyCastControl(state, b, u, pTarget, '太阴蚀灵咒', 0.56, 3); return; }
      if (Math.random() < 0.32) { enemyCastAoe(state, b, u, '阴月寒潮', 0.78, null); return; }
    } else if (ai === 'sun' || ai === 'bossSun') {
      if (canControl && Math.random() < 0.40) { enemyCastControl(state, b, u, pTarget, '金乌耀目', 0.52, 2); return; }
      if (Math.random() < 0.36) { enemyCastDamage(state, b, u, pTarget, '阳炎贯日', 'mag', 1.45); return; }
    } else if (ai === 'bossChaos') {
      if (Math.random() < 0.42) {
        var chaoticPhase = pick(PHASES);
        u.data.phase = chaoticPhase;
        u.phase = chaoticPhase;
        enemyCastAoe(state, b, u, '七相逆流', 0.95, { id: D.PHASES[chaoticPhase].status, chance: 0.28, turns: 2 }, chaoticPhase);
        return;
      }
    }

    if (cdRemaining(u, 'enemyHeavy') === 0 && Math.random() < (u.data.boss ? 0.35 : 0.22)) {
      enemyCastDamage(state, b, u, pTarget, phase + '相妖术', u.data.kind || 'phy', u.data.boss ? 1.45 : 1.3);
      setCooldown(u, 'enemyHeavy', 2, b.round);
    } else {
      basicAttack(state, b, u, targetRef, '妖物攻击');
    }
  }

  function enemyCastDamage(state, b, u, target, label, kind, coef) {
    dealDamage(state, b, u, target, { label: label, phase: u.phase, kind: kind || u.data.kind || 'mag', coef: coef || 1.3 });
  }

  function enemyCastAoe(state, b, u, label, coef, statusSpec, phaseOverride) {
    addLog(state, u.name + ' 施展【' + label + '】，妖风席卷全场！', 'skill', phaseOverride || u.phase, b.round, { kind: 'cast', attackerRef: u.ref, skillName: label, skillType: 'aoe', phase: phaseOverride || u.phase });
    var refs = [];
    if (aliveView(state, b, 'player')) refs.push('player');
    if (aliveView(state, b, 'pet')) refs.push('pet');
    refs.forEach(function (ref) {
      var t = aliveView(state, b, ref);
      if (!t) return;
      var r = dealDamage(state, b, u, t, { label: label, phase: phaseOverride || u.phase, kind: u.data.kind || 'mag', coef: coef * 1.24 });
      var nt = aliveView(state, b, ref);
      if (nt && r.hit && statusSpec && Math.random() < statusSpec.chance * 0.65) {
        applyDirectStatus(state, b, nt, statusSpec.id, statusSpec.turns, 1);
      }
    });
  }

  function enemyCastControl(state, b, u, target, label, chance, turns) {
    var t = aliveView(state, b, target.ref);
    if (!t) return;
    setCooldown(u, 'enemyControl', 2, b.round);
    addLog(state, u.name + ' 念动诡诀，祭出【' + label + '】！', 'skill', u.phase, b.round, { kind: 'cast', attackerRef: u.ref, skillName: label, skillType: 'control', phase: u.phase });
    var st = D.PHASES[u.phase].status;
    var r = dealDamage(state, b, u, t, { label: label, phase: u.phase, kind: u.data.kind || 'mag', coef: 0.72 });
    var nt = aliveView(state, b, t.ref);
    if (nt && r.hit) tryApplyStatus(state, b, u, nt, { id: st, chance: chance, turns: turns }, u.phase);
  }

  function processPlayerAction(state, b, action, ref) {
    var u = unitView(state, b, ref || 'player');
    if (!u || u.hp <= 0) return;

    if (hasStatus(u, 'bing')) {
      addLog(state, u.name + ' 被寒冰封住，无法动弹！', 'control', '水');
      return;
    }
    if (hasStatus(u, 'sleep')) {
      addLog(state, u.name + ' 正在昏睡，未能醒来行动。', 'control', '火');
      return;
    }

    var redirectedToAlly = false;
    if (hasStatus(u, 'hun') && action.type !== 'item' && action.type !== 'defend' && action.type !== 'wait' && action.type !== 'escape') {
      if (Math.random() < 0.5) {
        redirectedToAlly = true;
        addLog(state, '你心旌摇曳、神智迷乱，招式竟失去了准头！', 'control', '土');
      }
    }

    var friendlyTarget = 'pet';
    if (!aliveView(state, b, 'pet')) friendlyTarget = 'player';
    var targetUid = action.targetUid || b.targetUid;

    if (action.type === 'skill') {
      var sk = findSkill(state, action.id);
      if (!sk || !sk.unlocked || cdRemaining(u, sk.id) > 0 || u.mp < sk.mp || hasStatus(u, 'feng')) {
        addLog(state, '功法受阻（可能被封窍、冷却未好或法力不足），你改为挥刃直击。', 'muted', weaponInfo(state).phase);
        basicAttack(state, b, u, redirectedToAlly ? friendlyTarget : targetUid, '应急普攻');
        return;
      }
      var runSk = sk;
      if (redirectedToAlly && (sk.type === 'damage' || sk.type === 'ultimate')) {
        runSk = Object.assign({}, sk, { type: 'damage', targetGroup: 'one' });
        basicAttack(state, b, u, friendlyTarget, sk.name + '（失手误击）', resolveSkillPhase(sk, state), sk.kind);
        return;
      }
      executeSkill(state, b, u, runSk, targetUid);
      return;
    }

    if (action.type === 'basic') {
      basicAttack(state, b, u, redirectedToAlly ? friendlyTarget : targetUid, '普通攻击');
      return;
    }

    if (action.type === 'item') {
      useBattleItem(state, b, action.id);
      return;
    }

    if (action.type === 'capture') {
      attemptCapture(state, b, action.targetUid || targetUid);
      return;
    }

    if (action.type === 'escape') {
      var chance = b.mode === 'boss' || b.mode === 'tower' ? 0.28 : 0.72;
      chance += clamp((u.spd - avgEnemySpeed(b)) * 0.004, -0.2, 0.2);
      if (Math.random() < chance) {
        addLog(state, '你脚踏七星步法，化作一道遁光脱离战局。', 'info', u.phase);
        b.ended = true; b.result = 'escaped';
      } else {
        addLog(state, '去路被妖物封死，逃跑失败！', 'danger');
      }
      return;
    }

    // defend / wait
    u.defending = true;
    var rec = Math.round(u.maxMp * 0.08) + 8;
    u.mp = Math.min(u.maxMp, u.mp + rec);
    u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.03));
    addLog(state, u.name + ' 凝神守御，本回合受到的直接伤害降低 40%，并回复了 ' + rec + ' 点法力。', 'heal', u.phase);
  }

  function avgEnemySpeed(b) {
    var list = activeEnemies(b);
    if (!list.length) return 0;
    return list.reduce(function (a, e) { return a + e.spd; }, 0) / list.length;
  }

  function useBattleItem(state, b, key) {
    var count = state.consumables[key] || 0;
    if (count <= 0) {
      addLog(state, '行囊中没有这个道具了！', 'muted');
      return false;
    }
    var p = unitView(state, b, 'player');
    if (key === 'revivePet') {
      var pet = b.pet;
      if (!pet) { addLog(state, '你尚未携带出战灵宠。', 'muted'); return false; }
      if (pet.hp > 0) { addLog(state, '灵宠仍在场上，无需回魂。', 'muted'); return false; }
      state.consumables[key] -= 1;
      pet.hp = Math.round(pet.maxHp * 0.5);
      pet.statuses = {};
      addLog(state, '回魂丹化作金光，灵宠【' + pet.name + '】重返战场！', 'heal', '日', b.round, { kind: 'buff', targetRef: 'pet', amount: pet.hp, phase: '日' });
      return true;
    }
    if (key === 'fireBomb') {
      var tRef = firstEnemyRef(b, b.targetUid);
      var target = tRef ? aliveView(state, b, tRef) : null;
      if (!target) return false;
      state.consumables[key] -= 1;
      var r = dealDamage(state, b, p, target, { label: '爆炎符', phase: '火', kind: 'mag', coef: 1.45, skillLevel: state.level });
      var nt = aliveView(state, b, tRef);
      if (nt && r.hit) tryApplyStatus(state, b, p, nt, { id: 'burn', chance: 0.85, turns: 3 }, '火');
      return true;
    }
    state.consumables[key] -= 1;
    if (key === 'heal') healUnit(state, b, p, p.maxHp * 0.38 + 40, '金疮药', '木');
    else if (key === 'mana') {
      var gain = Math.round(p.maxMp * 0.45);
      p.mp = Math.min(p.maxMp, p.mp + gain);
      addLog(state, '服下聚灵散，你恢复了 ' + gain + ' 点法力。', 'heal', '水');
    } else if (key === 'cure') {
      var removed = cleanseUnit(state, b, p, 99);
      if (!removed) addLog(state, '清心符灵光一闪，你心神澄澈（当前无负面状态）。', 'info', '月');
    }
    return true;
  }

  function attemptCapture(state, b, enemyUid) {
    if ((state.consumables.rope || 0) <= 0) {
      addLog(state, '没有缚灵索了，无法结契！', 'muted');
      return;
    }
    var e = b.enemies.filter(function (en) { return en.uid === enemyUid && !en.dead && !en.captured; })[0] || activeEnemies(b)[0];
    if (!e) return;
    state.consumables.rope -= 1;
    if (e.boss || e.rank === '首领') {
      addLog(state, '首领妖气磅礴，缚灵索刚靠近便被震碎！首领不可捕捉。', 'danger', '金');
      return;
    }
    var fateBonus = state.fateId === 'lingchong' ? 0.15 : 0;
    var hpMissing = 1 - e.hp / e.maxHp;
    var chance = clamp(0.28 + hpMissing * 0.55 - (e.rank === '精英' ? 0.10 : 0) + fateBonus, 0.1, 0.92);
    addLog(state, '你抛出【缚灵索】，金索化作流光缠向 ' + e.name + '（成算 ' + Math.round(chance * 100) + '%）……', 'skill', '金');
    if (Math.random() <= chance) {
      e.captured = true;
      e.hp = Math.max(1, e.hp);
      state.stats.captures += 1;
      if (state.pets.length >= 14) {
        state.consumables.petExp = (state.consumables.petExp || 0) + 2;
        addLog(state, '灵宠栏已满（14只），捕获的灵怪化作两枚灵兽丹。', 'reward', e.phase);
      } else {
        var newPet = createPet(e.phase, Math.max(1, e.level - 1));
        state.pets.push(newPet);
        addLog(state, '结契成功！【' + e.phase + '相 · ' + newPet.name + '】（Lv.' + newPet.level + '）已成为你的灵宠，可在灵宠页更换出战。', 'reward', e.phase);
        recordChronicle(state, '在 ' + b.regionName + ' 收服了灵宠「' + newPet.name + '」。');
      }
    } else {
      addLog(state, e.name + ' 奋力挣扎，挣脱了缚灵索！', 'muted', e.phase);
    }
  }

  function startBattle(state, opts) {
    opts = opts || {};
    if (state.battle && !state.battle.ended) return { ok: false, msg: '当前仍在战斗中' };
    var mode = opts.mode || 'normal';
    var region = getRegion(opts.regionId || state.regionId);
    if (mode !== 'tower' && state.level < region.unlock) return { ok: false, msg: '需要人物达到 ' + region.unlock + ' 级方可进入此地' };
    state.regionId = region.id;

    var floor = opts.floor || state.towerFloor || 1;
    var bPhase = region.phase, bName = region.name;
    if (mode === 'tower') {
      var order = ['日', '月', '金', '木', '水', '火', '土'];
      bPhase = order[(floor - 1) % 7];
      bName = '镇妖塔 · 第 ' + floor + ' 层';
    }

    var enemies = [];
    var regionMaxLv = region.maxLevel || (region.minLevel + 5);
    var baseLv = clamp(state.level, region.minLevel, Math.max(region.minLevel + 3, state.level + 1));
    if (mode === 'normal') {
      var count = state.level < 4 ? (Math.random() < 0.35 ? 2 : 1) : (Math.random() < 0.45 ? 2 : (Math.random() < 0.22 ? 3 : 1));
      for (var i = 0; i < count; i++) enemies.push(makeEnemy(pick(region.pool), randInt(Math.max(region.minLevel, baseLv - 1), Math.max(region.minLevel, Math.min(regionMaxLv, baseLv + 2))), '普通', {}));
    } else if (mode === 'elite') {
      enemies.push(makeEnemy(pick(region.pool), Math.max(region.minLevel, baseLv), '精英', {}));
      if (state.level >= 4) enemies.push(makeEnemy(pick(region.pool), Math.max(1, baseLv - 1), '普通', {}));
    } else if (mode === 'boss') {
      var bl = Math.max(region.minLevel + 2, state.level);
      enemies.push(makeEnemy(region.boss, bl, '首领', {}));
      if (state.level >= 6) {
        enemies.push(makeEnemy(region.pool[0], Math.max(1, bl - 1), '普通', {}));
        enemies.push(makeEnemy(region.pool[1 % region.pool.length], Math.max(1, bl - 1), '普通', {}));
      }
    } else if (mode === 'tower') {
      var tl = Math.max(1, Math.round(state.level + (floor - 1) * 0.55));
      var isBossFloor = floor % 5 === 0;
      var scale = { hpScale: 1 + (floor - 1) * 0.045, atkScale: 1 + (floor - 1) * 0.025, defScale: 1 + (floor - 1) * 0.03 };
      if (isBossFloor) {
        enemies.push(makeEnemy(region.boss, tl, '首领', scale));
        enemies.push(makeEnemy(pick(region.pool), Math.max(1, tl - 1), '普通', scale));
      } else {
        var n = floor < 3 ? 1 : (floor < 9 ? 2 : 3);
        for (var j = 0; j < n; j++) enemies.push(makeEnemy(pick(region.pool), tl, '普通', scale));
      }
      // 镇妖塔层相性赋予首只怪物对应灵相威压：部分小怪换成塔层主相模板池中的同相怪
      enemies.forEach(function (e, idx) {
        if (mode === 'tower' && idx === 0 && !e.boss && e.phase !== bPhase) {
          // 保留区域怪物原形，但环境相位独立结算
        }
      });
    }

    var st = calcStats(state);
    var petInst = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0] || null;
    var bPet = null;
    if (petInst) {
      var pst = getPetStats(petInst);
      if (!petInst.hp || petInst.hp <= 0) petInst.hp = Math.round(pst.maxHp * 0.4);
      bPet = { name: petInst.name, hp: Math.min(pst.maxHp, petInst.hp), maxHp: pst.maxHp, mp: pst.maxMp, maxMp: pst.maxMp, shield: 0, statuses: {}, cds: {}, defending: false, lastSkillRound: undefined };
    }

    var b = {
      mode: mode, regionId: region.id, regionName: bName, regionPhase: bPhase, floor: mode === 'tower' ? floor : 0,
      round: 1, targetUid: enemies[0] ? enemies[0].uid : null,
      enemies: enemies, player: { hp: clamp(state.hp || st.maxHp, 1, st.maxHp), mp: clamp(state.mp !== undefined ? state.mp : st.maxMp, 0, st.maxMp), shield: 0, statuses: {}, cds: {}, defending: false },
      pet: bPet, petStance: 'skill', logCountAtStart: state.logs.length,
      ended: false, result: null, rewardSummary: null, _collecting: false, _events: [], fireCritDone: false
    };
    state.battle = b;
    state.stats.battles += 1;

    enemies.forEach(function (e) {
      if (!state.codexMonsters[e.templateId]) state.codexMonsters[e.templateId] = { name: e.name, phase: e.phase, boss: e.boss };
    });

    if (state.profId === 'healer') {
      b.player.shield += Math.round(st.maxHp * 0.10);
      if (b.pet) b.pet.shield += Math.round(b.pet.maxHp * 0.10);
    }
    if (state.nextBattleBuff && state.nextBattleBuff.type === 'spring') {
      b.player.shield += Math.round(st.maxHp * 0.18);
      addStatusObj(b.player, 'atkUp', 3, 1, 0);
      addStatusObj(b.player, 'matkUp', 3, 1, 0);
      state.nextBattleBuff = null;
      addLog(state, '灵泉余韵在你体内流转：开局获得厚盾与灵力加持！', 'reward', '水');
    }
    if (state.nextBattleBuff && state.nextBattleBuff.type === 'companion') {
      var cb = state.nextBattleBuff;
      b.player.shield += Math.round(st.maxHp * 0.14);
      if (b.pet) b.pet.shield += Math.round(b.pet.maxHp * 0.12);
      addStatusObj(b.player, 'atkUp', 3, 1, 0);
      addStatusObj(b.player, 'matkUp', 3, 1, 0);
      state.nextBattleBuff = null;
      addLog(state, '道友「' + (cb.npcName || '同行修士') + '」与你并肩而立，为你们布下护身罡气并增益攻势！', 'reward', cb.phase || bPhase);
    }

    var names = enemies.map(function (e) { return '【' + e.phase + '·' + e.name + '】'; }).join('、');
    addLog(state, '—— 第 1 回合 · 遭遇战 —— 你在 ' + bName + '（地脉主相：' + bPhase + '）遭遇 ' + names + '。', 'system', bPhase);
    return { ok: true, msg: '进入战斗' };
  }

  function grantExp(state, amount) {
    state.exp += Math.round(amount);
    var ups = 0;
    while (state.exp >= expNext(state.level)) {
      state.exp -= expNext(state.level);
      state.level += 1;
      state.statPoints += 5;
      state.phasePool += 1;
      var fateBonus = state.fateId === 'daogu' ? 2 : 0;
      state.dao += 3 + fateBonus;
      ups++;
    }
    if (ups) {
      var st = calcStats(state);
      state.hp = Math.min(st.maxHp, state.hp + Math.round(st.maxHp * 0.35));
      state.mp = Math.min(st.maxMp, state.mp + Math.round(st.maxMp * 0.4));
      addLog(state, '金光灌顶！你突破至 Lv.' + state.level + '，获得属性点×5、相性点×1，道行精进！', 'reward', mainPhase(state));
    }
    return ups;
  }

  function lootDropChance(b) {
    if (b.mode === 'boss') return 1.5;
    if (b.mode === 'elite') return 1.05;
    if (b.mode === 'tower') return 0.85;
    return 0.48;
  }

  function finishVictory(state, b) {
    if (b.ended) return;
    b.ended = true; b.result = 'victory';
    var aliveUncaptured = b.enemies.filter(function (e) { return e.dead; });
    var captured = b.enemies.filter(function (e) { return e.captured; });
    var exp = aliveUncaptured.reduce(function (a, e) { return a + e.expValue; }, 0) + captured.reduce(function (a, e) { return a + Math.round(e.expValue * 0.5); }, 0);
    var gold = aliveUncaptured.reduce(function (a, e) { return a + e.goldValue; }, 0);
    var pot = aliveUncaptured.reduce(function (a, e) { return a + e.potentialValue; }, 0);
    var dao = aliveUncaptured.reduce(function (a, e) { return a + e.daoValue; }, 0);

    if (b.mode === 'elite') { gold = Math.round(gold * 1.2); pot = Math.round(pot * 1.2); }
    if (b.mode === 'boss') state.stats.bossKills += 1;
    if (b.mode === 'tower') {
      state.towerFloor = Math.max(state.towerFloor, b.floor + 1);
      state.maxTower = Math.max(state.maxTower || 0, b.floor);
      exp = Math.round(exp * 1.35); gold = Math.round(gold * 1.6); dao += 5 + b.floor * 1.5;
    }
    dao = Math.max(1, Math.round(dao));
    state.gold += gold;
    state.potential += pot;
    state.dao += dao;
    state.stats.wins += 1;

    // 结算前先把战斗中的血蓝写回，突破奖励再叠加回血
    state.hp = b.player.hp; state.mp = b.player.mp;
    var ups = grantExp(state, exp);
    var activePet = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0];
    var petUps = 0;
    if (activePet && b.pet) {
      petUps = grantPetExp(activePet, Math.round(exp * 0.85));
      var pst = getPetStats(activePet);
      if (b.pet.hp <= 0) b.pet.hp = Math.round(pst.maxHp * 0.3);
      b.pet.hp = Math.min(pst.maxHp, b.pet.hp + Math.round(pst.maxHp * 0.18));
      activePet.hp = b.pet.hp;
    }
    var stAfter = calcStats(state);
    state.hp = Math.min(stAfter.maxHp, state.hp + Math.round(stAfter.maxHp * 0.12));
    state.mp = Math.min(stAfter.maxMp, state.mp + Math.round(stAfter.maxMp * 0.14));
    b.player.hp = state.hp; b.player.mp = state.mp;

    var drops = [];
    var chance = lootDropChance(b);
    var guarantee = Math.floor(chance);
    var rolls = guarantee + (Math.random() < (chance - guarantee) ? 1 : 0);
    var weights = b.mode === 'boss' ? [0, 18, 44, 30, 8] : b.mode === 'elite' ? [8, 38, 38, 14, 2] : b.mode === 'tower' ? [6, 30, 40, 20, 4] : [55, 30, 12, 2.8, 0.2];
    for (var i = 0; i < rolls; i++) {
      var phases = b.enemies.map(function (e) { return e.phase; });
      var ph = Math.random() < 0.65 ? pick(phases) : pick(PHASES);
      var lv = Math.max(1, Math.round(b.enemies.reduce(function (a, e) { return a + e.level; }, 0) / Math.max(1, b.enemies.length)));
      var item = generateItem({ level: lv, phase: ph, rarity: weightedRarity(weights) });
      recordItemCodex(state, item);
      if (state.bag.length >= 80) {
        var val = itemSellPrice(item);
        state.gold += val;
        drops.push('背包已满，【' + item.name + '】折算为 ' + val + ' 灵石');
      } else {
        state.bag.push(item);
        drops.push('【' + D.RARITIES[item.rarity].name + '·' + item.phase + '相】' + item.name);
      }
    }

    b.rewardSummary = { exp: exp, gold: gold, potential: pot, dao: dao, drops: drops, levelUps: ups, petUps: petUps };
    addLog(state, '—— 战斗胜利！—— 获得经验 ' + exp + '、灵石 ' + gold + '、潜能 ' + pot + '、道行 +' + dao + ' 年。' + (drops.length ? ' 掉落：' + drops.join('、') : ''), 'reward', b.regionPhase);
    checkTitles(state);
  }

  function finishDefeat(state, b) {
    if (b.ended) return;
    b.ended = true; b.result = 'defeat';
    var loss = Math.min(state.gold, Math.max(20, Math.round(state.gold * 0.08)));
    state.gold -= loss;
    var st = calcStats(state);
    state.hp = Math.round(st.maxHp * 0.5);
    state.mp = Math.round(st.maxMp * 0.5);
    if (b.pet) b.pet.hp = 0;
    var activePet = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0];
    if (activePet) activePet.hp = 0;
    b.rewardSummary = { loss: loss };
    addLog(state, '—— 你败下阵来 —— 一位游方老道人将你救回青牛镇，遗失了 ' + loss + ' 灵石。回城调息或服用金疮药即可恢复。', 'danger', mainPhase(state));
    recordChronicle(state, '在 ' + b.regionName + ' 历练失利，幸得游方道人相救。');
  }

  function syncBattleOut(state, b) {
    if (b.pet) {
      var activePet = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0];
      if (activePet) activePet.hp = b.pet.hp;
    }
  }

  function decrementCooldowns(unitData, round) {
    Object.keys(unitData.cds || {}).forEach(function (k) {
      var c = unitData.cds[k];
      if (c && c.usedRound < round) {
        c.left -= 1;
        if (c.left <= 0) delete unitData.cds[k];
      }
    });
  }

  function performAction(state, action) {
    var b = state.battle;
    if (!b || b.ended) return { ok: false, msg: '当前没有进行中的战斗', events: [] };
    action = action || { type: 'basic' };
    b._collecting = true; b._events = [];

    var order = [];
    if (unitView(state, b, 'player').hp > 0) order.push('player');
    if (aliveView(state, b, 'pet')) order.push('pet');
    activeEnemies(b).forEach(function (e) { order.push(e.uid); });
    order.sort(function (a, c) {
      var ua = unitView(state, b, a), uc = unitView(state, b, c);
      return (uc.spdBase * rand(0.94, 1.06)) - (ua.spdBase * rand(0.94, 1.06));
    });

    addLog(state, '—— 第 ' + b.round + ' 回合 ——', 'round', b.regionPhase);

    for (var i = 0; i < order.length; i++) {
      if (b.ended) break;
      var ref = order[i];
      var uStart = startUnitTurn(state, b, ref);
      if (!uStart || uStart.hp <= 0) {
        if (!activeEnemies(b).length) { finishVictory(state, b); break; }
        if (unitView(state, b, 'player').hp <= 0) { finishDefeat(state, b); break; }
        continue;
      }
      if (state.battle.result === 'defeat') break;

      var actedUnit = unitView(state, b, ref);
      if (!actedUnit || actedUnit.hp <= 0) continue;
      var skipped = false;
      if (hasStatus(actedUnit, 'bing')) {
        addLog(state, actedUnit.name + ' 被玄冰封冻，本回合无法行动。', 'control', '水');
        skipped = true;
      } else if (hasStatus(actedUnit, 'sleep')) {
        addLog(state, actedUnit.name + ' 酣睡未醒，本回合无法行动。', 'control', '火');
        skipped = true;
      }

      if (!skipped) {
        if (ref === 'player') {
          processPlayerAction(state, b, action, ref);
        } else if (ref === 'pet') {
          if (hasStatus(actedUnit, 'hun') && Math.random() < 0.45) {
            addLog(state, '灵宠 ' + actedUnit.name + ' 神志混乱，误撞了主人！', 'control', '土');
            basicAttack(state, b, actedUnit, 'player', '迷魂误撞', actedUnit.phase, 'phy', 0.55);
          } else {
            petAction(state, b);
          }
        } else {
          chooseEnemyAction(state, b, actedUnit.data);
        }
      }
      var post = unitView(state, b, ref);
      endUnitTurn(state, b, post);

      if (b.result === 'escaped') break;
      if (!activeEnemies(b).length) { finishVictory(state, b); break; }
      var pu = unitView(state, b, 'player');
      if (!pu || pu.hp <= 0) { finishDefeat(state, b); break; }
    }

    if (!b.ended) {
      var pAfter = unitView(state, b, 'player');
      var mpRegen = Math.round(pAfter.maxMp * (state.sectId === 'moon' ? 0.075 : 0.028)) + 5;
      pAfter.mp = Math.min(pAfter.maxMp, pAfter.mp + mpRegen);
      if (state.sectId === 'wood' && pAfter.hp > 0) pAfter.hp = Math.min(pAfter.maxHp, pAfter.hp + Math.round(pAfter.maxHp * 0.025));
      decrementCooldowns(b.player, b.round);
      b.enemies.forEach(function (e) { decrementCooldowns(e, b.round); });
      b.player.defending = false;
      if (b.pet) b.pet.defending = false;
      b.enemies.forEach(function (e) { e.defending = false; });

      if (b.round === 25) addLog(state, '【天地灵气枯竭】久战不决，所有妖物进入狂暴状态，伤害逐回合攀升！', 'danger', '火');
      b.round += 1;
    }

    state.hp = b.player.hp; state.mp = b.player.mp;
    syncBattleOut(state, b);
    var events = b._events.slice();
    b._collecting = false; b._events = [];
    return { ok: true, events: events, result: b.result, ended: b.ended };
  }

  function aiChooseAction(state) {
    var b = state.battle;
    if (!b || b.ended) return { type: 'basic' };
    var st = calcStats(state), p = b.player;
    var hpRatio = p.hp / st.maxHp, mpRatio = p.mp / st.maxMp;
    if (hpRatio < 0.42 && (state.consumables.heal || 0) > 0) return { type: 'item', id: 'heal' };
    var healSkill = findSkill(state, state.profId === 'healer' ? 'pro_heal_1' : (state.sectId === 'wood' ? 'wood4' : (state.sectId === 'moon' ? 'moon4' : null)));
    if (healSkill && healSkill.unlocked && cdRemaining({ cds: p.cds }, healSkill.id) === 0 && p.mp >= healSkill.mp && hpRatio < 0.62) {
      return { type: 'skill', id: healSkill.id };
    }
    var petDead = b.pet && b.pet.hp <= 0;
    if (petDead && (state.consumables.revivePet || 0) > 0) return { type: 'item', id: 'revivePet' };
    if ((p.statuses.feng || p.statuses.hun) && (state.consumables.cure || 0) > 0 && p.statuses.hun) return { type: 'item', id: 'cure' };

    // 优先压制尚未中控制的高威胁敌人
    var enemies = activeEnemies(b);
    if (enemies.length && b.round <= 2) {
      var controlSkill = getSkillDefs(state).filter(function (s) { return s.unlocked && (s.type === 'control') && cdRemaining({ cds: p.cds }, s.id) === 0 && p.mp >= s.mp; })[0];
      if (controlSkill && Math.random() < 0.65) return { type: 'skill', id: controlSkill.id, targetUid: enemies[0].uid };
    }
    if (mpRatio < 0.12) {
      if ((state.consumables.mana || 0) > 0 && mpRatio < 0.05) return { type: 'item', id: 'mana' };
      return { type: 'basic' };
    }
    var skills = getSkillDefs(state).filter(function (s) {
      return s.unlocked && s.type !== 'heal' && s.type !== 'buff' && cdRemaining({ cds: p.cds }, s.id) === 0 && p.mp >= s.mp;
    }).sort(function (a, c) {
      var ca = a.type === 'aoe' && enemies.length > 1 ? 1.3 : 1;
      var cc = c.type === 'aoe' && enemies.length > 1 ? 1.3 : 1;
      return (c.coef * cc) - (a.coef * ca);
    });
    if (skills.length) return { type: 'skill', id: skills[0].id, targetUid: firstEnemyRef(b, b.targetUid) };
    return { type: 'basic', targetUid: firstEnemyRef(b, b.targetUid) };
  }

  function questProgress(state, q) {
    var val = 0;
    if (q.metric === 'wins') val = state.stats.wins || 0;
    else if (q.metric === 'restraints') val = state.stats.restraints || 0;
    else if (q.metric === 'kills') val = state.stats.kills || 0;
    else if (q.metric === 'captures') val = state.stats.captures || 0;
    else if (q.metric === 'bossKills') val = state.stats.bossKills || 0;
    else if (q.metric === 'tower') val = state.maxTower || 0;
    else if (q.metric === 'petLevel5') val = state.pets.some(function (p) { return p.level >= 5; }) ? 1 : 0;
    else if (q.metric === 'enhance3') val = (state.stats.maxEnhance || 0) >= 3 ? 1 : 0;
    else if (q.metric === 'ascend') {
      var phases = {};
      state.pets.forEach(function (p) { phases[p.phase] = true; });
      val = state.level >= 25 && Object.keys(phases).length >= 4 ? 1 : 0;
    }
    return Math.min(q.target, val);
  }

  function claimQuest(state, qid) {
    var q = D.QUESTS.filter(function (x) { return x.id === qid; })[0];
    if (!q) return { ok: false, msg: '任务不存在' };
    if (state.questsClaimed.indexOf(qid) !== -1) return { ok: false, msg: '奖励已经领取' };
    if (questProgress(state, q) < q.target) return { ok: false, msg: '任务尚未完成' };
    var r = q.reward;
    if (r.gold) state.gold += r.gold;
    if (r.potential) state.potential += r.potential;
    if (r.dao) state.dao += r.dao;
    if (r.exp) { state.hp = calcStats(state).maxHp; grantExp(state, r.exp); }
    if (r.consumables) Object.keys(r.consumables).forEach(function (k) { state.consumables[k] = (state.consumables[k] || 0) + r.consumables[k]; });
    var gotItem = null;
    if (r.itemPhase) gotItem = generateItem({ level: state.level, phase: r.itemPhase, rarity: r.rarity || 2 });
    if (r.fixedItem) gotItem = createSpecialItem(r.fixedItem, state.level);
    if (gotItem) {
      recordItemCodex(state, gotItem);
      if (state.bag.length < 80) state.bag.push(gotItem);
      else { state.gold += itemSellPrice(gotItem); gotItem = null; }
    }
    state.questsClaimed.push(qid);
    addLog(state, '完成仙缘任务【' + q.name + '】，领取奖励：' + q.text + (gotItem ? '（获得 ' + gotItem.name + '）' : '') + '。', 'reward', mainPhase(state));
    recordChronicle(state, '达成仙缘「' + q.name + '」。');
    checkTitles(state);
    return { ok: true, msg: '已领取【' + q.name + '】奖励' };
  }

  function checkTitles(state) {
    var newly = [];
    D.TITLES.forEach(function (t) {
      if (state.unlockedTitles.indexOf(t.id) !== -1) return;
      var ok = false;
      if (t.check === 'slayer') ok = (state.stats.kills || 0) >= 30;
      if (t.check === 'daoist') ok = state.dao >= 160;
      if (t.check === 'seven') ok = PHASES.reduce(function (a, p) { return a + (state.phasePoints[p] || 0); }, 0) >= 35;
      if (t.check === 'tower') ok = (state.maxTower || 0) >= 10;
      if (ok) {
        state.unlockedTitles.push(t.id);
        newly.push(t.name);
      }
    });
    if (newly.length) {
      addLog(state, '道号传扬！你解锁了新称号：【' + newly.join('、') + '】，可在角色页佩戴。', 'reward', mainPhase(state));
    }
    return newly;
  }

  function setTitle(state, titleId) {
    if (state.unlockedTitles.indexOf(titleId) === -1) return { ok: false, msg: '尚未解锁该称号' };
    state.title = titleId;
    var tObj = D.TITLES.filter(function (t) { return t.id === titleId; })[0];
    return { ok: true, msg: '已佩戴称号【' + (tObj ? tObj.name : titleId) + '】' };
  }

  function resolveEventChoice(state, eventId, effect) {
    var ev = D.EVENTS.filter(function (e) { return e.id === eventId; })[0];
    if (!ev) return { ok: false, msg: '奇遇已消散' };
    var msg = '';
    if (effect === 'meditate') {
      var d = randInt(5, 12), pot = randInt(28, 58);
      state.dao += d; state.potential += pot;
      msg = '你参透了碑中相性流转之妙，道行 +' + d + ' 年，潜能 +' + pot + '。';
    } else if (effect === 'bloodRubbing') {
      if (Math.random() < 0.66) {
        var it = generateItem({ level: state.level, rarity: weightedRarity([0, 25, 50, 22, 3]) });
        recordItemCodex(state, it);
        if (state.bag.length < 80) state.bag.push(it);
        else state.gold += itemSellPrice(it);
        msg = '精血引动古碑共鸣，你获得一件装备【' + it.name + '】！';
      } else {
        var st = calcStats(state), hurt = Math.round(st.maxHp * 0.25);
        state.hp = Math.max(1, state.hp - hurt);
        msg = '碑文反噬！你损失 ' + hurt + ' 点气血，只拓下几片残文（潜能 +20）。'; state.potential += 20;
      }
    } else if (effect === 'offer') {
      if (state.gold < 100) return { ok: false, msg: '灵石不足 100，无法供奉' };
      state.gold -= 100;
      state.consumables.cure = (state.consumables.cure || 0) + 2;
      var ap = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0];
      if (ap) grantPetExp(ap, 120);
      msg = '古碑回以温润清光：清心符×2，出战灵宠获得 120 经验。';
    } else if (effect === 'bathe') {
      state.nextBattleBuff = { type: 'spring' };
      var r = rest(state);
      msg = '灵泉洗尽铅华，你与灵宠气血法力全满，且下场战斗将获得灵泉祝福！';
    } else if (effect === 'sellWater') {
      var g = 240 + state.level * 22;
      state.gold += g;
      msg = '你将泉水卖给路过的丹师，换得 ' + g + ' 灵石。';
    } else if (effect === 'petSpring') {
      var pet = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0];
      if (!pet) return { ok: false, msg: '你没有随行灵宠' };
      var ups = grantPetExp(pet, 180);
      pet.hp = getPetStats(pet).maxHp;
      msg = pet.name + ' 饮下灵泉，获得 180 经验' + (ups ? '并提升了等级！' : '，状态焕然一新。');
    } else if (effect === 'buyMystery') {
      if (state.gold < 380) return { ok: false, msg: '灵石不足 380' };
      state.gold -= 380;
      var mit = generateItem({ level: Math.max(1, state.level + randInt(-1, 2)), rarity: weightedRarity([0, 20, 50, 25, 5]) });
      recordItemCodex(state, mit);
      if (state.bag.length < 80) state.bag.push(mit);
      else state.gold += itemSellPrice(mit);
      msg = '布包中霞光一闪！你得到了【' + D.RARITIES[mit.rarity].name + '·' + mit.phase + '相】' + mit.name + '！';
    } else if (effect === 'buyEgg') {
      if (state.gold < 300) return { ok: false, msg: '灵石不足 300' };
      state.gold -= 300;
      var np = createPet(pick(PHASES), Math.max(1, state.level - 2));
      if (state.pets.length < 14) {
        state.pets.push(np);
        msg = '蛋壳裂开，一只【' + np.phase + '相 · ' + np.name + '】（Lv.' + np.level + '）蹦了出来！';
      } else {
        state.consumables.petExp += 4;
        msg = '灵宠栏已满，灵宠蛋化作 4 枚灵兽丹。';
      }
    } else if (effect === 'chat') {
      state.dao += 2; state.potential += 15;
      msg = '商人告诉你附近妖物的弱点，你听得津津有味：道行 +2 年，潜能 +15。';
    } else {
      return { ok: false, msg: '未知的选择' };
    }
    addLog(state, '【奇遇 · ' + ev.title + '】' + msg, 'event', ev.phase);
    recordChronicle(state, '奇遇「' + ev.title + '」：' + msg);
    checkTitles(state);
    return { ok: true, msg: msg, event: ev };
  }

  function rollAdventure(state) {
    if (state.battle && !state.battle.ended) return { kind: 'busy' };
    var r = Math.random();
    if (r < 0.34) {
      var res = startBattle(state, { regionId: state.regionId, mode: Math.random() < 0.35 ? 'elite' : 'normal' });
      return { kind: 'battle', result: res };
    }
    if (r < 0.50) {
      var g = randInt(90, 180) + state.level * 18;
      state.gold += g;
      var key = pick(Object.keys(D.CONSUMABLES));
      state.consumables[key] = (state.consumables[key] || 0) + 1;
      addLog(state, '你在隐秘山洞里发现一只遗落的锦囊：灵石 +' + g + '，【' + D.CONSUMABLES[key].name + '】×1！', 'reward', getRegion(state.regionId).phase);
      return { kind: 'treasure', msg: '发现锦囊：灵石 +' + g + '，道具 +' + 1 };
    }
    var ev = pick(D.EVENTS);
    return { kind: 'event', event: ev };
  }

  function normalizeState(raw) {
    if (!raw || !raw.sectId || !raw.profId) return null;
    var sect = D.SECTS.filter(function (s) { return s.id === raw.sectId; })[0];
    var prof = D.PROFESSIONS.filter(function (p) { return p.id === raw.profId; })[0];
    if (!sect || !prof) return null;
    var base = createCharacter({ name: raw.name || '无名散修', sectId: sect.id, profId: prof.id, fateId: raw.fateId || 'daogu', autoAllocate: false });
    var merged = Object.assign(base, raw);
    merged.alloc = Object.assign({ con: 0, int: 0, str: 0, agi: 0 }, raw.alloc || {});
    merged.phasePoints = Object.assign(emptyPhaseMap(0), raw.phasePoints || {});
    merged.equip = Object.assign({ weapon: null, head: null, robe: null, pendant: null, boots: null }, raw.equip || {});
    merged.consumables = Object.assign(base.consumables, raw.consumables || {});
    merged.stats = Object.assign(base.stats, raw.stats || {});
    merged.bag = Array.isArray(raw.bag) ? raw.bag : [];
    merged.pets = Array.isArray(raw.pets) && raw.pets.length ? raw.pets : base.pets;
    merged.logs = Array.isArray(raw.logs) ? raw.logs.slice(-200) : [];
    if (!merged.pets.some(function (p) { return p.uid === merged.activePetUid; })) merged.activePetUid = merged.pets[0].uid;
    var st = calcStats(merged);
    merged.hp = clamp(typeof merged.hp === 'number' ? merged.hp : st.maxHp, 1, st.maxHp);
    merged.mp = clamp(typeof merged.mp === 'number' ? merged.mp : st.maxMp, 0, st.maxMp);
    return merged;
  }

  var Engine = {
    D: D,
    PHASES: PHASES,
    phaseRelation: phaseRelation,
    mainPhase: mainPhase,
    getSect: getSect,
    getProf: getProf,
    getRegion: getRegion,
    expNext: expNext,
    petExpNext: petExpNext,
    createCharacter: createCharacter,
    normalizeState: normalizeState,
    calcStats: calcStats,
    weaponInfo: weaponInfo,
    getSkillDefs: getSkillDefs,
    findSkill: findSkill,
    resolveSkillPhase: resolveSkillPhase,
    allocateStat: allocateStat,
    autoAllocateStats: autoAllocateStats,
    resetStats: resetStats,
    allocatePhase: allocatePhase,
    resetPhases: resetPhases,
    skillUpgradeCost: skillUpgradeCost,
    upgradeSkill: upgradeSkill,
    generateItem: generateItem,
    createSpecialItem: createSpecialItem,
    itemStats: itemStats,
    itemSellPrice: itemSellPrice,
    enhanceInfo: enhanceInfo,
    equipItem: equipItem,
    unequipItem: unequipItem,
    enhanceItem: enhanceItem,
    sellItem: sellItem,
    buyConsumable: buyConsumable,
    buyShopItem: buyShopItem,
    refreshShop: refreshShop,
    createPet: createPet,
    getPetStats: getPetStats,
    findPetTplById: findPetTplById,
    setActivePet: setActivePet,
    feedPet: feedPet,
    grantPetExp: grantPetExp,
    grantExp: grantExp,
    rest: rest,
    startBattle: startBattle,
    performAction: performAction,
    aiChooseAction: aiChooseAction,
    unitView: unitView,
    statusList: statusList,
    cdRemaining: cdRemaining,
    questProgress: questProgress,
    claimQuest: claimQuest,
    checkTitles: checkTitles,
    setTitle: setTitle,
    resolveEventChoice: resolveEventChoice,
    rollAdventure: rollAdventure,
    uid: uid,
    clone: clone,
    randInt: randInt,
    pick: pick
  };

  root.GameEngine = Engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
