/* 《七相仙录》静态数据：七相、门派、职业、功法、灵宠、区域、怪物、任务 */
(function (root) {
  'use strict';

  var PHASE_ORDER = ['日', '月', '金', '木', '水', '火', '土'];

  var PHASES = {
    '日': {
      key: '日', name: '太阳相', short: '日', symbol: '曜', color: '#e59a2f', soft: 'rgba(229,154,47,.14)',
      motto: '昊阳悬天，万邪辟易', status: 'mang', statusName: '曜盲',
      controls: ['金', '月'], ally: '火',
      desc: '外曜之首，主光明、爆发与洞察。烈阳可烁金、蚀月；与火相气脉相通。',
      mastery: '日相点提升日相功法伤害、曜盲命中与火/日曜气协同。'
    },
    '月': {
      key: '月', name: '太阴相', short: '月', symbol: '弦', color: '#a68bfa', soft: 'rgba(166,139,250,.15)',
      motto: '寒蟾浴海，静水流深', status: 'shi', statusName: '蚀灵',
      controls: ['火', '日'], ally: '水',
      desc: '外曜之枢，主神魂、阴柔与蚀灵。月潮可熄烈火；月蚀则能遮蔽天日。',
      mastery: '月相点提升月相功法伤害、蚀灵命中，并令回蓝更为绵长。'
    },
    '金': {
      key: '金', name: '庚金相', short: '金', symbol: '锋', color: '#d4b254', soft: 'rgba(212,178,84,.14)',
      motto: '百炼成锋，一击封喉', status: 'feng', statusName: '封窍',
      controls: ['木'], ally: '水',
      desc: '肃杀收敛之金，主锋锐、破甲与封窍。金刃伐木，金气亦可生水。',
      mastery: '金相点提升金相功法伤害、封窍命中与对木相压制。'
    },
    '木': {
      key: '木', name: '青木相', short: '木', symbol: '芽', color: '#4eb883', soft: 'rgba(78,184,131,.14)',
      motto: '生生不息，枯荣由我', status: 'du', statusName: '蛊毒',
      controls: ['土'], ally: '火',
      desc: '生发条达之木，主生机、回春与蛊毒。根蔓裂厚土，薪柴助烈焰。',
      mastery: '木相点提升木相功法伤害、蛊毒命中与治疗回复效果。'
    },
    '水': {
      key: '水', name: '玄水相', short: '水', symbol: '澜', color: '#48a9d8', soft: 'rgba(72,169,216,.14)',
      motto: '上善不争，寒渊无量', status: 'bing', statusName: '寒冰',
      controls: ['火'], ally: '木',
      desc: '润下归藏之水，主柔韧、护御与冰封。寒水灭火，流水滋养青木。',
      mastery: '水相点提升水相功法伤害、寒冰命中与水相抗性。'
    },
    '火': {
      key: '火', name: '离火相', short: '火', symbol: '焰', color: '#eb6459', soft: 'rgba(235,100,89,.15)',
      motto: '薪尽火传，赤炼苍穹', status: 'sleep', statusName: '昏睡',
      controls: ['金'], ally: '土',
      desc: '炎上躁动之火，主暴烈、灼烧与入梦。赤焰熔金，火烬归厚土。',
      mastery: '火相点提升火相功法伤害、昏睡命中与灼烧伤害。'
    },
    '土': {
      key: '土', name: '厚土相', short: '土', symbol: '岳', color: '#b88b5e', soft: 'rgba(184,139,94,.16)',
      motto: '载山负岳，不动如渊', status: 'hun', statusName: '迷魂',
      controls: ['水'], ally: '金',
      desc: '承载化育之土，主气血、护盾与迷魂。厚土堰水，矿脉生金。',
      mastery: '土相点提升土相功法伤害、迷魂命中与护盾强度。'
    }
  };

  var STATUS = {
    feng: { id: 'feng', name: '封窍', short: '封', color: '#d4b254', negative: true, desc: '无法施展任何功法，只能普攻、防御或使用道具。' },
    du: { id: 'du', name: '蛊毒', short: '毒', color: '#4eb883', negative: true, desc: '每次行动前损失气血（约最大生命3%），防御降低12%。' },
    bing: { id: 'bing', name: '寒冰', short: '冰', color: '#48a9d8', negative: true, desc: '跳过本次行动；受到直接伤害会破冰，并额外承受12%碎冰伤害。' },
    sleep: { id: 'sleep', name: '昏睡', short: '眠', color: '#eb6459', negative: true, desc: '跳过本次行动；受到直接伤害立即惊醒。' },
    hun: { id: 'hun', name: '迷魂', short: '混', color: '#b88b5e', negative: true, desc: '行动时有50%概率敌我不分，攻击自己或己方同伴。' },
    mang: { id: 'mang', name: '曜盲', short: '盲', color: '#e59a2f', negative: true, desc: '视野被耀光干扰：出手命中率降低35%，自身破绽增多（被暴击率+15%）。' },
    shi: { id: 'shi', name: '蚀灵', short: '蚀', color: '#a68bfa', negative: true, desc: '行动前流失8%最大法力，且法攻降低15%。' },
    burn: { id: 'burn', name: '灼烧', short: '灼', color: '#ef7d45', negative: true, desc: '行动前受到灼烧伤害（约最大生命2%），可与其他负面共存。' },
    atkUp: { id: 'atkUp', name: '锋锐', short: '攻', color: '#ef8d68', negative: false, desc: '物理攻击提高22%。' },
    matkUp: { id: 'matkUp', name: '灵潮', short: '灵', color: '#8ec5ff', negative: false, desc: '法术攻击提高22%。' },
    defUp: { id: 'defUp', name: '护体', short: '御', color: '#86d6b3', negative: false, desc: '双防提高20%。' },
    critUp: { id: 'critUp', name: '洞察', short: '暴', color: '#f3c66b', negative: false, desc: '暴击率提高15%。' },
    regen: { id: 'regen', name: '回春', short: '春', color: '#67d69b', negative: false, desc: '行动前回复5%最大气血。' },
    taunt: { id: 'taunt', name: '镇岳', short: '镇', color: '#c5a078', negative: false, desc: '敌方更倾向攻击你，且自身受伤降低15%。' },
    weaken: { id: 'weaken', name: '破势', short: '衰', color: '#cf7d7d', negative: true, desc: '物理与法术攻击降低18%。' }
  };

  var SECTS = [
    {
      id: 'sun', name: '曜天宫', phase: '日', title: '执阳者', kind: 'mag',
      motto: '心悬金乌，照彻九幽',
      desc: '隐于扶桑之巅的古修道统，以日精淬炼神魂，剑诀与阳符并重，尤擅令敌目眩神迷。',
      passive: { name: '曜阳之体', desc: '暴击率 +7%；攻击处于【曜盲】的目标时伤害 +15%。' }
    },
    {
      id: 'moon', name: '望舒月宗', phase: '月', title: '御月人', kind: 'mag',
      motto: '一轮寒鉴，照见神魂',
      desc: '月墟深处的清冷宗门，修习太阴炼神之法，能抽离敌手法力，在绵长的消耗中掌控生死。',
      passive: { name: '太阴真息', desc: '每回合额外回复 5% 法力；对【蚀灵】目标伤害 +12%。' }
    },
    {
      id: 'metal', name: '断岳剑派', phase: '金', title: '铸剑人', kind: 'phy',
      motto: '剑出无回，神鬼封窍',
      desc: '立派于断金绝壁，人人佩剑如命。剑意刚猛无俦，禁制类剑招更能锁人经脉、断人神通。',
      passive: { name: '庚金剑骨', desc: '攻击无视目标 10% 双防；对【封窍】目标物理伤害 +15%。' }
    },
    {
      id: 'wood', name: '青帝谷', phase: '木', title: '百草君', kind: 'mag',
      motto: '一花一世界，一蛊一枯荣',
      desc: '居于十万青山的医毒同源之地。谷中弟子既能妙手回春，也能以无形蛊毒令强敌凋零。',
      passive: { name: '青木长生', desc: '每回合回复 2.5% 最大气血；蛊毒伤害提高 25%，治疗效果提高 15%。' }
    },
    {
      id: 'water', name: '沧澜阁', phase: '水', title: '观澜客', kind: 'mag',
      motto: '静若寒潭，动则滔天',
      desc: '镇守望海寒渊的水修圣地，法术如江河叠浪，借力卸力，最擅以玄冰封住战局。',
      passive: { name: '玄水真形', desc: '受到的直接伤害降低 6%；寒冰破碎时的碎冰伤害额外 +8%。' }
    },
    {
      id: 'fire', name: '赤炎谷', phase: '火', title: '燃灯使', kind: 'mag',
      motto: '一念成灰，一梦千年',
      desc: '地心火脉上崛起的狂热道统，既有焚山煮海的爆发力，也有红莲入梦、令敌永眠的诡术。',
      passive: { name: '赤心烈焰', desc: '每场战斗前两回合伤害 +18%；对【昏睡】目标首击暴击率 +25%。' }
    },
    {
      id: 'earth', name: '镇岳宗', phase: '土', title: '负山人', kind: 'phy',
      motto: '身即山岳，意即乾坤',
      desc: '以肉身镇守西极古关的体修大派。拳掌厚重如山，迷砂阵法则能令强敌心智大乱、自相残杀。',
      passive: { name: '厚土不灭', desc: '最大气血 +12%；对【迷魂】状态下的敌人伤害 +12%。' }
    }
  ];

  // type: damage / aoe / control / controlAoe / buff / heal / shieldHeal
  var SECT_SKILLS = {
    sun: [
      { id: 'sun1', name: '金乌吐曜', type: 'damage', phase: 'self', kind: 'mag', mp: 12, cd: 0, unlock: 1, coef: 1.36, status: { id: 'mang', chance: 0.28, turns: 2 }, desc: '凝金乌精火击敌，附带曜盲概率。' },
      { id: 'sun2', name: '大日流星', type: 'aoe', phase: 'self', kind: 'mag', mp: 24, cd: 1, unlock: 2, coef: 0.94, status: { id: 'mang', chance: 0.18, turns: 2 }, desc: '召流星火雨轰击全体敌人。' },
      { id: 'sun3', name: '无光天幕', type: 'controlAoe', phase: 'self', kind: 'mag', mp: 28, cd: 2, unlock: 3, coef: 0.35, status: { id: 'mang', chance: 0.50, turns: 3 }, desc: '遮蔽天光，群体施加曜盲并造成少量伤害。' },
      { id: 'sun4', name: '旸谷神光', type: 'buff', phase: '日', mp: 26, cd: 3, unlock: 4, buffs: ['critUp', 'atkUp', 'matkUp'], shield: 0.16, desc: '沐浴旸谷神光，获得攻击、暴击增益与小护盾。' },
      { id: 'sun5', name: '十日横空', type: 'ultimate', phase: '日', kind: 'mag', targetGroup: 'all', mp: 48, cd: 4, unlock: 6, coef: 1.48, status: { id: 'mang', chance: 0.42, turns: 3 }, desc: '十日齐现的镇派异象，焚尽群敌并灼目。' }
    ],
    moon: [
      { id: 'moon1', name: '寒蟾弄影', type: 'damage', phase: 'self', kind: 'mag', mp: 12, cd: 0, unlock: 1, coef: 1.38, status: { id: 'shi', chance: 0.30, turns: 3 }, desc: '月影化刃，伤敌并蚀其法力。' },
      { id: 'moon2', name: '月汐千潮', type: 'aoe', phase: 'self', kind: 'mag', mp: 24, cd: 1, unlock: 2, coef: 0.96, status: { id: 'shi', chance: 0.18, turns: 2 }, desc: '引潮汐之力冲击全体敌人。' },
      { id: 'moon3', name: '太阴锁灵', type: 'control', phase: 'self', kind: 'mag', mp: 22, cd: 2, unlock: 3, coef: 0.45, status: { id: 'shi', chance: 0.78, turns: 4, power: 1.4 }, desc: '强力蚀灵术，大幅削减法力与法攻。' },
      { id: 'moon4', name: '月华洗尘', type: 'heal', phase: '月', mp: 26, cd: 3, unlock: 4, heal: 0.25, cleanse: 1, shield: 0.10, desc: '回复气血、净化一个负面状态并获得薄盾。' },
      { id: 'moon5', name: '广寒永夜', type: 'ultimate', phase: '月', kind: 'mag', targetGroup: 'all', mp: 48, cd: 4, unlock: 6, coef: 1.46, status: { id: 'shi', chance: 0.65, turns: 4 }, desc: '永夜降临，重创敌群并侵蚀灵海。' }
    ],
    metal: [
      { id: 'metal1', name: '白虹断岳', type: 'damage', phase: 'self', kind: 'phy', mp: 11, cd: 0, unlock: 1, coef: 1.42, status: { id: 'weaken', chance: 0.25, turns: 2 }, desc: '剑气如白虹贯日，锋利无匹。' },
      { id: 'metal2', name: '万剑归锋', type: 'aoe', phase: 'self', kind: 'phy', mp: 23, cd: 1, unlock: 2, coef: 0.97, status: { id: 'weaken', chance: 0.16, turns: 2 }, desc: '分化万千剑影，横扫敌阵。' },
      { id: 'metal3', name: '锁龙剑狱', type: 'control', phase: 'self', kind: 'phy', mp: 21, cd: 2, unlock: 3, coef: 0.50, status: { id: 'feng', chance: 0.68, turns: 3 }, desc: '剑气成狱锁住经脉，高概率施加封窍。' },
      { id: 'metal4', name: '庚金剑罡', type: 'buff', phase: '金', mp: 24, cd: 3, unlock: 4, buffs: ['atkUp', 'defUp', 'critUp'], shield: 0.12, desc: '剑罡护体，获得物攻、双防与暴击加成。' },
      { id: 'metal5', name: '天外飞仙', type: 'ultimate', phase: '金', kind: 'phy', targetGroup: 'one', mp: 46, cd: 4, unlock: 6, coef: 2.50, status: { id: 'feng', chance: 0.48, turns: 2 }, desc: '极尽锋锐的一剑，点杀强敌并概率封窍。' }
    ],
    wood: [
      { id: 'wood1', name: '青藤缠丝', type: 'damage', phase: 'self', kind: 'mag', mp: 12, cd: 0, unlock: 1, coef: 1.28, status: { id: 'du', chance: 0.42, turns: 3 }, desc: '灵藤穿空刺击，藤刺上淬有蛊毒。' },
      { id: 'wood2', name: '万木生发', type: 'aoe', phase: 'self', kind: 'mag', mp: 24, cd: 1, unlock: 2, coef: 0.88, status: { id: 'du', chance: 0.28, turns: 3 }, desc: '古木根系自地下突起，席卷敌群并施毒。' },
      { id: 'wood3', name: '千蛊噬心', type: 'control', phase: 'self', kind: 'mag', mp: 21, cd: 2, unlock: 3, coef: 0.38, status: { id: 'du', chance: 0.86, turns: 4, power: 1.45 }, desc: '将蛊王种入敌体，造成持续剧毒。' },
      { id: 'wood4', name: '枯木逢春', type: 'heal', phase: '木', mp: 26, cd: 3, unlock: 4, heal: 0.31, buffs: ['regen'], cleanse: 1, desc: '青帝回春之力，大幅回血并附加持续回春。' },
      { id: 'wood5', name: '建木镇荒', type: 'ultimate', phase: '木', kind: 'mag', targetGroup: 'all', mp: 48, cd: 4, unlock: 6, coef: 1.38, status: { id: 'du', chance: 0.72, turns: 4 }, desc: '上古建木投影镇压八荒，蛊毒弥漫。' }
    ],
    water: [
      { id: 'water1', name: '玄冰刺骨', type: 'damage', phase: 'self', kind: 'mag', mp: 12, cd: 0, unlock: 1, coef: 1.32, status: { id: 'bing', chance: 0.24, turns: 1 }, desc: '凝水成冰刺，有一定概率冰封目标。' },
      { id: 'water2', name: '弱水三千', type: 'aoe', phase: 'self', kind: 'mag', mp: 24, cd: 1, unlock: 2, coef: 0.92, status: { id: 'bing', chance: 0.16, turns: 1 }, desc: '弱水滔滔淹没敌阵，寒流侵骨。' },
      { id: 'water3', name: '冰封千里', type: 'controlAoe', phase: 'self', kind: 'mag', mp: 29, cd: 2, unlock: 3, coef: 0.30, status: { id: 'bing', chance: 0.46, turns: 1 }, desc: '冻结整片战场，群体概率施加寒冰。' },
      { id: 'water4', name: '上善若水', type: 'buff', phase: '水', mp: 25, cd: 3, unlock: 4, buffs: ['defUp'], shield: 0.28, mpRestore: 0.12, desc: '凝聚厚水护盾，提升双防并回复法力。' },
      { id: 'water5', name: '北海玄冥', type: 'ultimate', phase: '水', kind: 'mag', targetGroup: 'all', mp: 48, cd: 4, unlock: 6, coef: 1.44, status: { id: 'bing', chance: 0.42, turns: 1 }, desc: '玄冥寒潮自北海奔涌，重创并冻结敌群。' }
    ],
    fire: [
      { id: 'fire1', name: '赤霄火符', type: 'damage', phase: 'self', kind: 'mag', mp: 12, cd: 0, unlock: 1, coef: 1.38, status: { id: 'burn', chance: 0.65, turns: 3 }, desc: '离火符箓破空，高概率引燃目标。' },
      { id: 'fire2', name: '燎原火雨', type: 'aoe', phase: 'self', kind: 'mag', mp: 25, cd: 1, unlock: 2, coef: 1.00, status: { id: 'burn', chance: 0.40, turns: 3 }, desc: '漫天火雨倾泻，焚烧敌方全体。' },
      { id: 'fire3', name: '红莲入梦', type: 'control', phase: 'self', kind: 'mag', mp: 22, cd: 2, unlock: 3, coef: 0.32, status: { id: 'sleep', chance: 0.68, turns: 3 }, desc: '以红莲香气催眠神魂，使其陷入昏睡。' },
      { id: 'fire4', name: '焚心真诀', type: 'buff', phase: '火', mp: 24, cd: 3, unlock: 4, buffs: ['matkUp', 'critUp', 'defUp'], shield: 0.12, desc: '点燃心火，获得法攻、暴击与护体加成。' },
      { id: 'fire5', name: '离火焚天', type: 'ultimate', phase: '火', kind: 'mag', targetGroup: 'all', mp: 49, cd: 4, unlock: 6, coef: 1.56, status: { id: 'sleep', chance: 0.32, turns: 2 }, desc: '赤炎焚天的终极火法，爆炎中有几率震散神魂。' }
    ],
    earth: [
      { id: 'earth1', name: '裂石崩拳', type: 'damage', phase: 'self', kind: 'phy', mp: 11, cd: 0, unlock: 1, coef: 1.38, status: { id: 'weaken', chance: 0.28, turns: 2 }, desc: '刚猛拳劲震裂山石，摧折敌势。' },
      { id: 'earth2', name: '泰山压顶', type: 'aoe', phase: 'self', kind: 'phy', mp: 23, cd: 1, unlock: 2, coef: 0.96, status: { id: 'weaken', chance: 0.20, turns: 2 }, desc: '如山岳倾覆般砸向全体敌人。' },
      { id: 'earth3', name: '浑天迷砂', type: 'control', phase: 'self', kind: 'phy', mp: 21, cd: 2, unlock: 3, coef: 0.38, status: { id: 'hun', chance: 0.68, turns: 2 }, desc: '迷砂入目乱人心智，使其陷入迷魂。' },
      { id: 'earth4', name: '不动山岳', type: 'buff', phase: '土', mp: 25, cd: 3, unlock: 4, buffs: ['defUp', 'taunt'], shield: 0.30, desc: '化身不动山岳，获得厚盾、高防与镇岳嘲讽。' },
      { id: 'earth5', name: '五岳崩天', type: 'ultimate', phase: '土', kind: 'phy', targetGroup: 'all', mp: 48, cd: 4, unlock: 6, coef: 1.48, status: { id: 'hun', chance: 0.38, turns: 2 }, desc: '五岳虚影轰然坠世，震荡群敌心智。' }
    ]
  };

  var PROFESSIONS = [
    {
      id: 'swordsman', name: '破锋剑客', role: '物理点杀 · 连击暴击', icon: '剑', affinity: '金',
      desc: '以身为剑、以相御剑。力道与速度成长极佳，善于集火斩杀被控制的敌人。',
      passive: { name: '剑心通灵', desc: '物攻 +22%；普攻或单体系剑技有 18% 概率追加一段 45% 的追击。' },
      skills: [
        { id: 'pro_sword_1', name: '追魂三叠', type: 'damage', phase: 'self', kind: 'phy', mp: 14, cd: 1, unlock: 1, coef: 1.62, tags: ['sword'], desc: '本相剑气三连斩，单体高伤并自带追击判定。' },
        { id: 'pro_sword_2', name: '剑走偏锋', type: 'damage', phase: 'self', kind: 'phy', mp: 22, cd: 2, unlock: 3, coef: 1.72, pierce: 0.30, critBonus: 0.22, tags: ['sword'], desc: '无视30%防御，额外提升22%暴击率。' },
        { id: 'pro_sword_3', name: '人剑合一', type: 'damage', phase: 'self', kind: 'phy', mp: 36, cd: 4, unlock: 7, coef: 2.15, pierce: 0.20, selfBuff: 'atkUp', tags: ['sword'], desc: '人剑交融的绝命一剑，出剑后获得锋锐。' }
      ]
    },
    {
      id: 'talisman', name: '玄符天师', role: '法术群伤 · 相性爆发', icon: '符', affinity: '日',
      desc: '通晓七曜符文，借天地相性引雷落星。灵力成长极高，清场效率无人能及。',
      passive: { name: '七曜符胆', desc: '法攻 +24%、法力上限 +18%；触发相性克制时额外提升 10% 伤害。' },
      skills: [
        { id: 'pro_tal_1', name: '七星引雷', type: 'aoe', phase: 'self', kind: 'mag', mp: 20, cd: 1, unlock: 1, coef: 0.95, desc: '借本命星相引下雷霆，轰击敌方全体。' },
        { id: 'pro_tal_2', name: '五雷轰顶', type: 'damage', phase: 'self', kind: 'mag', mp: 27, cd: 2, unlock: 3, coef: 1.88, pierce: 0.22, desc: '五雷合一轰杀单体强敌，无视22%法防。' },
        { id: 'pro_tal_3', name: '周天星斗阵', type: 'aoe', phase: 'self', kind: 'mag', mp: 42, cd: 4, unlock: 7, coef: 1.38, status: { id: 'weaken', chance: 0.55, turns: 3 }, desc: '星斗大阵覆盖战场，群伤并削弱敌方攻势。' }
      ]
    },
    {
      id: 'guardian', name: '镇岳武尊', role: '气血护盾 · 反击肉搏', icon: '岳', affinity: '土',
      desc: '淬炼金刚不坏之身，气血与防御极为厚实，能在前排屹立不倒并以重拳击溃强敌。',
      passive: { name: '金刚道体', desc: '气血 +18%、双防 +12%；每次受到近战/直接攻击后反震 12% 伤害。' },
      skills: [
        { id: 'pro_guard_1', name: '崩山劲', type: 'damage', phase: '土', kind: 'phy', mp: 13, cd: 1, unlock: 1, coef: 1.50, selfShield: 0.08, desc: '沉雄土劲击敌，同时为自己附加气血护盾。' },
        { id: 'pro_guard_2', name: '金钟罩', type: 'buff', phase: '土', mp: 22, cd: 3, unlock: 3, buffs: ['defUp', 'taunt'], shield: 0.24, desc: '厚土罡气化作金钟，获得护盾、护体与镇岳。' },
        { id: 'pro_guard_3', name: '震天撼地', type: 'aoe', phase: '土', kind: 'phy', mp: 36, cd: 4, unlock: 7, coef: 1.30, status: { id: 'hun', chance: 0.42, turns: 2 }, desc: '脚踏乾坤震裂大地，群伤并概率令敌迷魂。' }
      ]
    },
    {
      id: 'healer', name: '千机灵医', role: '续航净化 · 蛊毒秘术', icon: '医', affinity: '木',
      desc: '行走江湖的奇门医者，熟稔草木灵性与针石蛊术，能救人于垂死，也能杀人于无形。',
      passive: { name: '百草通灵', desc: '法攻 +12%、治疗效果 +28%；战斗开始时令自己与灵宠获得少量护盾。' },
      skills: [
        { id: 'pro_heal_1', name: '回春诀', type: 'heal', phase: '木', mp: 18, cd: 1, unlock: 1, heal: 0.26, cleanse: 1, desc: '青木生机入体，回复气血并净化一个负面。' },
        { id: 'pro_heal_2', name: '蚀骨毒雾', type: 'aoe', phase: '木', kind: 'mag', mp: 25, cd: 2, unlock: 3, coef: 0.82, status: { id: 'du', chance: 0.66, turns: 4 }, desc: '洒出蚀骨药粉，群体法伤并高概率施加蛊毒。' },
        { id: 'pro_heal_3', name: '百草仙灵阵', type: 'heal', phase: '木', mp: 38, cd: 4, unlock: 7, heal: 0.36, cleanse: 3, shield: 0.16, buffs: ['regen'], desc: '百草仙阵复苏，大幅回血、净化三项负面并加护盾。' }
      ]
    }
  ];

  var PET_TEMPLATES = {
    '日': { id: 'pet_sun', name: '金乌雏', phase: '日', role: '阳火爆发', skill: '金乌真火', skillType: 'damage', kind: 'mag', coef: 1.48, status: { id: 'burn', chance: 0.8, turns: 3 }, hp: 1.0, atk: 1.05, def: 0.85, desc: '由太阳精火孕育的小神禽，羽色赤金，喷吐不熄真火。' },
    '月': { id: 'pet_moon', name: '望月灵狐', phase: '月', role: '蚀灵回蓝', skill: '月魄凝华', skillType: 'damage', kind: 'mag', coef: 1.26, status: { id: 'shi', chance: 0.85, turns: 3 }, restoreMp: 0.10, hp: 0.92, atk: 1.08, def: 0.88, desc: '常于月下对影拜月的灵狐，能为主人牵引月华、回复法力。' },
    '金': { id: 'pet_metal', name: '啸金剑虎', phase: '金', role: '物理封窍', skill: '虎啸断金', skillType: 'damage', kind: 'phy', coef: 1.52, status: { id: 'feng', chance: 0.38, turns: 2 }, hp: 1.0, atk: 1.16, def: 0.95, desc: '吞金铁长大的异种剑虎，虎啸声中藏着锁脉剑气。' },
    '木': { id: 'pet_wood', name: '青梧灵鹿', phase: '木', role: '灵疗回春', skill: '青木回春', skillType: 'heal', kind: 'mag', heal: 0.24, status: null, hp: 1.12, atk: 0.90, def: 1.0, desc: '栖于千年梧桐的灵鹿，鹿角生有青芽，可为人祛伤续命。' },
    '水': { id: 'pet_water', name: '玄冰幼螭', phase: '水', role: '群体寒冰', skill: '玄冰吐息', skillType: 'aoe', kind: 'mag', coef: 0.88, status: { id: 'bing', chance: 0.30, turns: 1 }, hp: 1.05, atk: 1.02, def: 1.06, desc: '生于寒潭深穴的小龙螭，一口寒息便能凝水成冰。' },
    '火': { id: 'pet_fire', name: '赤羽火雀', phase: '火', role: '灼烧群攻', skill: '流火千翎', skillType: 'aoe', kind: 'mag', coef: 0.92, status: { id: 'burn', chance: 0.55, turns: 3 }, hp: 0.90, atk: 1.14, def: 0.86, desc: '烈焰梧桐上的火雀，振翅间万千火羽散落如雨。' },
    '土': { id: 'pet_earth', name: '负岳玄龟', phase: '土', role: '护主迷魂', skill: '厚土镇魂', skillType: 'damage', kind: 'phy', coef: 1.12, status: { id: 'hun', chance: 0.38, turns: 2 }, ownerShield: 0.10, hp: 1.25, atk: 0.92, def: 1.22, desc: '背甲如古老山岳的玄龟，行动沉稳，最善护主。' }
  };

  var REGIONS = [
    {
      id: 'qingniu', name: '青牛镇郊', phase: '木', minLevel: 1, maxLevel: 5, unlock: 1, scene: '古柳成荫，溪声潺潺，村外妖物却日渐躁动。',
      pool: ['m_wood_imp', 'm_water_snake', 'm_earth_boar'], boss: 'b_qingniu'
    },
    {
      id: 'chisha', name: '赤砂古道', phase: '火', minLevel: 3, maxLevel: 8, unlock: 3, scene: '残阳如血，赤砂漫卷，废弃驿站里阴火通明。',
      pool: ['m_fire_bat', 'm_sun_lizard', 'm_metal_scorpion'], boss: 'b_chisha'
    },
    {
      id: 'duanjin', name: '断金峡谷', phase: '金', minLevel: 6, maxLevel: 11, unlock: 6, scene: '两壁如剑削，金铁交鸣之声昼夜不绝。',
      pool: ['m_metal_scorpion', 'm_earth_golem', 'm_sun_hawk'], boss: 'b_duanjin'
    },
    {
      id: 'ruoshui', name: '弱水寒泽', phase: '水', minLevel: 9, maxLevel: 15, unlock: 9, scene: '雾锁千里寒泽，水面不浮鹅毛，玄冰暗藏杀机。',
      pool: ['m_water_serpent', 'm_moon_bat', 'm_wood_venus'], boss: 'b_ruoshui'
    },
    {
      id: 'houtu', name: '厚土荒原', phase: '土', minLevel: 12, maxLevel: 18, unlock: 12, scene: '黄土连天，古老战魂在残破的烽燧间游荡。',
      pool: ['m_earth_general', 'm_metal_guard', 'm_wood_treant'], boss: 'b_houtu'
    },
    {
      id: 'fusang', name: '扶桑日谷', phase: '日', minLevel: 16, maxLevel: 22, unlock: 16, scene: '神树栖金乌，岩浆与金辉交织成白日永昼。',
      pool: ['m_sun_crow', 'm_fire_kirin', 'm_earth_censor'], boss: 'b_fusang'
    },
    {
      id: 'guanghan', name: '广寒月墟', phase: '月', minLevel: 20, unlock: 20, maxLevel: 26, scene: '星河倒悬，断壁残垣间回荡着太阴古祭之音。',
      pool: ['m_moon_weaver', 'm_water_phantom', 'm_metal_autumn'], boss: 'b_guanghan'
    },
    {
      id: 'guixu', name: '七曜归墟', phase: '日', minLevel: 25, maxLevel: 35, unlock: 25, scene: '天地尽头之海眼，七相乱流在此归一，上古魔神窥伺人间。',
      pool: ['m_chaos_sun', 'm_chaos_moon', 'm_chaos_five'], boss: 'b_guixu'
    }
  ];

  var MONSTERS = {
    m_wood_imp: { name: '青藤小妖', phase: '木', kind: 'phy', hp: 1.0, atk: 1.0, def: 0.9, spd: 0.95, ai: 'poison', lore: '吸饮山精雾气成精的青藤，藤鞭带刺。' },
    m_water_snake: { name: '碧溪寒蛟', phase: '水', kind: 'mag', hp: 0.92, atk: 1.04, def: 0.9, spd: 1.06, ai: 'ice', lore: '溪泽中修行的青鳞小蛟，吐息带寒。' },
    m_earth_boar: { name: '獠牙岩彘', phase: '土', kind: 'phy', hp: 1.2, atk: 0.98, def: 1.12, spd: 0.86, ai: 'rage', lore: '皮糙肉厚，冲撞之势如同山石滚动。' },

    m_fire_bat: { name: '赤焰火蝠', phase: '火', kind: 'mag', hp: 0.88, atk: 1.10, def: 0.86, spd: 1.18, ai: 'fire', lore: '栖居废驿梁上的火蝠，善喷阴火。' },
    m_sun_lizard: { name: '日砂蜥王', phase: '日', kind: 'phy', hp: 1.04, atk: 1.08, def: 1.0, spd: 1.05, ai: 'sun', lore: '背甲吸满阳曜之气，双眼能射出刺目金光。' },
    m_metal_scorpion: { name: '金尾毒蝎', phase: '金', kind: 'phy', hp: 0.98, atk: 1.12, def: 1.04, spd: 1.02, ai: 'seal', lore: '尾钩坚硬胜铁，一蛰便能麻人经脉。' },

    m_earth_golem: { name: '断岳石傀', phase: '土', kind: 'phy', hp: 1.28, atk: 1.0, def: 1.2, spd: 0.78, ai: 'confuse', lore: '上古剑派遗弃的守山石人，核心仍有余温。' },
    m_sun_hawk: { name: '掠阳金雕', phase: '日', kind: 'phy', hp: 0.95, atk: 1.15, def: 0.92, spd: 1.24, ai: 'sun', lore: '峡谷上空盘旋的猛禽，俯冲快如闪电。' },

    m_water_serpent: { name: '玄渊冰蟒', phase: '水', kind: 'mag', hp: 1.08, atk: 1.10, def: 1.04, spd: 1.02, ai: 'ice', lore: '盘踞弱水深处的巨蟒，鳞片似千年玄冰。' },
    m_moon_bat: { name: '蚀月冥蝠', phase: '月', kind: 'mag', hp: 0.92, atk: 1.12, def: 0.92, spd: 1.15, ai: 'drain', lore: '吸食月华与法力而生的幽蝠。' },
    m_wood_venus: { name: '泽兰妖姬', phase: '木', kind: 'mag', hp: 0.94, atk: 1.08, def: 0.95, spd: 1.0, ai: 'poison', lore: '花开如美人面，香气中藏着蚀骨剧毒。' },

    m_earth_general: { name: '黄土战魂', phase: '土', kind: 'phy', hp: 1.15, atk: 1.08, def: 1.10, spd: 0.96, ai: 'confuse', lore: '古战场不屈英魂所化，挥动生锈长戈。' },
    m_metal_guard: { name: '玄甲刀卫', phase: '金', kind: 'phy', hp: 1.1, atk: 1.12, def: 1.12, spd: 0.95, ai: 'seal', lore: '陪葬古冢的机关刀卫，刀刀直取要害。' },
    m_wood_treant: { name: '荒原古槐精', phase: '木', kind: 'mag', hp: 1.24, atk: 0.98, def: 1.08, spd: 0.82, ai: 'poison', lore: '吸饱战死者的血气，枯木亦成精怪。' },

    m_sun_crow: { name: '三足火乌', phase: '日', kind: 'mag', hp: 0.98, atk: 1.18, def: 0.95, spd: 1.18, ai: 'sun', lore: '金乌神鸟遗血所化，啼鸣如洪钟。' },
    m_fire_kirin: { name: '赤鬃火麟', phase: '火', kind: 'mag', hp: 1.08, atk: 1.16, def: 1.04, spd: 1.08, ai: 'fire', lore: '熔岩河边的瑞兽异种，脾性极为暴烈。' },
    m_earth_censor: { name: '熔金力士', phase: '土', kind: 'phy', hp: 1.30, atk: 1.10, def: 1.15, spd: 0.85, ai: 'rage', lore: '岩浆凝固成的魁梧巨灵，力能扛鼎。' },

    m_moon_weaver: { name: '寒月织梦者', phase: '月', kind: 'mag', hp: 0.95, atk: 1.16, def: 0.96, spd: 1.12, ai: 'drain', lore: '披银色轻纱的月墟残影，织出迷魂梦境。' },
    m_water_phantom: { name: '潮汐魅影', phase: '水', kind: 'mag', hp: 1.0, atk: 1.14, def: 1.0, spd: 1.10, ai: 'ice', lore: '月光在潮汐中折射出的无形水魅。' },
    m_metal_autumn: { name: '霜刃剑灵', phase: '金', kind: 'phy', hp: 1.02, atk: 1.20, def: 1.02, spd: 1.15, ai: 'seal', lore: '古剑残魂凝形，周身散发着深秋寒霜。' },

    m_chaos_sun: { name: '归墟曜灵', phase: '日', kind: 'mag', hp: 1.06, atk: 1.22, def: 1.05, spd: 1.14, ai: 'sun', lore: '七曜乱流孕育的光灵，能掌毁灭阳炎。' },
    m_chaos_moon: { name: '归墟月魔', phase: '月', kind: 'mag', hp: 1.02, atk: 1.20, def: 1.06, spd: 1.12, ai: 'drain', lore: '暗月背面的魔影，以吞噬灵力为乐。' },
    m_chaos_five: { name: '逆相魔蛟', phase: '火', kind: 'phy', hp: 1.22, atk: 1.20, def: 1.15, spd: 1.05, ai: 'confuse', lore: '逆乱七相而生的魔蛟，法相常在火土之间变幻。' },

    b_qingniu: { name: '千年槐木王', phase: '木', kind: 'mag', hp: 1.65, atk: 1.16, def: 1.10, spd: 0.92, ai: 'bossPoison', lore: '青牛镇外成精的千年古槐，根须遍及地下十里。', boss: true },
    b_chisha: { name: '赤砂火蛟尊', phase: '火', kind: 'mag', hp: 1.72, atk: 1.20, def: 1.10, spd: 1.06, ai: 'bossFire', lore: '盘踞赤砂古道的火蛟，吐息间地火喷涌。', boss: true },
    b_duanjin: { name: '白虎剑魔', phase: '金', kind: 'phy', hp: 1.68, atk: 1.26, def: 1.08, spd: 1.12, ai: 'bossSeal', lore: '以剑入魔的白虎精怪，剑气所指寸草不生。', boss: true },
    b_ruoshui: { name: '玄冥冰蛟后', phase: '水', kind: 'mag', hp: 1.78, atk: 1.22, def: 1.16, spd: 1.08, ai: 'bossIce', lore: '弱水寒泽之主，呼出的寒气可冻结江河。', boss: true },
    b_houtu: { name: '蚩尤兵主战魂', phase: '土', kind: 'phy', hp: 1.88, atk: 1.22, def: 1.20, spd: 1.0, ai: 'bossConfuse', lore: '上古兵主一缕不灭战意，仍在荒原上寻觅对手。', boss: true },
    b_fusang: { name: '十日金乌大尊', phase: '日', kind: 'mag', hp: 1.80, atk: 1.28, def: 1.12, spd: 1.16, ai: 'bossSun', lore: '扶桑神树顶端的远古神禽，双翼展开便如十日凌空。', boss: true },
    b_guanghan: { name: '太阴月宫妖后', phase: '月', kind: 'mag', hp: 1.82, atk: 1.30, def: 1.14, spd: 1.14, ai: 'bossMoon', lore: '月墟仙宫的主人，清冷面容下藏着噬灵秘法。', boss: true },
    b_guixu: { name: '混世七相魔神', phase: '土', kind: 'phy', hp: 2.05, atk: 1.34, def: 1.22, spd: 1.12, ai: 'bossChaos', lore: '七相失衡诞生的灭世魔神，身怀混元之力。', boss: true }
  };

  var SLOTS = {
    weapon: { name: '兵刃', icon: '刃' },
    head: { name: '头冠', icon: '冠' },
    robe: { name: '衣甲', icon: '甲' },
    pendant: { name: '佩饰', icon: '佩' },
    boots: { name: '靴履', icon: '履' }
  };

  var RARITIES = [
    { name: '凡品', color: '#b7b2a8', mult: 1.0, affixes: 0, price: 1 },
    { name: '良品', color: '#62c28e', mult: 1.16, affixes: 1, price: 1.6 },
    { name: '灵品', color: '#5aa9e6', mult: 1.36, affixes: 2, price: 2.7 },
    { name: '仙品', color: '#b184f5', mult: 1.62, affixes: 3, price: 4.6 },
    { name: '神品', color: '#f0a64b', mult: 1.95, affixes: 4, price: 8 }
  ];

  var ITEM_NAMES = {
    '日': { weapon: ['金乌剑', '旸谷刀', '曜阳杵'], head: ['鎏金日冠', '赤霞巾'], robe: ['赤乌法袍', '烈阳战衣'], pendant: ['日精石坠', '扶桑玉佩'], boots: ['逐日履', '踏阳靴'] },
    '月': { weapon: ['寒月钩', '望舒笛', '弦月刃'], head: ['广寒银冠', '月纱帷帽'], robe: ['太阴羽衣', '霜月长袍'], pendant: ['月魄珠', '玄蟾珮'], boots: ['踏月无痕履', '霜华靴'] },
    '金': { weapon: ['断岳重剑', '庚金剑', '破锋刀'], head: ['百炼金盔', '鎏银束发冠'], robe: ['玄金鳞甲', '剑魄软甲'], pendant: ['白虎牙坠', '锐金符牌'], boots: ['追风金缕靴', '铁脊战靴'] },
    '木': { weapon: ['青藤杖', '百草灵剑', '建木笛'], head: ['青帝木叶冠', '翠竹笠'], robe: ['万木灵袍', '青萝仙衣'], pendant: ['千年木心佩', '回春灵珠'], boots: ['生风草履', '青云布鞋'] },
    '水': { weapon: ['沧澜法剑', '玄冰刺', '弱水宝珠'], head: ['寒螭角冠', '玄水玉簪'], robe: ['沧澜水纹袍', '玄冰蚕丝甲'], pendant: ['定海珠', '寒潭月珀'], boots: ['凌波微步靴', '踏浪履'] },
    '火': { weapon: ['赤炎刀', '离火剑', '红莲灯杖'], head: ['火云冠', '赤霞护额'], robe: ['火浣布袍', '赤焰战甲'], pendant: ['烈焰赤珠', '火灵玉珏'], boots: ['风火轮靴', '踏焰履'] },
    '土': { weapon: ['镇岳山锤', '厚土拳套', '崩山斧'], head: ['不动明王冠', '玄岩铁盔'], robe: ['厚土宝甲', '山岳重铠'], pendant: ['息壤灵珠', '镇山石佩'], boots: ['踏岳战靴', '黄巾力士靴'] }
  };

  var CONSUMABLES = {
    heal: { id: 'heal', name: '金疮药', phase: '木', price: 60, desc: '恢复自身最大气血的38%，并额外回复少量气血。', icon: '药' },
    mana: { id: 'mana', name: '聚灵散', phase: '水', price: 55, desc: '恢复最大法力的45%，灵台清明。', icon: '露' },
    cure: { id: 'cure', name: '清心符', phase: '月', price: 90, desc: '净化自身全部负面状态（含封、冰、眠、毒、混等）。', icon: '符' },
    revivePet: { id: 'revivePet', name: '回魂丹', phase: '日', price: 110, desc: '令阵亡灵宠立即重返战场，并恢复50%气血。', icon: '丹' },
    rope: { id: 'rope', name: '缚灵索', phase: '金', price: 140, desc: '在非首领战斗中尝试捕捉敌方灵怪为灵宠（目标气血越低越易成功）。', icon: '索' },
    petExp: { id: 'petExp', name: '灵兽丹', phase: '土', price: 100, desc: '在灵宠界面喂养灵宠，立即增加100点灵宠经验。', icon: '丸' },
    fireBomb: { id: 'fireBomb', name: '爆炎符', phase: '火', price: 95, desc: '战斗中掷向当前目标造成火相法术伤害并高概率灼烧；即使被封窍也能使用。', icon: '火' }
  };

  var QUESTS = [
    { id: 'q1', phase: '木', name: '初入仙途', desc: '赢得 2 场战斗', metric: 'wins', target: 2, reward: { gold: 320, exp: 120, potential: 25, dao: 4 }, text: '灵石×320、潜能×25、道行+4年' },
    { id: 'q2', phase: '火', name: '七相试法', desc: '在战斗中以相性克制命中敌人 5 次', metric: 'restraints', target: 5, reward: { gold: 480, dao: 10, itemPhase: '月', rarity: 2 }, text: '灵石×480、道行+10年、灵品装备' },
    { id: 'q3', phase: '土', name: '灵兽初长', desc: '任意灵宠达到 5 级', metric: 'petLevel5', target: 1, reward: { gold: 420, consumables: { petExp: 3, heal: 4 }, potential: 30 }, text: '灵兽丹×3、金疮药×4、灵石×420' },
    { id: 'q4', phase: '金', name: '百炼成钢', desc: '任意一件装备强化至 +3', metric: 'enhance3', target: 1, reward: { gold: 700, potential: 60, consumables: { rope: 2 } }, text: '灵石×700、潜能×60、缚灵索×2' },
    { id: 'q5', phase: '水', name: '降妖除魔', desc: '累计击败 25 名敌人（含灵宠击杀）', metric: 'kills', target: 25, reward: { gold: 900, dao: 25, itemPhase: '金', rarity: 2 }, text: '灵石×900、道行+25年、灵品装备' },
    { id: 'q6', phase: '月', name: '缚灵通灵', desc: '成功结契捕捉 1 只灵宠（战斗中用缚灵索）', metric: 'captures', target: 1, reward: { gold: 800, dao: 18, consumables: { rope: 4, petExp: 3 } }, text: '缚灵索×4、灵兽丹×3、道行+18年' },
    { id: 'q7', phase: '日', name: '镇妖登楼', desc: '镇妖塔通过第 5 层', metric: 'tower', target: 5, reward: { gold: 1500, dao: 40, fixedItem: 'towerSword' }, text: '仙品兵刃【七曜镇妖剑】、道行+40年' },
    { id: 'q8', phase: '土', name: '首领猎手', desc: '击败任意区域首领 2 次', metric: 'bossKills', target: 2, reward: { gold: 2200, dao: 55, itemPhase: '日', rarity: 3 } , text: '仙品装备、道行+55年、灵石×2200' },
    { id: 'q9', phase: '日', name: '七相归元', desc: '人物达到 25 级，且拥有至少 4 种不同相性的灵宠', metric: 'ascend', target: 1, reward: { gold: 5000, dao: 100, fixedItem: 'crownSeven' }, text: '神品头冠【混元七曜冠】、道行+100年、灵石×5000' }
  ];

  var TITLES = [
    { id: 'novice', phase: '木', name: '初入仙途', desc: '气血上限 +3%', bonus: { hpPct: 0.03 }, condition: '初始称号' },
    { id: 'slayer', phase: '金', name: '降妖真人', desc: '物理与法术攻击 +3%', bonus: { atkPct: 0.03 }, condition: '累计击败 30 名敌人', check: 'slayer' },
    { id: 'daoist', phase: '月', name: '道行高深', desc: '全障碍抗性 +6%', bonus: { resistAll: 0.06 }, condition: '道行达到 160 年', check: 'daoist' },
    { id: 'seven', phase: '日', name: '七相通玄', desc: '所有相性功法伤害 +4%', bonus: { allPhaseDmg: 0.04 }, condition: '七相相性修炼点合计达到 35', check: 'seven' },
    { id: 'tower', phase: '土', name: '镇塔天尊', desc: '暴击率 +4%', bonus: { crit: 4 }, condition: '镇妖塔最高通过第 10 层', check: 'tower' }
  ];

  var FATES = [
    { id: 'daogu', phase: '木', name: '天生道骨', desc: '初始道行 +15 年，升级额外获得 2 年道行。', mods: { dao: 15 } },
    { id: 'jianxin', phase: '金', name: '剑心通明', desc: '暴击率 +5%，物理攻击 +4%。', mods: { crit: 5, atkPct: 0.04 } },
    { id: 'lingchong', phase: '月', name: '万灵亲近', desc: '初始灵宠高 3 级，捕捉成功率 +15%。', mods: { petBonus: 3, capture: 0.15 } },
    { id: 'mingyu', phase: '日', name: '混元灵胎', desc: '气血与法力上限各 +8%，初始灵石 +500。', mods: { hpPct: 0.08, mpPct: 0.08, gold: 500 } }
  ];

  var EVENTS = [
    {
      id: 'stele', title: '无相古碑', phase: '土',
      text: '荒草深处立着一块斑驳古碑，碑面没有文字，只有日、月与五行轮转的光痕。你伸手触碰时，指尖传来细微的震颤。',
      options: [
        { label: '盘膝参悟碑文', hint: '稳妥获得道行与潜能', effect: 'meditate' },
        { label: '以精血强行拓印', hint: '冒险换取稀有装备，可能受伤', effect: 'bloodRubbing' },
        { label: '留下灵石供奉后离去', hint: '花费 100 灵石，换取代币与灵宠经验', effect: 'offer' }
      ]
    },
    {
      id: 'spring', title: '七色灵泉', phase: '水',
      text: '月光落进一眼清泉，泉水竟分别呈现出日金、月银与五色光华。泉边石碑刻着：「涤尘洗髓，各凭机缘」。',
      options: [
        { label: '沐浴灵泉', hint: '完全恢复状态，获得灵气护体', effect: 'bathe' },
        { label: '装瓶出售泉水', hint: '获得一笔灵石', effect: 'sellWater' },
        { label: '以泉水喂养随行灵宠', hint: '出战灵宠获得大量经验', effect: 'petSpring' }
      ]
    },
    {
      id: 'merchant', title: '神秘行脚商', phase: '金',
      text: '戴斗笠的胖商人拦住去路，神秘兮兮地掀开布包：里面既有流光溢彩的法宝，也有几枚圆滚滚的灵兽卵。',
      options: [
        { label: '花 380 灵石买「盲盒法器」', hint: '随机获得一件高概率灵品以上的装备', effect: 'buyMystery' },
        { label: '花 300 灵石买「异域灵宠蛋」', hint: '孵化一只随机相性的灵宠', effect: 'buyEgg' },
        { label: '拱手婉拒', hint: '商人也送你一点情报（道行+2年）', effect: 'chat' }
      ]
    }
  ];

  var DATA = {
    VERSION: 1,
    PHASE_ORDER: PHASE_ORDER,
    PHASES: PHASES,
    STATUS: STATUS,
    SECTS: SECTS,
    SECT_SKILLS: SECT_SKILLS,
    PROFESSIONS: PROFESSIONS,
    PET_TEMPLATES: PET_TEMPLATES,
    REGIONS: REGIONS,
    MONSTERS: MONSTERS,
    SLOTS: SLOTS,
    RARITIES: RARITIES,
    ITEM_NAMES: ITEM_NAMES,
    CONSUMABLES: CONSUMABLES,
    QUESTS: QUESTS,
    TITLES: TITLES,
    FATES: FATES,
    EVENTS: EVENTS
  };

  root.GAME_DATA = DATA;
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
