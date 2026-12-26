/* 《七相仙录》江湖社交引擎：世界频道、道友（好友）、互动、交易行与珍宝阁。纯逻辑，可在浏览器与 Node 中运行 */
(function (root) {
  'use strict';

  var D = root.GAME_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);
  var E = root.GameEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  var PHASES = D.PHASE_ORDER;

  // ---------------- 静态素材 ----------------
  var SURNAMES = ['云', '顾', '沈', '陆', '苏', '叶', '萧', '楚', '谢', '温', '洛', '江', '秦', '白', '裴', '宋', '霍', '燕', '柳', '陶'];
  var GIVEN_NAMES = ['青崖', '长渊', '照野', '听澜', '知微', '怀瑾', '疏影', '寒山', '惊鸿', '望舒', '扶光', '漱玉', '枕流', '停云', '归鹤', '无咎', '守拙', '抱朴', '含章', '若水', '清晏', '怀霜', '霁明', '星阑', '照夜', '明河', '拂雪', '落霞', '孤舟', '问渠', '听雪', '南枝', '空青', '执衡', '含光', '紫芝', '鹿鸣', '雁回', '松风', '凌虚'];
  var TITLES_NPC = ['真人', '道人', '散人', '居士', '剑客', '仙子', '先生', '上人', '隐士', '客', '行者', '羽士', '术士'];
  var PERSONALITIES = [
    { id: 'chivalrous', name: '豪侠', desc: '重情重义，最爱兵刃，赠装备好感更高。', like: '装备', mult: { equip: 1.35, consumable: 1.0, gold: 1.0 } },
    { id: 'scholar', name: '儒雅', desc: '喜好丹青药道，偏爱丹药符箓。', like: '丹药', mult: { equip: 0.9, consumable: 1.35, gold: 1.05 } },
    { id: 'aloof', name: '清冷', desc: '不喜俗物，唯有灵石与珍宝能入眼。', like: '灵石', mult: { equip: 0.95, consumable: 0.9, gold: 1.4 } },
    { id: 'kind', name: '温良', desc: '待人和煦，任何心意都乐于收下。', like: '随心', mult: { equip: 1.15, consumable: 1.15, gold: 1.15 } },
    { id: 'proud', name: '傲骨', desc: '心高气傲，切磋取胜最能赢得敬重。', like: '切磋', mult: { equip: 1.0, consumable: 0.95, gold: 1.0 } },
    { id: 'merchant', name: '精明', desc: '常年混迹坊市，交易时格外爽快。', like: '交易', mult: { equip: 1.1, consumable: 1.0, gold: 1.2 } }
  ];
  var FAVOR_TIERS = [
    { min: 0, name: '初识', color: '#89939e' },
    { min: 20, name: '点头之交', color: '#62c28e' },
    { min: 40, name: '道友', color: '#5aa9e6' },
    { min: 60, name: '知己', color: '#b184f5' },
    { min: 80, name: '莫逆之交', color: '#f0a64b' }
  ];

  var WORLD_CHATTER = [
    '刚在{region}斩了一只{boss}，掉了件{rarity}装备，各位道友羡慕否？',
    '请问{boss}怎么打？我的{phase}相功法打它总是不疼不痒。',
    '出{rarity}【{item}】，要的私聊，只在交易行挂了一炷香。',
    '收一把{phase}相的兵刃，有的代价开。',
    '今日镇妖塔打到第{floor}层实在过不去了，求个思路。',
    '有没有人一起去{region}？缺个带清心符的。',
    '日相打月相到底是克制还是被克？每次都记混。',
    '求组{region}，来个能解封窍的。',
    '世界这么安静，是不是都去闭关了。',
    '谁有多余的缚灵索？我拿灵兽丹换。',
    '镇妖塔第{floor}层的守塔人太硬了，求个破法。',
    '道行{dao}年，打卡留念。',
    '今天{region}人真多，妖物都不够分了。',
    '有人卖灵宠蛋吗？想孵一只{phase}相的。',
    '闲来无事，吟一句：日月经天，江河行地。',
    '交易行里那件{rarity}【{item}】谁买的？值这个价吗？',
    '同{phase}相的道友举个手，看看咱们这一相有多少人。',
    '萌新求带，刚拜入{sect}，啥也不懂。',
    '刚才在{region}遇到奇遇，白得了几百灵石，运气不错。',
    '提醒各位：{boss}半血后会狂暴，记得留一手清心符。',
    '换购：用{rarity}换{rarity2}，有意私聊。',
    '功法升到{lv}重了，潜能花得心疼。',
    '谁懂寒冰状态怎么破？被冻得动不了。',
    '有没有人一起研究七相克制？我总觉得日月相冲那块有问题。',
    '刚在交易行淘到一件{rarity}【{item}】，捡漏了。',
    '哪位道友结伴去{region}？我可带清心符与回魂丹。'
  ];
  var WORLD_SYSTEM = [
    '【传檄】{name}在{region}击败了{boss}，威震一方！',
    '【传檄】{name}将{rarity}装备【{item}】挂上了交易行。',
    '【传檄】{name}通过了镇妖塔第{floor}层。',
    '【传檄】{name}在交易行购得一件{rarity}装备。',
    '【传檄】{name}与{name2}论道三日，结为道友。'
  ];
  var FRIEND_STATUS = [
    '正在{region}历练', '闭关参悟{phase}相功法', '在坊市闲逛', '炼丹中，勿扰',
    '挑战镇妖塔第{floor}层', '寻找灵宠蛋', '在茶楼听书', '打坐调息', '与人论道切磋', '采集灵草'
  ];
  var REPLIES = {
    greet: ['{name}道友，别来无恙。', '今日天气甚好，正想去{region}走走。', '哟，是{name}啊，近来修为可有精进？', '道友且坐，我刚炼完一炉丹。', '你来得正好，我最近对{phase}相功法有些心得。'],
    gift_equip: ['这件装备不错，正合我用，多谢！', '既然道友有心，那我就却之不恭了。', '好东西！改日我也送你一份回礼。'],
    gift_consumable: ['丹药符箓最是实用，多谢道友。', '这份心意我收下了，修行路上正需要。', '哈哈，有这个就能放心去{region}了。'],
    gift_gold: ['道友何必客气，那我就收下了。', '有灵石好办事，谢过。', '既然如此，恭敬不如从命。'],
    duel_win: ['承让承让，道友的{phase}相功法还需多练。', '胜负乃常事，改日再切磋。', '道友手下留情了，我赢得侥幸。'],
    duel_lose: ['好身手！我输了，心服口服。', '道友这一手{phase}相功法精妙，受教了。', '痛快！下次我一定赢回来。'],
    invite: ['既蒙相邀，这便与你同行一程。', '甚好，我正好也想去{region}。', '道友请先行，我随后便至。'],
    close: ['知己难求，这杯茶我请了。', '得遇道友，实乃平生之幸。', '往后但有所需，只管传音便是。']
  };

  // ---------------- 基础工具 ----------------
  function randInt(min, max) { return Math.floor(min + Math.random() * (max - min + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function chance(p) { return Math.random() < p; }
  function clampInt(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function uid(prefix) { return E ? E.uid(prefix) : (prefix + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36)); }

  function genNpcName() {
    var r = Math.random(), base;
    if (r < 0.48) base = pick(SURNAMES) + pick(GIVEN_NAMES);
    else if (r < 0.78) base = pick(SURNAMES) + pick(['小', '玄', '清', '紫', '青', '白', '赤', '凌']) + pick(['云', '风', '月', '霜', '雨', '雪', '鹤', '松', '渊', '羽', '溪', '岚']);
    else base = pick(['逍遥', '凌霄', '青冥', '赤松', '白云', '紫虚', '玄真', '丹霞', '太乙', '纯阳', '灵虚', '清虚', '冲虚', '紫阳']) + pick(TITLES_NPC);
    return base;
  }
  function persOf(npc) {
    for (var i = 0; i < PERSONALITIES.length; i++) if (PERSONALITIES[i].id === npc.personality) return PERSONALITIES[i];
    return PERSONALITIES[0];
  }
  function friendTier(favor) {
    var t = FAVOR_TIERS[0];
    for (var i = 0; i < FAVOR_TIERS.length; i++) if (favor >= FAVOR_TIERS[i].min) t = FAVOR_TIERS[i];
    return t;
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function randomItemName() {
    return pick(D.ITEM_NAMES[pick(PHASES)][pick(Object.keys(D.SLOTS))]);
  }
  function npcVars(npc, state) {
    var lv = state.level || 1, idx = 0;
    for (var i = 0; i < D.REGIONS.length; i++) if (D.REGIONS[i].unlock <= lv) idx = i;
    var region = D.REGIONS[idx];
    var monster = D.MONSTERS[region.pool[randInt(0, region.pool.length - 1)]];
    return {
      name: npc ? npc.name : '道友',
      name2: genNpcName(),
      phase: npc ? npc.phase : pick(PHASES),
      sect: npc ? npcName(npc) : '',
      region: region.name,
      boss: monster ? monster.name : '妖物',
      floor: Math.max(1, lv + randInt(-2, 2)),
      rarity: D.RARITIES[randInt(1, 3)].name,
      rarity2: D.RARITIES[randInt(0, 2)].name,
      item: randomItemName(),
      lv: randInt(2, 9),
      dao: Math.round(lv * 6 + randInt(0, 30))
    };
  }
  function fillTpl(tpl, vars) {
    return String(tpl).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] !== undefined ? vars[k] : ''; });
  }
  function npcName(npc) {
    var sect = D.SECTS.filter(function (s) { return s.id === npc.sectId; })[0];
    return (sect ? sect.name : '') + '·' + npc.name;
  }
  function playerPower(state) {
    var st = E.calcStats(state);
    return Math.round(st.atk * 1.1 + st.matk * 1.1 + st.hp * 0.18 + st.def * 1.5 + st.mdef * 1.5 + st.spd * 1.2);
  }
  function ensureState(s) {
    if (!s.social) s.social = { friends: [], strangers: [], world: [], market: [], wants: [], nextNpcId: 1, lastWorldAt: 0, lastFriendAt: 0, unread: 0, lastMarketAt: 0, stats: { chats: 0, gifts: 0, duels: 0, trades: 0, sold: 0 } };
    var so = s.social;
    if (!Array.isArray(so.friends)) so.friends = [];
    if (!Array.isArray(so.strangers)) so.strangers = [];
    if (!Array.isArray(so.world)) so.world = [];
    if (!Array.isArray(so.market)) so.market = [];
    if (!Array.isArray(so.wants)) so.wants = [];
    if (typeof so.nextNpcId !== 'number') so.nextNpcId = 1;
    if (typeof so.unread !== 'number') so.unread = 0;
    if (typeof so.lastWorldAt !== 'number') so.lastWorldAt = 0;
    if (typeof so.lastFriendAt !== 'number') so.lastFriendAt = 0;
    if (typeof so.lastMarketAt !== 'number') so.lastMarketAt = 0;
    if (!so.stats) so.stats = { chats: 0, gifts: 0, duels: 0, trades: 0, sold: 0 };
    return so;
  }
  function pushLog(state, text, type, phase) {
    if (!state.logs) state.logs = [];
    state.logs.push({ id: uid('log'), round: 0, text: text, type: type || 'info', phase: phase || null, time: Date.now(), meta: null });
    if (state.logs.length > 260) state.logs.splice(0, state.logs.length - 260);
  }
  function pushWorld(state, entry) {
    var so = ensureState(state);
    entry.id = uid('msg');
    entry.time = Date.now();
    so.world.push(entry);
    if (so.world.length > 90) so.world.splice(0, so.world.length - 90);
    if (entry.type !== 'self') so.unread = Math.min(99, (so.unread || 0) + 1);
    return entry;
  }

  // ---------------- NPC 生成与好友 ----------------
  function createNpc(state, opts) {
    opts = opts || {};
    var so = ensureState(state);
    var sect = opts.sectId ? D.SECTS.filter(function (s) { return s.id === opts.sectId; })[0] : pick(D.SECTS);
    var prof = opts.profId ? D.PROFESSIONS.filter(function (p) { return p.id === opts.profId; })[0] : pick(D.PROFESSIONS);
    var pers = opts.personality ? PERSONALITIES.filter(function (p) { return p.id === opts.personality; })[0] : pick(PERSONALITIES);
    var lvl = opts.level || clampInt((state.level || 1) + randInt(-2, 4), 1, 60);
    var id = 'npc_' + so.nextNpcId;
    so.nextNpcId += 1;
    var npc = {
      id: id, name: opts.name || genNpcName(), sectId: sect.id, profId: prof.id, phase: sect.phase,
      level: lvl, personality: pers.id, favor: opts.favor || 0, status: '',
      metAt: Date.now(), lastInteract: 0, giftToday: 0, giftDay: '', duelToday: 0, duelDay: '',
      chats: [], online: chance(0.8),
      power: Math.round((120 + lvl * 48) * (0.85 + Math.random() * 0.3))
    };
    npc.status = fillTpl(pick(FRIEND_STATUS), npcVars(npc, state));
    return npc;
  }

  function addFriend(state, npc) {
    var so = ensureState(state);
    if (so.friends.length >= 30) return { ok: false, msg: '道友名录已满（30 人）。' };
    for (var i = 0; i < so.friends.length; i++) if (so.friends[i].id === npc.id) return { ok: false, msg: '对方已在道友名录中。' };
    so.friends.push(npc);
    return { ok: true, msg: '与「' + npc.name + '」结为道友。' };
  }
  function seekFriend(state) {
    var so = ensureState(state);
    if (so.friends.length >= 30) return { ok: false, msg: '道友名录已满（30 人）。' };
    var cost = 80 + (state.level || 1) * 12;
    if (state.gold < cost) return { ok: false, msg: '灵石不足（需 ' + cost + '）' };
    state.gold -= cost;
    var npc = createNpc(state);
    so.friends.push(npc);
    pushWorld(state, { type: 'system', text: '【传檄】你与' + npcName(npc) + '在茶楼相识，结为道友。', phase: npc.phase });
    return { ok: true, msg: '花费 ' + cost + ' 灵石，结识了' + npcName(npc) + '（Lv.' + npc.level + ' · ' + persOf(npc).name + '）', npc: npc };
  }
  function removeFriend(state, id) {
    var so = ensureState(state);
    for (var i = 0; i < so.friends.length; i++) {
      if (so.friends[i].id === id) {
        var f = so.friends.splice(i, 1)[0];
        return { ok: true, msg: '已将「' + f.name + '」移出道友名录。' };
      }
    }
    return { ok: false, msg: '未找到该道友。' };
  }
  function updateFriendStatus(state, forceAll) {
    var so = ensureState(state);
    var now = Date.now();
    if (!forceAll && now - (so.lastFriendAt || 0) < 45000) return false;
    so.lastFriendAt = now;
    for (var i = 0; i < so.friends.length; i++) {
      var f = so.friends[i];
      if (forceAll || chance(0.35)) {
        f.status = fillTpl(pick(FRIEND_STATUS), npcVars(f, state));
        f.online = chance(0.82);
      }
    }
    return true;
  }
  function findFriend(so, id) {
    for (var i = 0; i < so.friends.length; i++) if (so.friends[i].id === id) return so.friends[i];
    return null;
  }

  // ---------------- 世界频道 ----------------
  function sendWorld(state, text) {
    text = String(text || '').trim().slice(0, 90);
    if (!text) return { ok: false, msg: '请先输入要说的话。' };
    var so = ensureState(state);
    pushWorld(state, { type: 'self', speaker: state.name, phase: E.mainPhase(state), text: text, level: state.level });
    so.stats.chats = (so.stats.chats || 0) + 1;
    if (so.friends.length && chance(0.42)) {
      var f = pick(so.friends);
      var reply = fillTpl(pick(REPLIES.greet), npcVars(f, state));
      addChat(state, f, reply, false);
      pushWorld(state, { type: 'chat', speaker: f.name, speakerId: f.id, phase: f.phase, text: '@' + state.name + ' ' + reply, level: f.level });
    }
    return { ok: true, msg: '传音已发往世界频道。' };
  }

  function tickWorld(state, now) {
    var so = ensureState(state);
    now = now || Date.now();
    if (now - (so.lastWorldAt || 0) < 12000) return null;
    so.lastWorldAt = now;
    var vars = npcVars(null, state);
    var entry;
    if (chance(0.18)) {
      entry = { type: 'system', text: fillTpl(pick(WORLD_SYSTEM), vars), phase: vars.phase };
    } else {
      var useFriend = so.friends.length && chance(0.55);
      var npc = useFriend ? pick(so.friends) : createNpc(state, { favor: 0 });
      var v = npcVars(npc, state);
      if (!useFriend) {
        so.strangers.push(npc);
        if (so.strangers.length > 25) so.strangers.splice(0, so.strangers.length - 25);
      }
      entry = { type: 'chat', speaker: npc.name, speakerId: npc.id, phase: npc.phase, text: fillTpl(pick(WORLD_CHATTER), v), level: npc.level, stranger: !useFriend };
    }
    return pushWorld(state, entry);
  }

  function befriendStranger(state, npcId) {
    var so = ensureState(state);
    for (var i = 0; i < so.strangers.length; i++) {
      if (so.strangers[i].id === npcId) {
        var npc = so.strangers[i];
        var res = addFriend(state, npc);
        if (res.ok) so.strangers.splice(i, 1);
        return res;
      }
    }
    return { ok: false, msg: '这位道友已悄然离去，下次再结识吧。' };
  }

  function seedWorld(state) {
    var so = ensureState(state);
    if (so.world.length >= 6) return;
    var base = Date.now() - 6 * 13000;
    for (var i = 0; i < 6; i++) tickWorld(state, base + i * 13000);
    so.lastWorldAt = Date.now() - 2500;
  }

  // ---------------- 好友互动 ----------------
  function addChat(state, npc, text, fromPlayer) {
    if (!npc.chats) npc.chats = [];
    npc.chats.push({ from: fromPlayer ? 'self' : 'npc', text: text, time: Date.now() });
    if (npc.chats.length > 24) npc.chats.splice(0, npc.chats.length - 24);
  }
  function gainFavor(state, npc, amount) {
    npc.favor = clampInt((npc.favor || 0) + amount, 0, 100);
    npc.lastInteract = Date.now();
    return npc.favor;
  }
  // 每日互动上限：问候每日 1 次/人；私聊传音每日前 5 条才涨好感（防止无限刷好感）
  var GREET_DAILY_LIMIT = 1;
  var CHAT_FAVOR_DAILY_LIMIT = 5;
  function dailyCount(npc, key) {
    var day = todayKey();
    if (npc[key + 'Day'] !== day) { npc[key + 'Day'] = day; npc[key + 'Today'] = 0; }
    return npc[key + 'Today'] || 0;
  }
  function greetLeft(npc) {
    if (!npc) return 0;
    return Math.max(0, GREET_DAILY_LIMIT - dailyCount(npc, 'greet'));
  }
  function chatFavorLeft(npc) {
    if (!npc) return 0;
    return Math.max(0, CHAT_FAVOR_DAILY_LIMIT - dailyCount(npc, 'chat'));
  }
  function chatFriend(state, id, text) {
    var so = ensureState(state), npc = findFriend(so, id);
    if (!npc) return { ok: false, msg: '该道友已不在名录中。' };
    text = String(text || '').trim().slice(0, 80);
    if (!text) return { ok: false, msg: '请输入传音内容。' };
    addChat(state, npc, text, true);
    so.stats.chats = (so.stats.chats || 0) + 1;
    var replyPool = REPLIES.greet.slice();
    if (npc.favor >= 60) replyPool = replyPool.concat(REPLIES.close);
    var reply = fillTpl(pick(replyPool), npcVars(npc, state));
    var gain = 0;
    if (dailyCount(npc, 'chat') < CHAT_FAVOR_DAILY_LIMIT) {
      gain = 1 + (npc.favor >= 60 ? 1 : 0);
      gainFavor(state, npc, gain);
      npc.chatToday = dailyCount(npc, 'chat') + 1;
    }
    addChat(state, npc, reply, false);
    return { ok: true, msg: '「' + npc.name + '」回音：' + reply + (gain ? '' : '（今日传音好感已达上限）'), reply: reply, favorGain: gain };
  }
  function greetFriend(state, id) {
    var so = ensureState(state), npc = findFriend(so, id);
    if (!npc) return { ok: false, msg: '该道友已不在名录中。' };
    if (greetLeft(npc) <= 0) return { ok: false, msg: '今日已向「' + npc.name + '」拱手问候，明日再来叙话。' };
    var res = chatFriend(state, id, '道友安好，特来问候。');
    if (res.ok) {
      npc.greetToday = dailyCount(npc, 'greet') + 1;
      so.stats.greets = (so.stats.greets || 0) + 1;
    }
    return res;
  }
  function giftFriend(state, id, kind, key) {
    var so = ensureState(state), npc = findFriend(so, id);
    if (!npc) return { ok: false, msg: '该道友已不在名录中。' };
    var day = todayKey();
    if (npc.giftDay !== day) { npc.giftDay = day; npc.giftToday = 0; }
    if (npc.giftToday >= 3) return { ok: false, msg: '今日已向「' + npc.name + '」赠礼 3 次，明日再来。' };
    var mult = persOf(npc).mult[kind] || 1;
    var baseGain, itemLabel, replyKey, giftPhase = null;
    if (kind === 'equip') {
      var idx = state.bag.findIndex(function (it) { return it.uid === key; });
      if (idx === -1) return { ok: false, msg: '背包中未找到该装备。' };
      var it = state.bag.splice(idx, 1)[0];
      giftPhase = it.phase;
      baseGain = 4 + Math.min(10, Math.round(it.rarity * 2 + (it.enhance || 0) / 2));
      itemLabel = '【' + it.name + '】';
      replyKey = 'gift_equip';
    } else if (kind === 'consumable') {
      if (!D.CONSUMABLES[key]) return { ok: false, msg: '物品不存在。' };
      if ((state.consumables[key] || 0) <= 0) return { ok: false, msg: '没有' + D.CONSUMABLES[key].name + '了。' };
      state.consumables[key] -= 1;
      giftPhase = D.CONSUMABLES[key].phase;
      baseGain = 3 + Math.round(D.CONSUMABLES[key].price / 45);
      itemLabel = '【' + D.CONSUMABLES[key].name + '】';
      replyKey = 'gift_consumable';
    } else if (kind === 'gold') {
      var amount = clampInt(Math.round(Number(key) || 100), 50, 1000);
      if (state.gold < amount) return { ok: false, msg: '灵石不足（需 ' + amount + '）' };
      state.gold -= amount;
      baseGain = 2 + Math.round(amount / 120);
      itemLabel = amount + ' 灵石';
      replyKey = 'gift_gold';
    } else return { ok: false, msg: '无效的赠礼类型。' };

    var phaseBonus = npc.phase === giftPhase ? 2 : 0;
    var gain = Math.max(1, Math.round((baseGain + phaseBonus) * mult));
    var beforeTier = friendTier(npc.favor).name;
    gainFavor(state, npc, gain);
    npc.giftToday += 1;
    so.stats.gifts = (so.stats.gifts || 0) + 1;
    var reply = fillTpl(pick(REPLIES[replyKey]), npcVars(npc, state));
    addChat(state, npc, '赠予' + itemLabel + '。', true);
    addChat(state, npc, reply, false);
    var msg = '赠予「' + npc.name + '」' + itemLabel + '，好感 +' + gain + '（' + persOf(npc).name + '喜好' + persOf(npc).like + '）';
    if (friendTier(npc.favor).name !== beforeTier) msg += '，情谊升至【' + friendTier(npc.favor).name + '】！';
    return { ok: true, msg: msg, reply: reply, favorGain: gain };
  }

  function duelFriend(state, id) {
    var so = ensureState(state), npc = findFriend(so, id);
    if (!npc) return { ok: false, msg: '该道友已不在名录中。' };
    var day = todayKey();
    if (npc.duelDay !== day) { npc.duelDay = day; npc.duelToday = 0; }
    if (npc.duelToday >= 3) return { ok: false, msg: '今日已与「' + npc.name + '」切磋 3 场，改日再战。' };
    var myPower = playerPower(state) * (0.94 + Math.random() * 0.14);
    var theirPower = npc.power * (0.94 + Math.random() * 0.14);
    var me = E.mainPhase(state);
    var rel = E.phaseRelation(me, npc.phase);
    if (rel.type === 'restraint') myPower *= 1.12;
    else if (rel.type === 'weak') theirPower *= 1.12;
    var win = myPower >= theirPower;
    var gain = win ? (npc.favor >= 40 ? 5 : 4) : 2;
    if (!win && persOf(npc).id === 'proud') gain += 1;
    gainFavor(state, npc, gain);
    npc.duelToday += 1;
    so.stats.duels = (so.stats.duels || 0) + 1;
    var reply = fillTpl(pick(REPLIES[win ? 'duel_win' : 'duel_lose']), npcVars(npc, state));
    addChat(state, npc, win ? '与你论道切磋，你胜了一招。' : '与你论道切磋，我输了半招。', true);
    addChat(state, npc, reply, false);
    return { ok: true, win: win, favorGain: gain, reply: reply,
      msg: (win ? '切磋商讨，你略胜「' + npc.name + '」一筹' : '切磋论道，「' + npc.name + '」棋高一着') + '，好感 +' + gain + '。' };
  }

  function inviteFriend(state, id) {
    var so = ensureState(state), npc = findFriend(so, id);
    if (!npc) return { ok: false, msg: '该道友已不在名录中。' };
    if (npc.favor < 20) return { ok: false, msg: '情分尚浅（需好感 20），先赠礼或传音结交吧。' };
    if (state.battle && !state.battle.ended) return { ok: false, msg: '战斗中无法邀约道友同行。' };
    if (state.nextBattleBuff && state.nextBattleBuff.type === 'companion') return { ok: false, msg: '已有道友同行，待本场历练结束再邀。' };
    var cost = 40 + (state.level || 1) * 6;
    if (state.gold < cost) return { ok: false, msg: '灵石不足（备些茶水点心需 ' + cost + ' 灵石）' };
    state.gold -= cost;
    state.nextBattleBuff = { type: 'companion', npcName: npc.name, phase: npc.phase, power: npc.power };
    gainFavor(state, npc, 2);
    var reply = fillTpl(pick(REPLIES.invite), npcVars(npc, state));
    addChat(state, npc, '邀你结伴下场历练。', true);
    addChat(state, npc, reply, false);
    return { ok: true, msg: '「' + npc.name + '」应邀同行！下场战斗开局获得护盾与攻势加持。' + reply };
  }

  // ---------------- 交易行 ----------------
  function makeNpcListing(state) {
    var r = Math.random() * 100;
    var rarity = r < 48 ? 1 : r < 80 ? 2 : r < 96 ? 3 : 4;
    var item = E.generateItem({ level: Math.max(1, (state.level || 1) + randInt(-1, 3)), rarity: rarity });
    var sellers = ensureState(state).friends;
    var seller = sellers.length ? pick(sellers) : null;
    return {
      id: uid('lst'), kind: 'npc', seller: seller ? seller.name : genNpcName(),
      sellerId: seller ? seller.id : '', sellerPhase: item.phase, item: item,
      price: Math.round(item.price * (1.05 + Math.random() * 0.28)),
      createdAt: Date.now(), expiresAt: Date.now() + 1000 * 60 * 60 * 12
    };
  }
  function makeWant(state) {
    var so = ensureState(state);
    var seller = so.friends.length ? pick(so.friends) : null;
    var phase = pick(PHASES), slot = pick(Object.keys(D.SLOTS));
    var minRarity = randInt(0, Math.min(2, Math.floor((state.level || 1) / 7)));
    var sample = E.generateItem({ level: Math.max(1, state.level), phase: phase, slot: slot, rarity: minRarity });
    return {
      id: uid('want'), buyer: seller ? seller.name : genNpcName(), buyerId: seller ? seller.id : '',
      buyerPhase: phase, phase: phase, slot: slot, slotName: D.SLOTS[slot].name,
      minRarity: minRarity, minRarityName: D.RARITIES[minRarity].name,
      price: Math.round(E.itemSellPrice(sample) * (1.32 + Math.random() * 0.18)),
      note: phase + '相' + D.SLOTS[slot].name + '（' + D.RARITIES[minRarity].name + '及以上）',
      createdAt: Date.now(), expiresAt: Date.now() + 1000 * 60 * 60 * 12
    };
  }

  function tickMarket(state) {
    var so = ensureState(state), now = Date.now(), events = [];
    if (now - (so.lastMarketAt || 0) >= 15000) {
      so.lastMarketAt = now;
      for (var i = so.market.length - 1; i >= 0; i--) {
        var l = so.market[i];
        if (l.kind !== 'player') continue;
        var ratio = l.price / Math.max(1, l.item.price);
        var p = ratio <= 1.25 ? 0.42 : ratio <= 1.6 ? 0.24 : ratio <= 2.2 ? 0.1 : 0.02;
        if (chance(p)) {
          state.gold += l.price;
          so.stats.sold = (so.stats.sold || 0) + 1;
          events.push({ type: 'sold', msg: '交易行成交：道友以 ' + l.price + ' 灵石买走了你寄售的【' + l.item.name + '】！' });
          pushWorld(state, { type: 'system', text: '【传檄】道友购得你寄售的【' + l.item.name + '】。', phase: l.item.phase });
          so.market.splice(i, 1);
        }
      }
    }
    so.market = so.market.filter(function (l) { return l.expiresAt > now; });
    so.wants = so.wants.filter(function (w) { return w.expiresAt > now; });
    var npcCount = so.market.filter(function (l) { return l.kind === 'npc'; }).length;
    var added = 0;
    while (npcCount < 7 && added < 7) { so.market.push(makeNpcListing(state)); npcCount++; added++; }
    while (so.wants.length < 3) so.wants.push(makeWant(state));
    return events;
  }

  function listItem(state, itemUid, price) {
    if (state.battle && !state.battle.ended) return { ok: false, msg: '战斗中无法寄售物品。' };
    var so = ensureState(state);
    if (so.market.filter(function (l) { return l.kind === 'player'; }).length >= 6) return { ok: false, msg: '寄售栏已满（最多 6 件）。' };
    var idx = state.bag.findIndex(function (it) { return it.uid === itemUid; });
    if (idx === -1) return { ok: false, msg: '背包中未找到该装备。' };
    var item = state.bag[idx];
    price = clampInt(Math.round(Number(price) || item.price), Math.max(20, Math.round(item.price * 0.5)), Math.round(item.price * 4));
    var fee = Math.max(15, Math.round(price * 0.05));
    if (state.gold < fee) return { ok: false, msg: '寄售手续费不足（需 ' + fee + ' 灵石，按定价 5% 收取）' };
    state.gold -= fee;
    state.bag.splice(idx, 1);
    so.market.push({ id: uid('lst'), kind: 'player', seller: state.name, sellerId: 'self', sellerPhase: item.phase,
      item: item, price: price, createdAt: Date.now(), expiresAt: Date.now() + 1000 * 60 * 60 * 24 });
    pushWorld(state, { type: 'system', text: '【传檄】' + state.name + '将' + D.RARITIES[item.rarity].name + '装备【' + item.name + '】挂上了交易行，标价 ' + price + ' 灵石。', phase: item.phase });
    return { ok: true, msg: '已寄售【' + item.name + '】，标价 ' + price + ' 灵石（手续费 ' + fee + '）。道友路过时可能买走，灵石将自动入账。', fee: fee };
  }
  function cancelListing(state, id) {
    var so = ensureState(state);
    for (var i = 0; i < so.market.length; i++) {
      var l = so.market[i];
      if (l.id === id && l.kind === 'player') {
        if (state.bag.length >= 80) return { ok: false, msg: '背包已满，无法取回寄售装备。' };
        so.market.splice(i, 1);
        state.bag.push(l.item);
        return { ok: true, msg: '已从交易行取回【' + l.item.name + '】。' };
      }
    }
    return { ok: false, msg: '未找到可下架的寄售物品。' };
  }
  function buyListing(state, id) {
    var so = ensureState(state);
    for (var i = 0; i < so.market.length; i++) {
      var l = so.market[i];
      if (l.id !== id || l.kind !== 'npc') continue;
      if (state.gold < l.price) return { ok: false, msg: '灵石不足（需 ' + l.price + '）' };
      if (state.bag.length >= 80) return { ok: false, msg: '背包已满，请先清理装备。' };
      state.gold -= l.price;
      state.bag.push(l.item);
      if (!state.codexItems[l.item.name]) state.codexItems[l.item.name] = { phase: l.item.phase, slot: l.item.slot, rarity: l.item.rarity };
      so.market.splice(i, 1);
      so.stats.trades = (so.stats.trades || 0) + 1;
      var npc = findFriend(so, l.sellerId);
      if (npc && npc.personality === 'merchant') gainFavor(state, npc, 1);
      pushWorld(state, { type: 'system', text: '【传檄】' + state.name + '在交易行购得' + D.RARITIES[l.item.rarity].name + '装备【' + l.item.name + '】。', phase: l.item.phase });
      return { ok: true, msg: '购得【' + l.item.name + '】（' + l.price + ' 灵石），已放入背包。', item: l.item };
    }
    return { ok: false, msg: '该物品已被他人买走。' };
  }
  function sellToWant(state, wantId, itemUid) {
    var so = ensureState(state), w = null;
    for (var i = 0; i < so.wants.length; i++) if (so.wants[i].id === wantId) w = so.wants[i];
    if (!w) return { ok: false, msg: '该求购单已失效。' };
    var idx = state.bag.findIndex(function (it) { return it.uid === itemUid; });
    if (idx === -1) return { ok: false, msg: '背包中未找到该装备。' };
    var it = state.bag[idx];
    if (it.phase !== w.phase || it.slot !== w.slot || it.rarity < w.minRarity) return { ok: false, msg: '装备不符合求购要求（需' + w.note + '）。' };
    state.bag.splice(idx, 1);
    state.gold += w.price;
    so.wants.splice(so.wants.indexOf(w), 1);
    so.stats.trades = (so.stats.trades || 0) + 1;
    var npc = findFriend(so, w.buyerId);
    if (npc) gainFavor(state, npc, 3);
    pushWorld(state, { type: 'system', text: '【传檄】' + state.name + '向' + w.buyer + '交付了【' + it.name + '】，得 ' + w.price + ' 灵石。', phase: it.phase });
    return { ok: true, msg: '完成求购订单：【' + it.name + '】售出，获得 ' + w.price + ' 灵石（溢价成交）。' };
  }

  // ---------------- 珍宝阁（灵石兑换） ----------------
  var SPECIALS = {
    petEgg: { id: 'petEgg', name: '异域灵宠蛋', phase: '月', desc: '孵化一只随机相性的灵宠，有概率获得高等级灵兽。' },
    giftPack: { id: 'giftPack', name: '丹符礼盒', phase: '木', desc: '一次获得金疮药×3、聚灵散×3、清心符×2。' },
    potentialPill: { id: 'potentialPill', name: '悟道灵丹', phase: '日', desc: '服下后顿悟，立即获得 60 点潜能，可用于升级功法。' },
    daoIncense: { id: 'daoIncense', name: '万年道香', phase: '土', desc: '静心焚香，道行 +25 年，障碍成算与抗性随道行提升。' },
    mystery: { id: 'mystery', name: '盲盒法器', phase: '金', desc: '随机获得一件灵品及以上的装备，运气好可开出仙品、神品。' },
    ropePack: { id: 'ropePack', name: '缚灵索×3', phase: '金', desc: '三根缚灵索，捕捉心仪灵宠必备。' }
  };
  function specialPrice(key, state) {
    var lv = state.level || 1;
    return { petEgg: 300 + lv * 25, giftPack: 220, potentialPill: 320, daoIncense: 460, mystery: 380, ropePack: 340 }[key] || 0;
  }
  function buySpecial(state, key) {
    var sp = SPECIALS[key];
    if (!sp) return { ok: false, msg: '商品不存在。' };
    var price = specialPrice(key, state);
    if (state.gold < price) return { ok: false, msg: '灵石不足（需 ' + price + '）' };
    state.gold -= price;
    var extra = '';
    if (key === 'petEgg') {
      if (state.pets.length >= 14) { state.gold += price; return { ok: false, msg: '灵宠栏已满（最多 14 只）。' }; }
      var phase = pick(PHASES), lv = Math.max(1, (state.level || 1) + randInt(-1, 3));
      var pet = E.createPet(phase, lv);
      state.pets.push(pet);
      extra = '，孵出【' + D.PET_TEMPLATES[phase].name + '】（' + phase + '相 Lv.' + lv + '）！';
      pushLog(state, '灵宠蛋裂开，' + pet.name + '探出头来，与你缔结契约。', 'reward', phase);
    } else if (key === 'giftPack') {
      state.consumables.heal = (state.consumables.heal || 0) + 3;
      state.consumables.mana = (state.consumables.mana || 0) + 3;
      state.consumables.cure = (state.consumables.cure || 0) + 2;
      extra = '，金疮药×3、聚灵散×3、清心符×2 已入囊。';
    } else if (key === 'potentialPill') {
      state.potential = (state.potential || 0) + 60;
      extra = '，潜能 +60。';
    } else if (key === 'daoIncense') {
      state.dao = (state.dao || 0) + 25;
      extra = '，道行 +25 年。';
    } else if (key === 'mystery') {
      if (state.bag.length >= 80) { state.gold += price; return { ok: false, msg: '背包已满。' }; }
      var rarity = chance(0.06) ? 4 : chance(0.25) ? 3 : 2;
      var item = E.generateItem({ level: Math.max(1, state.level + randInt(-1, 2)), rarity: rarity });
      state.bag.push(item);
      if (!state.codexItems[item.name]) state.codexItems[item.name] = { phase: item.phase, slot: item.slot, rarity: item.rarity };
      extra = '，开出' + D.RARITIES[rarity].name + '【' + item.name + '】！';
      pushLog(state, '盲盒法器开启：获得' + D.RARITIES[rarity].name + '【' + item.name + '】。', 'reward', item.phase);
    } else if (key === 'ropePack') {
      state.consumables.rope = (state.consumables.rope || 0) + 3;
      extra = '，缚灵索×3 已入囊。';
    }
    ensureState(state).stats.trades += 1;
    return { ok: true, msg: '购得【' + sp.name + '】' + extra };
  }

  var Social = {
    D: D, PERSONALITIES: PERSONALITIES, FAVOR_TIERS: FAVOR_TIERS, SPECIALS: SPECIALS,
    ensureState: ensureState, createNpc: createNpc, addFriend: addFriend, befriendStranger: befriendStranger, seekFriend: seekFriend,
    removeFriend: removeFriend, updateFriendStatus: updateFriendStatus, findFriend: findFriend,
    npcName: npcName, persOf: persOf, friendTier: friendTier, npcVars: npcVars,
    pushWorld: pushWorld, tickWorld: tickWorld, seedWorld: seedWorld, sendWorld: sendWorld,
    chatFriend: chatFriend, greetFriend: greetFriend, greetLeft: greetLeft, chatFavorLeft: chatFavorLeft, giftFriend: giftFriend, duelFriend: duelFriend, inviteFriend: inviteFriend,
    tickMarket: tickMarket, listItem: listItem, cancelListing: cancelListing, buyListing: buyListing, sellToWant: sellToWant,
    buySpecial: buySpecial, specialPrice: specialPrice, playerPower: playerPower
  };

  root.GameSocial = Social;
  if (typeof module !== 'undefined' && module.exports) module.exports = Social;
})(typeof window !== 'undefined' ? window : globalThis);
