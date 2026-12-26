/* 《七相仙录》界面与交互层 */
(function () {
  'use strict';

  var E = window.GameEngine;
  var S = window.GameSocial;
  var D = window.GAME_DATA;
  var A = window.GAME_ASSETS || { portraits: {}, pets: {} };
  var PHASE_ASCII = { '日': 'sun', '月': 'moon', '金': 'metal', '木': 'wood', '水': 'water', '火': 'fire', '土': 'earth' };
  var SAVE_KEY = 'qixiang_xianlu_save_v1';
  var SOUND_KEY = 'qixiang_xianlu_sound';

  var NAME_POOL = ['青冥子', '抱朴道人', '扶摇客', '观澜生', '玄霄子', '赤松子', '云梦散人', '临渊', '栖霞客', '长庚', '听雪楼主', '牧云子', '枕星河', '沧浪客'];
  var STAT_NAMES = { hp: '气血', mp: '法力', atk: '物攻', matk: '法攻', def: '防御', mdef: '法防', spd: '速度', crit: '暴击', dodge: '闪避' };
  var SKILL_TYPE_NAMES = { damage: '单攻', aoe: '群攻', control: '封控', controlAoe: '群控', buff: '增益', heal: '疗愈', ultimate: '奥义' };
  var ATTR_INFO = [
    { key: 'con', name: '体魄', desc: '气血、双防' },
    { key: 'int', name: '灵力', desc: '法力、法攻' },
    { key: 'str', name: '力道', desc: '物理攻击' },
    { key: 'agi', name: '身法', desc: '速度、暴击' }
  ];

  var state = null;
  var ui = {
    tab: 'battle',
    logFilter: 'all',
    bagPhase: 'all', bagSlot: 'all', bagSort: 'rarity',
    skillOrigin: 'all',
    codexPhase: '日',
    lastLogId: null,
    lastMode: 'normal',
    auto: false,
    autoTimer: null,
    sound: true,
    modalOpen: false,
    confirmCb: null,
    ob: null,
    socialSub: 'world',
    selectedFriend: null,
    giftPanel: false,
    marketTab: 'buy'
  };

  try { ui.sound = localStorage.getItem(SOUND_KEY) !== 'off'; } catch (err) {}

  // ---------------- 基础工具 ----------------
  function esc(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function fmt(n) {
    n = Math.round(Number(n) || 0);
    if (n >= 100000000) return (n / 100000000).toFixed(1) + '亿';
    if (n >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1) + '万';
    return String(n);
  }
  function pct(cur, max) { return Math.max(0, Math.min(100, max > 0 ? (cur / max) * 100 : 0)); }
  function pc(p) { return D.PHASES[p] ? D.PHASES[p].color : '#d4b254'; }
  function ps(p) { return D.PHASES[p] ? D.PHASES[p].soft : 'rgba(212,178,84,.12)'; }
  function pBadge(p, suffix) {
    return '<span class="phase-badge" style="color:' + pc(p) + ';background:' + ps(p) + ';border-color:' + pc(p) + '55">' + esc(p) + (suffix ? '·' + esc(suffix) : '') + '</span>';
  }
  function bar(cur, max, cls) {
    return '<div class="bar ' + (cls || 'bar-hp') + '"><i style="width:' + pct(cur, max).toFixed(1) + '%"></i></div>';
  }
  function statusHtml(statusObj, shield) {
    var out = '';
    Object.keys(statusObj || {}).forEach(function (k) {
      var s = statusObj[k];
      var meta = D.STATUS[k];
      if (!s || s.turns <= 0 || !meta) return;
      out += '<span class="status-chip" style="color:' + meta.color + ';border-color:' + meta.color + '55;background:' + meta.color + '18" title="' + esc(meta.name + '：' + meta.desc) + '">' + esc(meta.short) + ' ' + s.turns + '</span>';
    });
    if (shield > 0) out += '<span class="status-chip" style="color:#9dd6ff;border-color:#9dd6ff55;background:rgba(157,214,255,.1)" title="护盾会优先吸收受到的伤害">盾 ' + Math.round(shield) + '</span>';
    return out || '<span class="status-empty">气息平稳</span>';
  }
  function portraitDiv(phase, cls) {
    var key = PHASE_ASCII[phase] || 'sun';
    return '<div class="portrait-art portrait-art-p-' + key + ' ' + (cls || '') + '" role="img" aria-label="' + esc(phase) + '相修士立绘"></div>';
  }
  function petArtDiv(phase, cls) {
    var key = PHASE_ASCII[phase] || 'sun';
    return '<div class="pet-art pet-art-p-' + key + ' ' + (cls || '') + '" role="img" aria-label="' + esc(phase) + '相灵宠立绘"></div>';
  }

  function phaseSigil(p, small) {
    var paths = {
      '日': '<circle cx="24" cy="24" r="8" fill="none" stroke-width="2.4"/><path d="M24 3v6M24 39v6M3 24h6M39 24h6M9 9l4.3 4.3M34.7 34.7L39 39M39 9l-4.3 4.3M13.3 34.7L9 39" stroke-width="2.4" stroke-linecap="round"/>',
      '月': '<path d="M29 7a17.5 17.5 0 1 0 12 29A14 14 0 0 1 29 7z" fill="currentColor" fill-opacity=".28" stroke-width="2"/>',
      '金': '<path d="M24 4l6 13-3 17h-6l-3-17z M14 33h20 M24 33v11" fill="none" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>',
      '木': '<path d="M38 10C20 10 10 20 12 38c18 2 28-10 26-28z M12 38L32 18" fill="currentColor" fill-opacity=".2" stroke-width="2.2" stroke-linecap="round"/>',
      '水': '<path d="M24 5C16 17 11 23 11 30a13 13 0 0 0 26 0C37 23 32 17 24 5z" fill="currentColor" fill-opacity=".2" stroke-width="2"/><path d="M17 31c3 3 7 4 12 1" fill="none" stroke-width="2" stroke-linecap="round"/>',
      '火': '<path d="M25 5c3 11 14 15 12 26-1 8-7 12-13 12S11 38 11 31c0-7 5-11 7-16 2 5 5 6 7 8-1-7-2-12 0-18z" fill="currentColor" fill-opacity=".26" stroke-width="2" stroke-linejoin="round"/>',
      '土': '<path d="M6 38L19 13l7 14 5-8 11 19z M15 38l4-10 5 10" fill="currentColor" fill-opacity=".2" stroke-width="2.2" stroke-linejoin="round"/>'
    };
    return '<svg class="phase-sigil ' + (small ? 'phase-sigil-sm' : '') + '" viewBox="0 0 48 48" style="color:' + pc(p) + '" aria-hidden="true"><g fill="none" stroke="currentColor">' + (paths[p] || paths['日']) + '</g></svg>';
  }

  function enemyCrestHtml(e) {
    return '<div class="enemy-crest ' + (e.boss ? 'boss-crest' : '') + '" style="color:' + pc(e.phase) + ';border-color:' + pc(e.phase) + '99;background:radial-gradient(circle at 50% 35%,' + ps(e.phase) + ',rgba(9,15,22,.95) 75%)">' +
      '<div class="crest-sigil">' + phaseSigil(e.phase) + '</div><div class="crest-char">' + e.phase + '</div></div>';
  }

  function unitStatusClasses(statusObj) {
    var cls = '';
    if (!statusObj) return cls;
    if (statusObj.bing) cls += ' status-frozen';
    if (statusObj.feng) cls += ' status-sealed';
    if (statusObj.sleep) cls += ' status-sleeping';
    if (statusObj.burn || statusObj.du) cls += ' status-burning';
    return cls;
  }

  function injectAssetStyles() {
    var css = '.portrait-art,.pet-art{background-size:cover;background-repeat:no-repeat;background-color:#121d28;}\n' +
      '.portrait-art{background-position:center 18%;}\n.pet-art{background-position:center;}\n';
    D.PHASE_ORDER.forEach(function (p) {
      var k = PHASE_ASCII[p];
      if (A.portraits && A.portraits[p]) {
        css += '.portrait-art-p-' + k + '{background-image:url("' + A.portraits[p] + '");}\n';
        css += '.battle-stage-art-p-' + k + '{--stage-art:url("' + A.portraits[p] + '");}\n';
      }
      if (A.pets && A.pets[p]) css += '.pet-art-p-' + k + '{background-image:url("' + A.pets[p] + '");}\n';
    });
    if (A.cosmos) {
      css += '.cosmos-art{background-image:url("' + A.cosmos + '");background-size:cover;background-position:center;}\n';
    }
    if (A.egg) css += '.egg-art{background-image:url("' + A.egg + '");background-size:cover;background-position:center;}\n';
    if (A.hero) {
      css += '.region-hero.art-bg-hero{background-image:linear-gradient(90deg,rgba(9,15,22,.95) 0%,rgba(10,18,26,.82) 45%,rgba(10,18,26,.22) 100%),url("' + A.hero + '");background-size:cover;background-position:center 46%;}\n';
      css += '.ob-hero.art-bg-hero{background-image:linear-gradient(180deg,rgba(10,17,25,.42) 0%,rgba(15,23,31,.92) 86%),url("' + A.hero + '");background-size:cover;background-position:center 42%;}\n';
      css += '.battle-stage{background-image:linear-gradient(180deg,rgba(13,21,30,.84),rgba(11,18,26,.94)),url("' + A.hero + '");background-size:cover;background-position:center;}\n';
    }
    var tag = document.createElement('style');
    tag.id = 'qx-asset-styles';
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  function counterPhases(p) {
    return D.PHASE_ORDER.filter(function (x) { return D.PHASES[x].controls.indexOf(p) !== -1; });
  }
  function itemPower(it) {
    if (!it) return 0;
    var s = E.itemStats(it);
    var v = (s.atk || 0) * 1.05 + (s.matk || 0) * 1.05 + (s.hp || 0) * 0.14 + (s.mp || 0) * 0.04 + (s.def || 0) * 1.1 + (s.mdef || 0) * 1.1 + (s.spd || 0) * 1.5 + (s.crit || 0) * 4 + (s.dodge || 0) * 2;
    (it.affixes || []).forEach(function (a) { v += (a.value || 0) * 115; });
    return Math.round(v);
  }
  function itemStatLine(it) {
    var s = E.itemStats(it);
    return Object.keys(s).filter(function (k) { return s[k]; }).map(function (k) {
      return STAT_NAMES[k] + ' +' + (k === 'crit' || k === 'dodge' ? (+s[k]).toFixed(1) : Math.round(s[k]));
    }).join('　');
  }

  // ---------------- 音效（Web Audio 合成，无外部资源） ----------------
  var audioCtx = null;
  function playTone(kind) {
    if (!ui.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var now = audioCtx.currentTime;
      function note(freq, start, dur, type, vol) {
        var osc = audioCtx.createOscillator(), g = audioCtx.createGain();
        osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, now + start);
        g.gain.setValueAtTime(0.0001, now + start);
        g.gain.exponentialRampToValueAtTime(vol || 0.045, now + start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(now + start); osc.stop(now + start + dur + 0.02);
      }
      if (kind === 'win') { note(523, 0, .18, 'triangle'); note(659, .09, .2, 'triangle'); note(784, .18, .34, 'triangle'); }
      else if (kind === 'loss') { note(240, 0, .25, 'sawtooth', .03); note(170, .16, .38, 'sawtooth', .025); }
      else if (kind === 'crit') { note(740, 0, .09, 'square', .025); note(980, .04, .12, 'triangle', .03); }
      else if (kind === 'click') note(520, 0, .055, 'sine', .018);
      else note(440, 0, .1, 'triangle', .022);
    } catch (err) {}
  }

  // ---------------- 存档 ----------------
  function persist(silent) {
    if (!state) return;
    try {
      var raw = JSON.stringify(state, function (k, v) { return k.charAt(0) === '_' ? undefined : v; });
      localStorage.setItem(SAVE_KEY, raw);
      var el = document.getElementById('save-state');
      if (el) {
        var t = new Date();
        el.textContent = '已保存 ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0');
      }
    } catch (err) {
      if (!silent) toast('本地存档写入失败：' + err.message, false);
    }
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return E.normalizeState(JSON.parse(raw));
    } catch (err) { return null; }
  }

  if (window.BattleVFX) BattleVFX.setSound(ui.sound);

  function toast(msg, ok) {
    var root = document.getElementById('toast-root');
    var el = document.createElement('div');
    el.className = 'toast ' + (ok === false ? 'err' : ok === true ? 'ok' : '');
    el.textContent = msg;
    while (root.children.length >= 3) root.removeChild(root.firstChild);
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0'; el.style.transform = 'translateX(12px)'; el.style.transition = 'all .25s';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 3100);
  }

  function notifyResult(res, silentOk) {
    if (!res) return false;
    if (res.msg) toast(res.msg, res.ok !== false);
    return res.ok !== false;
  }

  // ---------------- 弹窗 ----------------
  function openModal(opts) {
    var root = document.getElementById('modal-root');
    ui.modalOpen = true;
    root.innerHTML = '<div class="modal-card">' +
      '<div class="modal-head"><div><h2>' + esc(opts.title || '提示') + '</h2>' + (opts.subtitle ? '<div class="muted small mt-6">' + esc(opts.subtitle) + '</div>' : '') + '</div>' +
      (opts.closable === false ? '' : '<button class="close-btn" data-action="close-modal" aria-label="关闭">×</button>') + '</div>' +
      '<div class="modal-body">' + (opts.html || '') + '</div></div>';
    root.classList.remove('hidden');
  }

  function closeModal() {
    ui.modalOpen = false; ui.confirmCb = null;
    var root = document.getElementById('modal-root');
    root.classList.add('hidden'); root.innerHTML = '';
  }

  function confirmDialog(title, text, onYes, yesLabel) {
    ui.confirmCb = onYes;
    openModal({
      title: title,
      html: '<p style="margin-top:0;color:var(--text-dim)">' + esc(text) + '</p>' +
        '<div class="btn-row" style="justify-content:flex-end;margin-top:18px">' +
        '<button class="btn" data-action="close-modal">取消</button>' +
        '<button class="btn btn-cinnabar" data-action="confirm-yes">' + esc(yesLabel || '确认') + '</button></div>'
    });
  }

  function openHelp() {
    openModal({
      title: '《七相仙录》修行指南',
      subtitle: '纯单机文字回合制 · 所有数据离线保存在本机浏览器',
      html:
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">一、七相克制与地脉</b><p class="dim small">五行古克：<b>金克木、木克土、土克水、水克火、火克金</b>。<br>日月外曜：<b>日克金、月</b>（烈阳烁金、骄阳蚀月）；<b>月克火、日</b>（寒月熄火、月蚀蔽日），日月相冲则两相互克。同相伤害 ×1.08，克制 ×1.30，被克 ×0.80。当地地脉主相的技能伤害额外 +12%（敌我皆享）。</p></div>' +
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">二、门派 × 职业（共 28 种组合）</b><p class="dim small">门派决定你的<b>本相、门派功法、招牌障碍与门派被动</b>；职业决定属性倾向、战斗定位与专属绝技。人物的<b>普攻相性由手中兵刃决定</b>，而带「本相」标记的功法按门派相性结算——换一把不同相性的武器就能改变普攻克制对象。</p></div>' +
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">三、七相障碍与道行</b><p class="dim small">金【封窍】禁技能 · 木【蛊毒】持续伤血降防 · 水【寒冰】冻结，受击破冰 · 火【昏睡】沉睡，受击惊醒 · 土【迷魂】概率误击同伴或自己 · 日【曜盲】命中率降低 · 月【蚀灵】流失法力降法攻。<br><b>道行</b>越高，施展障碍的成算越稳、抵抗敌方障碍的能力越强；提升相性点与穿戴对应词条装备也能提高对应障碍成算。</p></div>' +
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">四、加点、相性与养成</b><p class="dim small">升级得 <b>5 属性点 + 1 相性点</b>。体魄加气血双防，灵力加法力法攻，力道加物攻，身法加速度暴击闪避。每点相性提供 <b>+2% 本相伤害、+1.2% 本相伤害抗性、+1.1% 对应障碍抗性</b>，并小幅提高对应障碍成算。潜能用于升功法，灵石用于买药、买装备与强化。</p></div>' +
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">五、灵宠、捕捉与自动历练</b><p class="dim small">灵宠每回合自动行动，可在战场右上切换策略：<b>灵技优先 / 普攻集火 / 护主护盾</b>。战斗中使用【缚灵索】可捕捉非首领敌人，先把目标打到半血以下成算更高。灵宠栏最多 14 只。<br>开启<b>自动历练</b>后，系统会智能吃药、解控、放功法，并在战斗间隙免费回城调息（镇妖塔、首领战请留意强度）。</p></div>' +
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">六、相性特效与画面</b><p class="dim small">战斗会按攻击的真实相性播放专属弹道、粒子、冲击环与音效，并显示伤害、暴击、护盾吸收和状态飘字。人物、灵宠与门派均配有原创国风立绘。顶栏【特效：全开 / 省电】可随时切换：省电档会大幅减少粒子和关闭震屏，适合低配电脑。</p></div>' +
        '<div class="info-card" style="margin-bottom:10px"><b class="gold serif">七、江湖社交 · 世界频道、道友与交易行</b><p class="dim small">这是<b>纯单机模拟江湖</b>，所有道友、世界频道消息与交易行情均随游戏世界在本地生成，无需联网或注册。<br><b>世界频道</b>会不定时传来道友闲谈与传檄公告，可点「结识」把陌生人加为道友，也可自己传音；<b>道友名录</b>支持拱手问候（每人每日 1 次）、私聊传音（每日前 5 条涨好感）、赠礼（灵石/丹药/装备，每日 3 次，按性格喜好加成好感）、论道切磋（每日 3 场）与邀约同行（好感 ≥20 可邀，下场战斗获护盾与攻势加持）。<br><b>交易行</b>可淘货、寄售背包装备（5% 手续费，定价越合理越易被道友买走）或交付江湖求购单（溢价收购）。<b>坊市商铺</b>新增「珍宝阁」，可兑换灵宠蛋、悟道灵丹、万年道香与盲盒法器。</p></div>' +
        '<p class="muted small">键盘操作：1 普攻，2~9 施展对应功法，空格 防御调息，A 开关自动历练。战斗中无法换装或回城；战败不会掉级，只会损失少量灵石。</p>'
    });
  }

  // ---------------- 创角界面 ----------------
  function randomName() { return E.pick(NAME_POOL) + E.randInt(1, 99); }

  function showOnboarding() {
    ui.auto = false;
    clearTimeout(ui.autoTimer);
    ui.ob = { name: NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)], sectId: 'metal', profId: 'swordsman', fateId: 'daogu', autoAlloc: true };
    renderOnboarding();
  }

  function renderOnboarding() {
    var root = document.getElementById('onboarding-root');
    var ob = ui.ob;
    var sectHtml = D.SECTS.map(function (s) {
      var active = ob.sectId === s.id;
      return '<button class="ob-sect-card ' + (active ? 'active' : '') + '" style="color:' + pc(s.phase) + ';border-color:' + (active ? pc(s.phase) : '') + '" data-ob="sect" data-id="' + s.id + '">' +
        '<div class="ob-sect-portrait">' + portraitDiv(s.phase) + '<span class="ob-phase-dot" style="background:' + ps(s.phase) + ';color:' + pc(s.phase) + ';border-color:' + pc(s.phase) + '">' + D.PHASES[s.phase].symbol + '</span></div>' +
        '<h4 style="color:var(--text)">' + esc(s.name) + '</h4>' +
        '<div>' + pBadge(s.phase, s.kind === 'phy' ? '物理' : '法术') + '</div>' +
        '<p class="mt-6">擅【' + D.PHASES[s.phase].statusName + '】</p></button>';
    }).join('');

    var profHtml = D.PROFESSIONS.map(function (p) {
      return '<button class="ob-option ' + (ob.profId === p.id ? 'active' : '') + '" data-ob="prof" data-id="' + p.id + '">' +
        '<div class="ob-prof-head">' + portraitDiv(p.affinity, 'ob-prof-thumb') + '<div class="grow"><div class="flex" style="justify-content:space-between"><h4><span class="tag tag-gold">' + p.icon + '</span> ' + esc(p.name) + '</h4>' + pBadge(p.affinity, '倾向') + '</div>' +
        '<div class="tiny gold mt-6">' + esc(p.role) + '</div></div></div>' +
        '<p class="mt-6">' + esc(p.desc) + '</p><p class="dim">被动：' + esc(p.passive.desc) + '</p></button>';
    }).join('');

    var fateHtml = D.FATES.map(function (f) {
      return '<button class="ob-option ' + (ob.fateId === f.id ? 'active' : '') + '" data-ob="fate" data-id="' + f.id + '">' +
        '<div class="flex" style="justify-content:space-between"><h4>' + esc(f.name) + '</h4>' + pBadge(f.phase) + '</div><p>' + esc(f.desc) + '</p></button>';
    }).join('');

    var selSect = D.SECTS.filter(function (s) { return s.id === ob.sectId; })[0];
    // 按三段步骤拼装完整创角卷轴
    root.innerHTML = '<div class="modal-backdrop"><div class="onboarding-shell">' +
      '<div class="ob-hero art-bg-hero"><div class="flex" style="justify-content:center">' + pBadge('日') + pBadge('月') + pBadge('金') + pBadge('木') + pBadge('水') + pBadge('火') + pBadge('土') + '</div>' +
      '<h1>七相仙录</h1><p>上古五行之外，日月升为外曜。七相失衡之年，择一门派、定一世道途。</p></div>' +
      '<div class="ob-steps">' +
        '<div class="between wrap"><div class="flex"><label class="serif gold">你的道号</label><input class="input" id="ob-name" maxlength="10" value="' + esc(ob.name) + '" placeholder="输入道号" /><button class="btn btn-sm" data-ob-action="random-name">随机道号</button></div><span class="muted small">无需联网 · 单机本地存档</span></div>' +
        '<div class="ob-section-title"><b>壹</b>择师门（决定本相、招牌障碍与门派神通）</div>' +
        '<div class="ob-sect-grid">' + sectHtml + '</div>' +
        '<div class="info-card mt-8" style="padding:9px 12px;background:' + ps(selSect.phase) + ';border-color:' + pc(selSect.phase) + '44"><div class="between wrap"><div><b class="serif" style="font-size:15px">' + esc(selSect.name) + '</b> <span class="muted">「' + esc(selSect.motto) + '」</span></div><span class="tag tag-gold">被动 · ' + esc(selSect.passive.name) + '</span></div><div class="small dim mt-6">' + esc(selSect.passive.desc) + '</div></div>' +
        '<div class="ob-section-title"><b>贰</b>定职业（决定属性成长、战斗定位与专属绝技）</div><div class="ob-card-grid">' + profHtml + '</div>' +
        '<div class="ob-section-title"><b>叁</b>悟命格（先天气运加成）</div><div class="ob-card-grid">' + fateHtml + '</div>' +
        '<div class="between wrap mt-12" style="padding-top:12px;border-top:1px solid var(--line)"><label class="small dim flex" style="cursor:pointer"><input type="checkbox" id="ob-auto" ' + (ob.autoAlloc ? 'checked' : '') + ' data-ob-change="auto" /> 入世时按职业推荐方案自动分配初始 10 点属性（之后可洗髓）</label>' +
        '<div class="btn-row"><button class="btn" data-ob-action="quick-random">随缘快速入世</button><button class="btn btn-primary" style="padding:10px 24px;font-size:15px" data-ob-action="start">踏入仙途</button></div></div>' +
      '</div></div></div>';
  }

  function finishOnboarding(quick) {
    if (quick) {
      ui.ob.sectId = E.pick(D.SECTS).id;
      ui.ob.profId = E.pick(D.PROFESSIONS).id;
      ui.ob.fateId = E.pick(D.FATES).id;
    }
    var input = document.getElementById('ob-name');
    var name = (input && input.value || ui.ob.name || '').trim();
    if (quick) name = E.pick(NAME_POOL);
    if (!name) { toast('请给自己取一个道号', false); return; }
    state = E.createCharacter({ name: name, sectId: ui.ob.sectId, profId: ui.ob.profId, fateId: ui.ob.fateId, autoAllocate: ui.ob.autoAlloc });
    ui.tab = 'battle'; ui.auto = false; ui.lastLogId = null;
    document.getElementById('onboarding-root').innerHTML = '';
    persist(true);
    renderAll();
    toast('道友「' + name + '」，欢迎来到七相仙途！建议先在左侧点「推荐加点」，或直接进入青牛镇郊历练。', true);
  }

  // ---------------- 顶部、左侧、右侧常驻面板 ----------------
  function renderChrome() {
    var st = E.calcStats(state);
    document.getElementById('top-resources').innerHTML =
      '<div class="res-pill"><span class="k">灵石</span><span class="v">' + fmt(state.gold) + '</span></div>' +
      '<div class="res-pill"><span class="k">潜能</span><span class="v">' + fmt(state.potential) + '</span></div>' +
      '<div class="res-pill"><span class="k">道行</span><span class="v">' + fmt(state.dao) + ' 年</span></div>' +
      '<div class="res-pill ' + (state.phasePool ? 'highlight' : '') + '"><span class="k">相性点</span><span class="v">' + state.phasePool + '</span></div>' +
      '<div class="res-pill ' + (state.statPoints ? 'highlight' : '') + '"><span class="k">属性点</span><span class="v">' + state.statPoints + '</span></div>';

    var mp = E.mainPhase(state);
    var sect = E.getSect(state), prof = E.getProf(state);
    var titleObj = D.TITLES.filter(function (t) { return t.id === state.title; })[0];
    var inFight = state.battle && !state.battle.ended;
    var hp = inFight ? state.battle.player.hp : state.hp;
    var mhp = inFight ? st.maxHp : st.maxHp;
    var mpv = inFight ? state.battle.player.mp : state.mp;

    document.getElementById('char-card').innerHTML = '<div class="panel-body">' +
      '<div class="char-identity">' +
        '<div class="char-portrait-wrap" style="border-color:' + pc(mp) + '88;box-shadow:0 0 20px ' + ps(mp) + '">' + portraitDiv(mp, 'char-portrait-art') + '<span class="char-phase-seal" style="background:' + ps(mp) + ';color:' + pc(mp) + ';border-color:' + pc(mp) + '66">' + esc(mp) + '相</span></div>' +
        '<div class="grow"><div class="between"><span class="char-name">' + esc(state.name) + '</span><span class="tag tag-gold">Lv.' + state.level + '</span></div>' +
        '<div class="char-sub">' + esc(sect.name) + ' · ' + esc(prof.name) + '</div>' +
        '<div class="mt-6"><span class="tag" style="color:' + pc(mp) + ';background:' + ps(mp) + '">「' + esc(titleObj ? titleObj.name : '初入仙途') + '」</span></div></div>' +
      '</div>' +
      '<div class="bar-line" style="margin-top:10px"><span class="lbl">经验</span><div class="grow bar bar-exp"><i style="width:' + pct(state.exp, E.expNext(state.level)) + '%"></i></div><span class="val">' + fmt(state.exp) + '/' + fmt(E.expNext(state.level)) + '</span></div>' +
      '<div class="bar-line"><span class="lbl">气血</span><div class="grow bar bar-hp"><i style="width:' + pct(hp, mhp) + '%"></i></div><span class="val">' + Math.round(hp) + '/' + mhp + '</span></div>' +
      '<div class="bar-line"><span class="lbl">法力</span><div class="grow bar bar-mp"><i style="width:' + pct(mpv, st.maxMp) + '%"></i></div><span class="val">' + Math.round(mpv) + '/' + st.maxMp + '</span></div>' +
      '<div class="stat-mini-grid">' +
        '<div class="stat-mini"><span>物攻</span><b>' + st.atk + '</b></div><div class="stat-mini"><span>法攻</span><b>' + st.matk + '</b></div><div class="stat-mini"><span>速度</span><b>' + st.spd + '</b></div>' +
        '<div class="stat-mini"><span>防御</span><b>' + st.def + '</b></div><div class="stat-mini"><span>法防</span><b>' + st.mdef + '</b></div><div class="stat-mini"><span>暴击</span><b>' + st.crit + '%</b></div>' +
      '</div>' +
      '<div class="passive-note"><b class="gold">' + esc(sect.passive.name) + '</b>：' + esc(sect.passive.desc) + '</div>' +
    '</div>';

    document.getElementById('attr-card').innerHTML =
      '<div class="panel-head"><h3>根骨加点</h3><span class="small ' + (state.statPoints ? 'gold' : 'muted') + '">可用 ' + state.statPoints + '</span></div><div class="panel-body">' +
      ATTR_INFO.map(function (a) {
        var base = a.key === 'int' ? st.int : st[a.key];
        return '<div class="attr-row"><div class="attr-name"><b>' + a.name + '</b><span>' + a.desc + '</span></div>' +
          '<div class="attr-val"><b>' + base + '</b><small>加点 +' + (state.alloc[a.key] || 0) + '</small></div>' +
          '<button class="btn btn-xs" data-action="add-stat" data-key="' + a.key + '" ' + (state.statPoints <= 0 ? 'disabled' : '') + '>+1</button></div>';
      }).join('') +
      '<div class="btn-row mt-8"><button class="btn btn-xs btn-primary grow" data-action="auto-alloc" ' + (state.statPoints <= 0 ? 'disabled' : '') + '>推荐加点</button><button class="btn btn-xs grow" data-action="reset-stats">洗髓</button></div></div>';

    document.getElementById('phase-card').innerHTML =
      '<div class="panel-head"><h3>七相修炼</h3><span class="small ' + (state.phasePool ? 'gold' : 'muted') + '">相性点 ' + state.phasePool + '</span></div><div class="panel-body">' +
      D.PHASE_ORDER.map(function (p) {
        var n = state.phasePoints[p] || 0;
        return '<div class="phase-mini-row" title="' + esc(p + '相：克制 ' + D.PHASES[p].controls.join('、') + '，障碍【' + D.PHASES[p].statusName + '】') + '">' +
          portraitDiv(p, 'phase-row-thumb') +
          '<div><div class="between small"><span>' + p + '相</span><b style="color:' + pc(p) + '">' + n + '</b></div><div class="phase-mini-track"><i style="width:' + Math.min(100, n / 30 * 100) + '%;background:' + pc(p) + '"></i></div></div>' +
          '<button class="btn btn-xs" data-action="add-phase" data-phase="' + p + '" ' + (state.phasePool <= 0 ? 'disabled' : '') + '>+</button></div>';
      }).join('') +
      '<div class="between mt-8 small muted"><span>伤害 +2%/点</span><button class="btn btn-xs" data-action="reset-phases">重置相性</button></div></div>';

    // 主菜单高亮与提示点
    var tabs = document.querySelectorAll('.tab-btn');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', tabs[i].getAttribute('data-tab') === ui.tab);
    document.getElementById('bag-count').textContent = state.bag.length;
    document.getElementById('role-dot').classList.toggle('hidden', !(state.statPoints > 0 || state.phasePool > 0));
    var sd = document.getElementById('social-dot');
    if (sd) sd.classList.toggle('hidden', !(S && S.ensureState(state).unread > 0));
    document.getElementById('sound-btn').textContent = '音效：' + (ui.sound ? '开' : '关');
    var vb = document.getElementById('vfx-btn');
    if (vb) vb.textContent = window.BattleVFX && BattleVFX.getMode() === 'low' ? '特效：省电' : '特效：全开';
    var mb = document.getElementById('bgm-btn');
    if (mb) {
      var bs = window.GameBGM ? GameBGM.getState() : null;
      var label = bs && bs.enabled ? '音乐：开' : '音乐：关';
      mb.textContent = label;
      mb.classList.toggle('playing', !!(bs && bs.enabled && bs.active));
      mb.title = bs && bs.enabled && bs.current ? ('正在播放：' + (GameBGM.meta[bs.current] ? GameBGM.meta[bs.current].title : bs.current)) : '点击开启背景音乐';
    }

    syncBgmScene();

    renderQuestPanel();
    renderIntelPanel();
    renderQuickPhasePanel();
  }

  function renderQuestPanel() {
    var unclaimed = D.QUESTS.filter(function (q) { return state.questsClaimed.indexOf(q.id) === -1; });
    var sorted = unclaimed.slice().sort(function (a, b) {
      var ra = E.questProgress(state, a) >= a.target ? 1 : 0;
      var rb = E.questProgress(state, b) >= b.target ? 1 : 0;
      return rb - ra;
    }).slice(0, 3);
    var html = sorted.length ? sorted.map(function (q) {
      var p = E.questProgress(state, q), ready = p >= q.target;
      return '<div class="quest-card ' + (ready ? 'ready' : '') + '">' +
        '<div class="between"><b class="small ' + (ready ? 'green' : '') + '">' + esc(q.name) + '</b><span class="flex" style="gap:4px">' + pBadge(q.phase) + '<span class="tiny muted">' + p + '/' + q.target + '</span></span></div>' +
        '<div class="tiny dim mt-6">' + esc(q.desc) + '</div>' +
        '<div class="tiny muted mt-6">赏：' + esc(q.text) + '</div>' +
        (ready ? '<button class="btn btn-xs btn-primary btn-block mt-6" data-action="claim-quest" data-id="' + q.id + '">领取仙缘奖励</button>' : '') +
      '</div>';
    }).join('') : '<div class="small green">所有仙缘任务均已完成，七相大道尽在你手！</div>';
    document.getElementById('quest-panel').innerHTML =
      '<div class="panel-head"><h3>仙缘指引</h3><span class="small muted">' + state.questsClaimed.length + '/' + D.QUESTS.length + '</span></div><div class="panel-body">' + html + '</div>';
  }

  function renderIntelPanel() {
    var b = state.battle;
    var regionId = b ? b.regionId : state.regionId;
    var region = E.getRegion(regionId);
    var phase = b ? b.regionPhase : region.phase;
    var body = '';
    if (b && !b.ended) {
      body = '<div class="small muted">正在交战：' + esc(b.regionName) + '</div>' +
        b.enemies.filter(function (e) { return !e.dead && !e.captured; }).map(function (e) {
          var cs = counterPhases(e.phase);
          return '<div class="intel-enemy"><span>' + pBadge(e.phase) + ' ' + esc(e.name) + '</span><span class="tiny muted">弱 <b style="color:' + pc(cs[0]) + '">' + cs.join('/') + '</b></span></div>';
        }).join('');
    } else {
      body = '<div class="small dim" style="line-height:1.6">' + esc(region.scene) + '</div>' +
        '<div class="mt-8"><div class="tiny muted" style="margin-bottom:4px">常见妖物与克制它的相性</div>' +
        region.pool.map(function (id) {
          var m = D.MONSTERS[id], cs = counterPhases(m.phase);
          return '<div class="intel-enemy"><span>' + pBadge(m.phase) + ' ' + esc(m.name) + '</span><span class="tiny muted">克它：' + cs.map(function (c) { return '<b style="color:' + pc(c) + '">' + c + '</b>'; }).join('、') + '</span></div>';
        }).join('') + '</div>';
    }
    document.getElementById('intel-panel').innerHTML =
      '<div class="panel-head"><h3>区域情报</h3>' + pBadge(phase, '地脉') + '</div><div class="panel-body">' + body +
      '<div class="env-rule small mt-8">地脉效果：' + pBadge(phase) + ' 相功法伤害 +12%（双方生效）</div></div>';
  }

  function renderQuickPhasePanel() {
    document.getElementById('phase-quick').innerHTML =
      '<div class="panel-head"><h3>七相克制速查</h3><button class="btn btn-xs btn-ghost" data-action="goto-codex">详鉴</button></div><div class="panel-body">' +
      D.PHASE_ORDER.map(function (p) {
        return '<div class="quick-rel-row"><span>' + pBadge(p) + '</span><span class="dim">克 ' + D.PHASES[p].controls.map(function (t) { return '<b style="color:' + pc(t) + '">' + t + '</b>'; }).join(' · ') + '</span><span class="tiny" style="color:' + pc(p) + '">' + D.PHASES[p].statusName + '</span></div>';
      }).join('') + '</div>';
  }

  // ---------------- 主区域：历练战斗 ----------------
  function renderBattleView() {
    var b = state.battle;
    if (b) return renderActiveBattleView(b);
    return renderExploreView() + renderLogPanel();
  }

  function renderExploreView() {
    var reg = E.getRegion(state.regionId);
    var bossTpl = D.MONSTERS[reg.boss];
    var nextFloorPhase = ['日', '月', '金', '木', '水', '火', '土'][(state.towerFloor - 1) % 7];
    var regionCards = D.REGIONS.map(function (r) {
      var locked = state.level < r.unlock;
      return '<button class="region-card ' + (state.regionId === r.id ? 'active' : '') + (locked ? ' locked' : '') + '" data-action="select-region" data-id="' + r.id + '" ' + (locked ? 'disabled' : '') + '>' +
        '<div class="between">' + pBadge(r.phase, '地脉') + '<span class="tiny ' + (locked ? 'red' : 'muted') + '">' + (locked ? 'Lv.' + r.unlock + '解锁' : 'Lv.' + r.minLevel + '-' + r.maxLevel) + '</span></div>' +
        '<div class="rname"><span class="flex" style="gap:7px">' + portraitDiv(r.phase, 'region-mini-art') + esc(r.name) + '</span>' + (state.regionId === r.id ? '<span class="tiny gold">当前</span>' : '') + '</div>' +
      '</button>';
    }).join('');

    return '<div class="panel"><div class="panel-body">' +
      '<div class="region-hero art-bg-hero has-guardian" data-symbol="' + D.PHASES[reg.phase].symbol + '">' +
        '<div class="region-guardian-card">' + portraitDiv(reg.phase, 'region-guardian-art') + '<div class="guardian-label">' + reg.phase + '相 · 地脉守护者</div></div>' +
        '<div class="flex wrap">' + pBadge(reg.phase, '主相地脉') + '<span class="tag">推荐 Lv.' + reg.minLevel + '~' + reg.maxLevel + '</span><span class="tag">人物 Lv.' + state.level + '</span></div>' +
        '<h2 class="region-title">' + esc(reg.name) + '</h2><p class="region-scene">' + esc(reg.scene) + '</p>' +
        '<div class="env-rule">地脉法则：施展【' + reg.phase + '】相功法时伤害 +12%（妖物同样受用）。你的本相为「' + E.mainPhase(state) + '」，当前普攻相性为「' + E.weaponInfo(state).phase + '」。</div>' +
      '</div>' +
      '<div class="section-caption mt-12"><span>九州历练地图（点击切换目的地）</span><button class="btn btn-xs" data-action="rest" title="免费恢复人物与全部灵宠的气血法力">回城吐纳（免费回满）</button></div>' +
      '<div class="region-grid">' + regionCards + '</div>' +
      '<div class="section-caption mt-12"><span>选择历练方式</span><span>胜利后保留少量恢复，可随时免费回城调息</span></div>' +
      '<div class="card-grid grid-4">' +
        '<div class="info-card action-mode-card"><div><h4>外出游历</h4><p>1~3 只普通妖物，节奏轻快，赚取灵石、经验、道行并碰碰装备掉落。</p></div><button class="btn btn-primary" data-action="start-battle" data-mode="normal">外出历练</button></div>' +
        '<div class="info-card action-mode-card"><div><h4>精英缉妖</h4><p>迎战妖群精锐头领，道行与潜能收益更高，必掉或高概率掉落灵品装备。</p></div><button class="btn" data-action="start-battle" data-mode="elite">缉拿精英</button></div>' +
        '<div class="info-card action-mode-card"><div><div class="boss-card-banner">' + portraitDiv(bossTpl.phase, 'boss-banner-art') + '<span>本境镇守 · ' + bossTpl.phase + '相首领</span></div><h4 class="mt-8" style="color:' + pc(bossTpl.phase) + '">' + esc(bossTpl.name) + '</h4><p>' + esc(bossTpl.lore) + '</p></div><button class="btn btn-cinnabar" data-action="start-battle" data-mode="boss">挑战首领</button></div>' +
        '<div class="info-card action-mode-card"><div><div class="boss-card-banner"><div class="cosmos-art boss-banner-art"></div><span>混元秘境 · 镇妖古塔</span></div><h4 class="mt-8">镇妖古塔</h4><p>当前第 <b class="gold">' + state.towerFloor + '</b> 层 · 最高纪录 ' + (state.maxTower || 0) + ' 层<br>下一层塔相：' + pBadge(nextFloorPhase) + '</p></div><button class="btn" data-action="start-battle" data-mode="tower">登塔镇妖</button></div>' +
      '</div>' +
      '<div class="between wrap mt-12" style="padding-top:10px;border-top:1px solid rgba(255,255,255,.06)"><div class="small dim"><b class="gold serif">野外奇遇</b> · 寻访古碑、七色灵泉、异域行商，或偶遇宝箱与埋伏</div><div class="btn-row"><button class="btn" data-action="adventure">寻访奇遇</button><button class="btn ' + (ui.auto ? 'btn-cinnabar' : 'btn-ghost') + '" data-action="toggle-auto">' + (ui.auto ? '停止自动历练' : '开启自动历练') + '</button></div></div>' +
    '</div></div>';
  }

  function renderActiveBattleView(b) {
    var st = E.calcStats(state);
    var pUnit = E.unitView(state, b, 'player');
    var wInfo = E.weaponInfo(state);
    var activeList = b.enemies.filter(function (e) { return !e.dead && !e.captured; });
    var targetEnemy = b.enemies.filter(function (e) { return e.uid === b.targetUid && !e.dead && !e.captured; })[0] || activeList[0];

    var enemiesHtml = b.enemies.map(function (e) {
      var u = E.unitView(state, b, e.uid);
      var dead = e.dead, cap = e.captured;
      var cls = dead ? ' dead' : cap ? ' captured' : ' targetable' + (b.targetUid === e.uid && !b.ended ? ' is-target' : '');
      return '<div class="combatant' + cls + unitStatusClasses(e.statuses) + '" data-action="target-enemy" data-id="' + e.uid + '" data-unit-ref="' + e.uid + '" data-unit-phase="' + e.phase + '">' +
        '<div class="unit-top">' + enemyCrestHtml(e) +
        '<div class="grow"><div class="between"><span class="unit-name">' + esc(e.name) + '</span><span class="unit-lv">Lv.' + e.level + '</span></div>' +
        '<div class="flex mt-6" style="gap:4px">' + pBadge(e.phase, e.rank) + '<span class="tiny muted">道行 ' + e.dao + '</span></div></div></div>' +
        '<div class="bar-line" style="margin-top:2px"><span class="lbl">气血</span><div class="grow bar bar-hp"><i style="width:' + pct(e.hp, e.maxHp) + '%"></i></div><span class="val">' + Math.max(0, Math.round(e.hp)) + '/' + e.maxHp + '</span></div>' +
        '<div class="status-row">' + (cap ? '<span class="tag tag-gold">已与你结契</span>' : dead ? '<span class="tag">化作灵光</span>' : statusHtml(e.statuses, e.shield)) + '</div>' +
        (!dead && !cap ? '<div class="tiny muted mt-6">道防参考：物防 ' + Math.round(u.def) + ' · 法防 ' + Math.round(u.mdef) + ' · 速 ' + u.spdBase + '</div>' : '') +
      '</div>';
    }).join('');

    var allyCards = '<div class="combatant ally-card' + unitStatusClasses(pUnit.statuses) + '" data-unit-ref="player" data-unit-phase="' + pUnit.phase + '">' +
        '<div class="flex" style="align-items:flex-start;gap:10px">' + portraitDiv(pUnit.phase, 'unit-portrait-sm') +
        '<div class="grow"><div class="between"><div class="flex"><span class="unit-name">' + esc(state.name) + '</span>' + pBadge(pUnit.phase, '本相') + '</div><span class="tiny muted">道行 ' + state.dao + ' 年</span></div>' +
        '<div class="bar-line"><span class="lbl">气血</span><div class="grow bar bar-hp"><i style="width:' + pct(pUnit.hp, pUnit.maxHp) + '%"></i></div><span class="val">' + Math.max(0, Math.round(pUnit.hp)) + '/' + pUnit.maxHp + '</span></div>' +
        '<div class="bar-line"><span class="lbl">法力</span><div class="grow bar bar-mp"><i style="width:' + pct(pUnit.mp, pUnit.maxMp) + '%"></i></div><span class="val">' + Math.round(pUnit.mp) + '/' + pUnit.maxMp + '</span></div></div></div>' +
        '<div class="status-row">' + statusHtml(pUnit.statuses, pUnit.shield) + '</div></div>';

    if (b.pet) {
      var activePetObj = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0];
      var petPh = activePetObj ? activePetObj.phase : '木';
      allyCards += '<div class="combatant ally-card' + unitStatusClasses(b.pet.statuses) + '" data-unit-ref="pet" data-unit-phase="' + petPh + '">' +
        '<div class="flex" style="align-items:flex-start;gap:10px">' + petArtDiv(petPh, 'unit-portrait-sm pet-art-breathe' + (b.pet.hp <= 0 ? ' dead-pet-art' : '')) +
        '<div class="grow"><div class="between"><div class="flex"><span class="unit-name">' + esc(b.pet.name) + '</span>' + pBadge(petPh, '灵宠') + '</div><span class="tiny muted">' + (b.pet.hp <= 0 ? '已倒地' : '出战中') + '</span></div>' +
        '<div class="bar-line"><span class="lbl">气血</span><div class="grow bar bar-pet"><i style="width:' + pct(b.pet.hp, b.pet.maxHp) + '%"></i></div><span class="val">' + Math.max(0, Math.round(b.pet.hp)) + '/' + b.pet.maxHp + '</span></div>' +
        '<div class="bar-line"><span class="lbl">等级</span><div class="small muted">' + (activePetObj ? activePetObj.level : 1) + ' 级 · ' + esc(D.PET_TEMPLATES[petPh].role) + '</div></div></div></div>' +
        '<div class="status-row">' + (b.pet.hp <= 0 ? '<span class="tiny red">需回魂丹复活或战斗后调息</span>' : statusHtml(b.pet.statuses, b.pet.shield)) + '</div></div>';
    } else {
      allyCards += '<div class="combatant ally-card"><div class="muted small">未携带灵宠</div></div>';
    }

    // 普攻与本相对阵关系提示
    var relBasic = targetEnemy ? E.phaseRelation(wInfo.phase, targetEnemy.phase) : null;
    var relSect = targetEnemy ? E.phaseRelation(E.mainPhase(state), targetEnemy.phase) : null;
    function relTag(rel) {
      if (!rel) return '<span class="tag">无存活目标</span>';
      var col = rel.type === 'restraint' ? '#58c793' : rel.type === 'weak' ? '#eb6c62' : '#d4b254';
      return '<span style="color:' + col + ';font-weight:700">' + rel.label + (rel.type === 'restraint' || rel.type === 'weak' ? ' ×' + rel.mult.toFixed(2) : '') + '</span>';
    }

    var stage = '<div class="battle-stage battle-stage-art-p-' + (PHASE_ASCII[b.regionPhase] || 'sun') + '"><div class="battle-topbar">' +
      '<div class="flex wrap"><span class="battle-round-badge">' + (b.ended ? '战局已毕' : '第 ' + b.round + ' 回合') + '</span><span class="tag">' + esc(b.regionName) + '</span>' + pBadge(b.regionPhase, '地脉') + '</div>' +
      '<div class="flex wrap"><label class="small muted flex">灵宠策略 <select class="input" style="padding:3px 6px;font-size:11px" data-change="pet-stance"><option value="skill" ' + (b.petStance === 'skill' ? 'selected' : '') + '>灵技优先</option><option value="attack" ' + (b.petStance === 'attack' ? 'selected' : '') + '>普攻集火</option><option value="guard" ' + (b.petStance === 'guard' ? 'selected' : '') + '>护主护盾</option></select></label>' +
      '<button class="btn btn-xs ' + (ui.auto ? 'btn-cinnabar' : '') + '" data-action="toggle-auto">' + (ui.auto ? '■ 自动历练中（点击停止）' : '自动历练') + '</button></div></div>' +
      '<div class="battle-body">' +
        '<div class="section-caption"><span>敌方阵营（点击卡片指定集火目标）</span><span>' + activeList.length + ' 名敌人可战</span></div>' +
        '<div class="enemy-grid" style="grid-template-columns:repeat(' + Math.max(1, Math.min(3, b.enemies.length)) + ',minmax(0,1fr))">' + enemiesHtml + '</div>' +
        '<div class="matchup-strip">' +
          '<div class="small">普攻 ' + pBadge(wInfo.phase, wInfo.kind === 'phy' ? '物' : '法') + ' → ' + (targetEnemy ? pBadge(targetEnemy.phase) : '—') + '：' + relTag(relBasic) + '</div>' +
          '<div class="muted">|</div>' +
          '<div class="small">本相 ' + pBadge(E.mainPhase(state)) + ' → ' + (targetEnemy ? pBadge(targetEnemy.phase) : '—') + '：' + relTag(relSect) + '</div>' +
        '</div>' +
        '<div class="section-caption"><span>我方阵容</span><span>封窍禁功法 · 寒冰/昏睡会跳过行动</span></div>' +
        '<div class="card-grid grid-2">' + allyCards + '</div>' +
      '</div>';

    if (b.ended) {
      var rs = b.rewardSummary || {};
      var isWin = b.result === 'victory';
      var bannerCls = isWin ? 'result-victory' : b.result === 'defeat' ? 'result-defeat' : 'result-escaped';
      var title = isWin ? '大获全胜 · 道行精进' : b.result === 'defeat' ? '历练失利 · 道人相救' : '施展遁术 · 脱离战局';
      var summary = isWin ? ('经验 +' + rs.exp + '　灵石 +' + rs.gold + '　潜能 +' + rs.potential + '　道行 +' + rs.dao + ' 年' + (rs.drops && rs.drops.length ? '<div class="small green mt-6">战利品：' + esc(rs.drops.join('、')) + '</div>' : '')) : (b.result === 'defeat' ? '损失灵石 ' + (rs.loss || 0) + '，人物已恢复五成气血法力。可在城外免费回城吐纳。' : '没有战斗奖励，气血与法力保持当前状态。');
      stage += '<div class="result-banner ' + bannerCls + '"><div><b class="serif" style="font-size:18px">' + title + '</b><div class="small dim mt-6">' + summary + '</div></div>' +
        '<div class="btn-row">' + (isWin ? '<button class="btn btn-primary" data-action="start-battle" data-mode="' + b.mode + '">' + (b.mode === 'tower' ? '下一层（第 ' + state.towerFloor + ' 层）' : '再战一场') + '</button>' : '') +
        '<button class="btn" data-action="close-result">返回城镇</button><button class="btn btn-ghost" data-action="rest">回城调息</button></div></div><div style="height:12px"></div></div>' +
        renderLogPanel();
      return stage;
    }

    // 指令区
    var feng = E.statusList(pUnit).some(function (s) { return s.id === 'feng'; });
    var hardControl = E.statusList(pUnit).some(function (s) { return s.id === 'bing' || s.id === 'sleep'; });
    var skills = E.getSkillDefs(state);
    var skillBtns = skills.map(function (sk, idx) {
      var cd = E.cdRemaining({ cds: b.player.cds }, sk.id);
      var phase = E.resolveSkillPhase(sk, state);
      var locked = !sk.unlocked;
      var disabled = locked || feng || cd > 0 || pUnit.mp < sk.mp;
      var reason = locked ? '需 Lv.' + sk.unlock + ' 解锁' : cd > 0 ? '冷却 ' + cd + ' 回合' : pUnit.mp < sk.mp ? '法力不足' : feng ? '封窍中' : 'MP ' + sk.mp;
      var tip = sk.name + '（' + phase + '相 · ' + SKILL_TYPE_NAMES[sk.type] + '）\n' + sk.desc + '\n消耗法力 ' + sk.mp + '，冷却 ' + sk.cd + ' 回合，当前 ' + sk.level + ' 重' + (sk.status ? '\n附带【' + D.STATUS[sk.status.id].name + '】（基础概率 ' + Math.round(sk.status.chance * 100) + '%）' : '');
      return '<div title="' + esc(tip) + '"><button class="skill-btn ' + (locked ? 'locked ' : '') + (sk.type === 'control' || sk.type === 'controlAoe' ? 'control-skill' : '') + '" style="width:100%;border-top-color:' + pc(phase) + '88" data-action="use-skill" data-id="' + sk.id + '" ' + (disabled ? 'disabled' : '') + '>' +
        '<div class="sk-name"><span class="flex" style="gap:4px">' + phaseSigil(phase, true) + '<span><span class="muted tiny">' + (idx + 2) + '</span> ' + esc(sk.name) + '</span></span>' + pBadge(phase) + '</div>' +
        '<div class="sk-meta"><span>' + SKILL_TYPE_NAMES[sk.type] + (sk.kind === 'phy' ? '·物' : sk.kind === 'mag' ? '·法' : '') + ' · ' + sk.level + '重</span><span style="color:' + (disabled && !locked ? '#eb8f86' : '') + '">' + reason + '</span></div></button></div>';
    }).join('');

    var c = state.consumables;
    function itemBtn(key, label, icon) {
      var has = c[key] || 0;
      return '<button class="btn btn-xs" data-action="use-item" data-id="' + key + '" ' + (has <= 0 ? 'disabled' : '') + '>' + icon + ' ' + label + ' ×' + has + '</button>';
    }

    stage += '<div class="command-panel">' +
      (feng ? '<div class="small red" style="margin-bottom:6px">你正处于【封窍】状态：本回合无法施展功法，可普攻、用药、捕捉或防御调息。</div>' : '') +
      (hardControl ? '<div class="small blue" style="margin-bottom:6px">你正处于【寒冰 / 昏睡】控制中：点击任意指令将尝试度过本回合（未解除前无法行动）。</div>' : '') +
      '<div class="between wrap"><div class="flex wrap"><button class="btn btn-primary btn-sm" data-action="basic-attack">普通攻击（' + wInfo.phase + '相 · ' + (wInfo.kind === 'phy' ? '物理' : '法术') + '）</button>' +
      '<span class="tiny muted">快捷键 1 普攻，2~9 功法，空格 防御</span></div>' +
      '<div class="small muted">目标：<b class="gold">' + (targetEnemy ? esc(targetEnemy.name) : '无') + '</b></div></div>' +
      '<div class="skill-grid">' + skillBtns + '</div>' +
      '<div class="item-cmd-row">' +
        '<button class="btn btn-xs" data-action="defend" title="本回合受伤降低40%，回复8%法力与少量气血">防御调息</button>' +
        itemBtn('heal', '金疮药', '药') + itemBtn('mana', '聚灵散', '露') + itemBtn('fireBomb', '爆炎符', '火') + itemBtn('cure', '清心符', '符') + itemBtn('revivePet', '回魂丹', '丹') + itemBtn('rope', '缚灵索·捕捉', '索') +
        '<button class="btn btn-xs btn-danger-ghost" style="margin-left:auto" data-action="escape">遁走逃跑</button>' +
      '</div></div></div>' + renderLogPanel();
    return stage;
  }

  function renderLogPanel() {
    var filters = [['all', '全部'], ['damage', '战况'], ['control', '障碍'], ['reward', '机缘'], ['event', '奇遇']];
    var logs = state.logs.filter(function (l) {
      if (ui.logFilter === 'all') return true;
      if (ui.logFilter === 'damage') return l.type === 'damage' || l.type === 'crit' || l.type === 'kill' || l.type === 'skill' || l.type === 'heal';
      if (ui.logFilter === 'control') return l.type === 'control' || l.type === 'danger' || l.type === 'muted';
      if (ui.logFilter === 'reward') return l.type === 'reward' || l.type === 'system';
      if (ui.logFilter === 'event') return l.type === 'event' || l.type === 'phase';
      return true;
    }).slice(-140);
    var colorMap = { crit: '#f3c969', damage: '#ded7c8', skill: '#e8dfc7', control: '#b9a4f7', heal: '#71d6a2', danger: '#f08076', reward: '#f2cf76', system: '#e2c275', phase: '#d5b8ff', event: '#8ad2f5', kill: '#7fe0b0', muted: '#7c8793', info: '#b9c3cd', round: '#9b8a62' };
    var listHtml = logs.map(function (l) {
      var col = l.phase ? pc(l.phase) : colorMap[l.type] || '#ddd';
      var border = l.type === 'damage' || l.type === 'muted' ? 'color:' + (colorMap[l.type]) : 'color:' + col;
      return '<div class="log-line"><span class="log-r">' + (l.round > 0 ? 'R' + l.round : '·') + '</span><span style="' + border + '">' + (l.phase ? '<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:' + pc(l.phase) + ';margin-right:6px;vertical-align:middle"></span>' : '') + esc(l.text) + '</span></div>';
    }).join('');

    return '<section class="panel log-panel"><div class="panel-head"><h3>天机战报 · 修真纪事</h3><div class="log-filters">' +
      filters.map(function (f) { return '<button class="btn btn-xs ' + (ui.logFilter === f[0] ? 'btn-primary' : 'btn-ghost') + '" data-action="filter-log" data-id="' + f[0] + '">' + f[1] + '</button>'; }).join('') +
      '</div></div><div class="log-list" id="log-list">' + listHtml + '</div></section>';
  }

  function scrollLogIfNeeded() {
    var box = document.getElementById('log-list');
    if (!box || !state.logs.length) return;
    var last = state.logs[state.logs.length - 1].id;
    if (last !== ui.lastLogId) {
      box.scrollTop = box.scrollHeight;
      ui.lastLogId = last;
    } else {
      box.scrollTop = box.scrollHeight;
    }
  }

  // ---------------- 主区域：功法相性 ----------------
  function renderRoleView() {
    var defs = E.getSkillDefs(state).filter(function (sk) { return ui.skillOrigin === 'all' || sk.origin === ui.skillOrigin; });
    var skillCards = defs.map(function (sk) {
      var phase = E.resolveSkillPhase(sk, state);
      var cap = Math.min(20, state.level + 4);
      var cost = E.skillUpgradeCost(sk.level);
      var maxed = sk.level >= cap;
      var originTag = sk.origin === 'sect' ? '门派神通' : '职业绝技';
      return '<div class="skill-card ' + (sk.unlocked ? 'unlocked' : '') + '">' +
        '<h4><span class="flex" style="gap:6px">' + phaseSigil(phase, true) + esc(sk.name) + '</span><span class="flex">' + pBadge(phase) + '<span class="tag">' + sk.level + ' 重</span></span></h4>' +
        '<div class="flex wrap small"><span class="tag tag-gold">' + originTag + '</span><span class="tag">' + SKILL_TYPE_NAMES[sk.type] + '</span><span class="muted">耗蓝 ' + sk.mp + ' · 冷却 ' + sk.cd + '</span><span class="muted">' + (sk.unlock > state.level ? 'Lv.' + sk.unlock + ' 解锁' : '已领悟') + '</span></div>' +
        '<p>' + esc(sk.desc) + (sk.status ? ' 可施加【' + D.STATUS[sk.status.id].name + '】：' + D.STATUS[sk.status.id].desc : '') + '</p>' +
        '<div class="between"><span class="tiny muted">' + (maxed ? '已达当前境界上限' : '升至下一重：潜能 ' + cost) + '</span><button class="btn btn-xs ' + (!maxed && sk.unlocked && state.potential >= cost ? 'btn-primary' : '') + '" data-action="upgrade-skill" data-id="' + sk.id + '" ' + (!sk.unlocked || maxed || state.potential < cost ? 'disabled' : '') + '>升级</button></div></div>';
    }).join('');

    var phaseCards = D.PHASE_ORDER.map(function (p) {
      var info = D.PHASES[p], pts = state.phasePoints[p] || 0;
      var poolOk = state.phasePool > 0;
      return '<div class="info-card" style="border-left:3px solid ' + pc(p) + '">' +
        '<div class="between"><div class="flex"><span class="serif" style="font-size:18px;font-weight:800;color:' + pc(p) + '">' + p + '相</span><span class="tag">' + pts + ' 点</span></div>' + pBadge(p, info.statusName) + '</div>' +
        '<div class="small dim mt-6">' + esc(info.desc) + '</div>' +
        '<div class="tiny muted mt-6">当前加成：本相功法伤害 <b class="gold">+' + (pts * 2) + '%</b> · ' + info.statusName + '抗性 <b class="green">+' + (pts * 1.1).toFixed(1) + '%</b></div>' +
        '<div class="btn-row mt-8"><button class="btn btn-xs" data-action="add-phase" data-phase="' + p + '" ' + (!poolOk ? 'disabled' : '') + '>+1</button>' +
        '<button class="btn btn-xs" data-action="add-phase" data-phase="' + p + '" data-count="5" ' + (!poolOk ? 'disabled' : '') + '>+5</button>' +
        '<span class="tiny muted">克：' + info.controls.join('、') + '</span></div></div>';
    }).join('');

    var titleCards = D.TITLES.map(function (t) {
      var unlocked = state.unlockedTitles.indexOf(t.id) !== -1;
      var active = state.title === t.id;
      return '<div class="between" style="padding:7px 0;border-bottom:1px dashed rgba(255,255,255,.06)"><div><b class="' + (unlocked ? 'gold' : 'muted') + '">' + esc(t.name) + '</b> ' + pBadge(t.phase) + '<div class="tiny muted">' + esc(t.desc) + ' · ' + esc(t.condition) + '</div></div>' +
        (active ? '<span class="tag tag-green">佩戴中</span>' : '<button class="btn btn-xs" data-action="set-title" data-id="' + t.id + '" ' + (!unlocked ? 'disabled' : '') + '>佩戴</button>') + '</div>';
    }).join('');

    return '<div class="panel"><div class="panel-body">' +
      '<div class="card-grid grid-3">' +
        '<div class="info-card"><div class="muted small">人物道行修为</div><div class="serif gold" style="font-size:26px;font-weight:800">' + Math.round(state.dao) + ' 年</div><div class="tiny dim">决定障碍命中率与抗封稳定性；通过降妖、首领和镇妖塔提升。</div></div>' +
        '<div class="info-card"><div class="muted small">可分配潜力资源</div><div class="mt-6 small">属性点 <b class="gold">' + state.statPoints + '</b> · 相性点 <b class="gold">' + state.phasePool + '</b> · 潜能 <b class="gold">' + state.potential + '</b></div><div class="tiny dim mt-6">点击左侧「+」或下方「+5」投入相性修为。</div></div>' +
        '<div class="info-card"><div class="muted small">武器普攻相性</div><div class="mt-6">' + pBadge(E.weaponInfo(state).phase) + ' <b>' + esc(E.weaponInfo(state).name) + '</b></div><div class="tiny dim mt-6">普攻类型：' + (E.weaponInfo(state).kind === 'phy' ? '物理' : '法术') + '。更换不同相性的兵刃可改变普攻克制面。</div></div>' +
      '</div></div></div>' +

      '<div class="panel mt-8"><div class="panel-head"><h3>功法秘籍</h3><div class="log-filters">' +
        [['all', '全部功法'], ['sect', '门派神通'], ['prof', '职业绝技']].map(function (x) { return '<button class="btn btn-xs ' + (ui.skillOrigin === x[0] ? 'btn-primary' : 'btn-ghost') + '" data-action="filter-skill" data-id="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '</div></div><div class="panel-body"><div class="card-grid grid-2">' + skillCards + '</div></div></div>' +

      '<div class="panel mt-8"><div class="panel-head"><h3>七相相性精修</h3><span class="small muted">每点 +2% 本相功法伤害，并提高抗性</span></div><div class="panel-body"><div class="card-grid grid-2">' + phaseCards + '</div>' +
      '<div class="btn-row mt-10"><button class="btn btn-sm" data-action="reset-phases">重置全部相性点（返还点数）</button><button class="btn btn-sm" data-action="reset-stats">洗髓重置属性点</button></div></div></div>' +

      '<div class="panel mt-8"><div class="panel-head"><h3>道号称号</h3><span class="small muted">达成条件自动解锁</span></div><div class="panel-body">' + titleCards + '</div></div>';
  }

  // ---------------- 主区域：行囊装备 ----------------
  function renderBagView() {
    var slotsHtml = Object.keys(D.SLOTS).map(function (slot) {
      var it = state.equip[slot];
      if (!it) return '<div class="equip-slot-card empty"><span>' + D.SLOTS[slot].icon + '</span><span>' + D.SLOTS[slot].name + ' · 空</span></div>';
      return '<div class="equip-slot-card" style="border-color:' + D.RARITIES[it.rarity].color + '66">' +
        '<div><div class="between"><span class="tiny muted">' + D.SLOTS[slot].name + '</span>' + pBadge(it.phase) + '</div>' +
        '<h4 class="serif" style="margin:5px 0 3px;font-size:13px;color:' + D.RARITIES[it.rarity].color + '">' + esc(it.name) + (it.enhance ? ' <span class="gold">+' + it.enhance + '</span>' : '') + '</h4>' +
        '<div class="tiny dim">' + itemStatLine(it) + '</div></div>' +
        '<div class="btn-row mt-6"><button class="btn btn-xs" data-action="enhance-item" data-id="' + it.uid + '">强化</button><button class="btn btn-xs btn-ghost" data-action="unequip" data-slot="' + slot + '">卸下</button></div></div>';
    }).join('');

    var st = E.calcStats(state);
    var bag = state.bag.filter(function (it) {
      if (ui.bagPhase !== 'all' && it.phase !== ui.bagPhase) return false;
      if (ui.bagSlot !== 'all' && it.slot !== ui.bagSlot) return false;
      return true;
    });
    bag.sort(function (a, b) {
      if (ui.bagSort === 'level') return b.level - a.level || b.rarity - a.rarity;
      if (ui.bagSort === 'power') return itemPower(b) - itemPower(a);
      return b.rarity - a.rarity || b.level - a.level;
    });

    var bagCards = bag.length ? bag.map(function (it) { return itemCardHtml(it, 'bag'); }).join('') : '<div class="info-card muted" style="grid-column:1/-1;text-align:center;padding:30px">该筛选条件下暂无装备。外出历练、击败首领或逛坊市都能获得装备。</div>';

    var phaseFilter = '<button class="btn btn-xs ' + (ui.bagPhase === 'all' ? 'btn-primary' : 'btn-ghost') + '" data-action="bag-filter-phase" data-id="all">全部</button>' +
      D.PHASE_ORDER.map(function (p) { return '<button class="btn btn-xs ' + (ui.bagPhase === p ? 'btn-primary' : 'btn-ghost') + '" data-action="bag-filter-phase" data-id="' + p + '">' + p + '</button>'; }).join('');
    var slotFilter = '<select class="input" style="font-size:11px;padding:3px 6px" data-change="bag-slot"><option value="all">全部部位</option>' + Object.keys(D.SLOTS).map(function (s) { return '<option value="' + s + '" ' + (ui.bagSlot === s ? 'selected' : '') + '>' + D.SLOTS[s].name + '</option>'; }).join('') + '</select>';

    return '<div class="card-grid" style="grid-template-columns:minmax(260px,0.9fr) minmax(0,1.5fr)">' +
      '<div><div class="panel"><div class="panel-head"><h3>当前穿戴</h3><span class="tag tag-gold">综合战力 ' + calcPowerRating(st) + '</span></div><div class="panel-body"><div class="paperdoll">' + slotsHtml + '</div>' +
      '<div class="passive-note small">暴击 ' + st.crit + '% · 闪避 ' + st.dodge + '% · 道行 ' + Math.round(state.dao) + ' 年<br>兵刃相性决定普攻相性，亦可跨本相换武器打出克制。</div>' +
      '<div class="btn-row mt-8"><button class="btn btn-xs" data-action="auto-enhance">一键强化身上最低级部位</button></div></div></div></div>' +
      '<div class="panel"><div class="panel-head"><h3>乾坤行囊（' + state.bag.length + '/80）</h3><button class="btn btn-xs" data-action="sell-common">出售全部凡品/良品</button></div>' +
      '<div class="panel-body"><div class="filter-bar">' + phaseFilter + slotFilter + '<select class="input" style="font-size:11px;padding:3px 6px" data-change="bag-sort"><option value="rarity" ' + (ui.bagSort === 'rarity' ? 'selected' : '') + '>按品质</option><option value="level" ' + (ui.bagSort === 'level' ? 'selected' : '') + '>按等级</option><option value="power" ' + (ui.bagSort === 'power' ? 'selected' : '') + '>按强度</option></select></div>' +
      '<div class="card-grid grid-2 mt-10">' + bagCards + '</div></div></div></div>';
  }

  function calcPowerRating(st) {
    return Math.round(st.atk * 1.2 + st.matk * 1.2 + st.maxHp * 0.22 + (st.def + st.mdef) * 0.8 + st.spd * 2 + st.crit * 8);
  }

  function itemCardHtml(it, context, actionId) {
    var r = D.RARITIES[it.rarity];
    var aff = (it.affixes || []).map(function (a) { return '<span>◆ ' + esc(a.label) + '</span>'; }).join('');
    var head = '<div class="between wrap"><h4 style="color:' + r.color + '">' + esc(it.name) + (it.enhance ? ' <span class="gold">+' + it.enhance + '</span>' : '') + '</h4><span class="tag" style="color:' + r.color + '">' + r.name + '</span></div>';
    var meta = '<div class="flex wrap small">' + pBadge(it.phase) + '<span class="tag">' + D.SLOTS[it.slot].name + '</span><span class="muted tiny">需求 Lv.' + it.level + '</span>' + (it.slot === 'weapon' ? '<span class="tiny muted">' + (it.kind === 'phy' ? '物攻兵刃' : '法攻兵刃') + '</span>' : '') + '</div>';
    var body = '<div class="item-stats">' + itemStatLine(it) + '</div>' + (aff ? '<div class="affix-list">' + aff + '</div>' : '');
    var actions = '';
    if (context === 'bag') {
      var cur = state.equip[it.slot];
      var diff = itemPower(it) - itemPower(cur);
      var canEq = state.level >= it.level && !(state.battle && !state.battle.ended);
      actions = '<div class="btn-row mt-6"><button class="btn btn-xs btn-primary" data-action="equip-item" data-id="' + it.uid + '" ' + (!canEq ? 'disabled' : '') + '>穿戴</button>' +
        (cur ? '<span class="tiny ' + (diff >= 0 ? 'green' : 'red') + '">战力' + (diff >= 0 ? '+' : '') + diff + '</span>' : '') +
        '<button class="btn btn-xs" data-action="enhance-item" data-id="' + it.uid + '">强化</button><button class="btn btn-xs btn-ghost" style="margin-left:auto" data-action="sell-item" data-id="' + it.uid + '">卖 ' + E.itemSellPrice(it) + '</button></div>';
    } else if (context === 'shop') {
      actions = '<div class="between mt-6"><span class="gold small">售价 ' + it.price + ' 灵石</span><button class="btn btn-xs btn-primary" data-action="buy-shop-item" data-id="' + it.uid + '" ' + (state.gold < it.price ? 'disabled' : '') + '>购买</button></div>';
    } else if (context === 'market') {
      actions = '<div class="between mt-6"><span class="gold small">标价 ' + it.price + ' 灵石</span><button class="btn btn-xs btn-primary" data-action="buy-listing" data-id="' + esc(actionId || it.uid) + '" ' + (state.gold < it.price ? 'disabled' : '') + '>购入</button></div>';
    }
    return '<div class="item-card" style="border-color:' + r.color + '55">' + head + meta + body + actions + '</div>';
  }

  // ---------------- 主区域：灵宠 ----------------
  function renderPetView() {
    var active = state.pets.filter(function (p) { return p.uid === state.activePetUid; })[0] || state.pets[0];
    var showcase = '';
    if (active) {
      var tpl = D.PET_TEMPLATES[active.phase], st = E.getPetStats(active);
      var inFight = state.battle && !state.battle.ended;
      showcase = '<div class="pet-showcase"><div class="pet-showcase-art-wrap" style="--pet-c:' + pc(active.phase) + ';--pet-soft:' + ps(active.phase) + '">' + petArtDiv(active.phase, 'pet-showcase-art') + '<div class="pet-orbit-ring"></div><span class="pet-art-phase-badge">' + esc(active.phase) + '相灵兽</span></div>' +
        '<div><div class="between wrap"><div><span class="serif" style="font-size:22px;font-weight:800">' + esc(active.name) + '</span> <span class="tag tag-gold">Lv.' + active.level + ' · 出战中</span> ' + pBadge(active.phase, tpl.role) + '</div><div class="muted small">灵兽丹库存：' + (state.consumables.petExp || 0) + '</div></div>' +
        '<p class="small dim mt-6">' + esc(tpl.desc) + '</p>' +
        '<div class="bar-line"><span class="lbl">气血</span><div class="grow bar bar-pet"><i style="width:' + pct(active.hp, st.maxHp) + '%"></i></div><span class="val">' + Math.max(0, Math.round(active.hp || 0)) + '/' + st.maxHp + '</span></div>' +
        '<div class="bar-line"><span class="lbl">经验</span><div class="grow bar bar-exp"><i style="width:' + pct(active.exp || 0, E.petExpNext(active.level)) + '%"></i></div><span class="val">' + (active.exp || 0) + '/' + E.petExpNext(active.level) + '</span></div>' +
        '<div class="small mt-8"><b class="gold">灵兽神通【' + esc(tpl.skill) + '】</b>：' + petSkillDesc(tpl) + '<span class="muted tiny">（每 3 回合可使用一次，受迷魂影响较低）</span></div>' +
        '<div class="btn-row mt-8"><button class="btn btn-sm btn-primary" data-action="feed-pet" data-id="' + active.uid + '" ' + (inFight || (state.consumables.petExp || 0) <= 0 ? 'disabled' : '') + '>喂食灵兽丹（经验+100）</button><button class="btn btn-sm" data-action="rest" ' + (inFight ? 'disabled' : '') + '>带灵宠回城休养</button></div>' +
      '</div></div>';
    }

    var cards = state.pets.map(function (p) {
      var st = E.getPetStats(p), isActive = p.uid === state.activePetUid;
      var tpl = D.PET_TEMPLATES[p.phase];
      return '<div class="info-card" style="border-color:' + (isActive ? pc(p.phase) + '99' : pc(p.phase) + '33') + '">' +
        '<div class="between wrap"><div class="flex">' + petArtDiv(p.phase, 'pet-card-thumb') + '<div><b class="serif" style="font-size:15px">' + esc(p.name) + '</b><div class="tiny muted mt-6">Lv.' + p.level + ' · ' + esc(tpl.role) + '</div><div class="mt-6">' + pBadge(p.phase) + '</div></div></div>' + (isActive ? '<span class="tag tag-green">出战</span>' : '') + '</div>' +
        '<div class="tiny dim mt-6">气血 ' + Math.max(0, Math.round(p.hp || 0)) + '/' + st.maxHp + ' · 物攻 ' + st.atk + ' · 法攻 ' + st.matk + ' · 防 ' + st.def + '</div>' +
        '<div class="bar-line mt-6"><span class="lbl">经验</span><div class="grow bar bar-exp"><i style="width:' + pct(p.exp || 0, E.petExpNext(p.level)) + '%"></i></div><span class="val">' + (p.exp || 0) + '/' + E.petExpNext(p.level) + '</span></div>' +
        '<div class="btn-row mt-8"><button class="btn btn-xs ' + (isActive ? '' : 'btn-primary') + '" data-action="active-pet" data-id="' + p.uid + '" ' + (isActive || inFightCheck() ? 'disabled' : '') + '>' + (isActive ? '当前出战' : '令其出战') + '</button>' +
        '<button class="btn btn-xs" data-action="feed-pet" data-id="' + p.uid + '" ' + ((state.consumables.petExp || 0) <= 0 || inFightCheck() ? 'disabled' : '') + '>喂食</button></div></div>';
    }).join('');

    var gallery = D.PHASE_ORDER.map(function (ph) {
      var tpl = D.PET_TEMPLATES[ph], owned = state.pets.filter(function (p) { return p.phase === ph; }).length;
      return '<div class="info-card flex" style="gap:10px;opacity:' + (owned ? 1 : 0.76) + ';border-left:3px solid ' + pc(ph) + '">' + petArtDiv(ph, 'pet-gallery-thumb' + (owned ? '' : ' unowned-art')) + '<div class="grow"><div class="between"><b>' + esc(tpl.name) + '</b>' + pBadge(ph, owned ? '已拥有×' + owned : '未收服') + '</div><div class="tiny muted mt-6">' + esc(tpl.role) + '</div><div class="tiny dim mt-6">神通：' + esc(tpl.skill) + '</div></div></div>';
    }).join('');

    return '<div class="panel"><div class="panel-head"><h3>灵宠契约</h3><div class="flex small muted"><span>' + state.pets.length + '/14 只</span><span>·</span><button class="btn btn-xs" data-action="goto-shop">购买灵兽丹 / 缚灵索</button></div></div><div class="panel-body">' +
      showcase +
      '<div class="info-card mt-10" style="padding:9px 12px"><b class="gold small">如何收服新灵宠？</b><span class="small dim">在野外或精英战斗中点击底部【缚灵索·捕捉】（商店有售），先把目标打到残血成算更高。普通怪与精英可捕捉，首领不可捕捉。每只灵宠都与一种相性对应，共 7 种。</span></div>' +
      '<div class="section-caption mt-12"><span>我的灵宠栏</span></div><div class="card-grid grid-2">' + cards + '</div>' +
      '<div class="section-caption mt-12"><span>七相灵兽图鉴（' + Object.keys(D.PET_TEMPLATES).filter(function (ph) { return state.pets.some(function (p) { return p.phase === ph; }); }).length + '/7 相）</span></div><div class="card-grid grid-2">' + gallery + '</div>' +
    '</div></div>';
  }

  function inFightCheck() { return !!(state.battle && !state.battle.ended); }

  function petSkillDesc(tpl) {
    if (tpl.skillType === 'heal') return '为人物回复约 24% 最大气血并自愈，灵鹿回春之力（冷却 2 回合间隔）。';
    var s = tpl.skillType === 'aoe' ? '对敌方全体造成法术伤害' : '以' + (tpl.kind === 'phy' ? '物理' : '法术') + '灵力重创当前目标';
    var extra = tpl.status ? '，并概率施加【' + D.STATUS[tpl.status.id].name + '】' : '';
    return s + extra + (tpl.restoreMp ? '，同时为你回复 10% 法力' : '') + (tpl.ownerShield ? '，并为你附加厚土护盾' : '') + '。';
  }

  // ---------------- 主区域：坊市 ----------------
  function renderShopView() {
    var goods = Object.keys(D.CONSUMABLES).map(function (k) {
      var c = D.CONSUMABLES[k];
      return '<div class="info-card"><div class="between"><b class="serif" style="font-size:15px">' + esc(c.name) + '</b>' + pBadge(c.phase) + '</div>' +
        '<p class="small dim mt-6" style="min-height:36px">' + esc(c.desc) + '</p>' +
        '<div class="between small muted"><span>持有 ' + (state.consumables[k] || 0) + '</span><span class="gold">单价 ' + c.price + '</span></div>' +
        '<div class="btn-row mt-8"><button class="btn btn-xs btn-primary grow" data-action="buy-consumable" data-id="' + k + '" data-count="1" ' + (state.gold < c.price ? 'disabled' : '') + '>买 1</button>' +
        '<button class="btn btn-xs grow" data-action="buy-consumable" data-id="' + k + '" data-count="5" ' + (state.gold < c.price * 5 ? 'disabled' : '') + '>买 5</button></div></div>';
    }).join('');

    var stock = state.shopStock.map(function (it) { return itemCardHtml(it, 'shop'); }).join('');
    var refreshCost = 60 + state.level * 10;

    return '<div class="panel"><div class="panel-head"><h3>百宝药坊</h3><span class="small gold">持有灵石：' + fmt(state.gold) + '</span></div><div class="panel-body"><div class="card-grid grid-3">' + goods + '</div></div></div>' +
      '<div class="panel mt-8"><div class="panel-head"><h3>神兵阁 · 装备铺</h3><div class="btn-row"><span class="tiny muted">每次升级后回来看看新货</span><button class="btn btn-xs" data-action="refresh-shop" ' + (state.gold < refreshCost ? 'disabled' : '') + '>换新一批货（' + refreshCost + ' 灵石）</button></div></div><div class="panel-body"><div class="card-grid grid-2">' + stock + '</div>' +
      '<div class="passive-note small">铁匠提示：强化可提升装备基础属性 8%/级（最高 +12），前三手必定成功；其后若失败，装备不会碎裂且返还 40% 花费。可在外衣/背包或本页直接强化已穿戴装备。</div>' +
      '<div class="mt-8"><div class="small muted" style="margin-bottom:6px">快捷锻造（当前穿戴）：</div><div class="btn-row">' +
        Object.keys(D.SLOTS).map(function (s) {
          var it = state.equip[s];
          if (!it) return '';
          var info = E.enhanceInfo(it);
          return '<button class="btn btn-xs" data-action="enhance-item" data-id="' + it.uid + '" title="花费 ' + info.cost + ' 灵石，成功率 ' + Math.round(info.rate * 100) + '%" ' + (info.max || state.gold < info.cost ? 'disabled' : '') + '>' + esc(D.SLOTS[s].name + ' +' + it.enhance) + '</button>';
        }).join('') + '</div></div></div></div>' +
      renderTreasureShop();
  }

  function renderTreasureShop() {
    if (!S) return '';
    var cards = Object.keys(S.SPECIALS).map(function (k) {
      var sp = S.SPECIALS[k], price = S.specialPrice(k, state);
      return '<div class="info-card" style="border-top:2px solid ' + pc(sp.phase) + '"><div class="between"><b class="serif" style="font-size:15px">' + esc(sp.name) + '</b>' + pBadge(sp.phase) + '</div>' +
        '<p class="small dim mt-6" style="min-height:36px">' + esc(sp.desc) + '</p>' +
        '<div class="between mt-6"><span class="gold small">兑换 ' + price + ' 灵石</span><button class="btn btn-xs btn-primary" data-action="buy-special" data-id="' + k + '" ' + (state.gold < price ? 'disabled' : '') + '>兑换</button></div></div>';
    }).join('');
    return '<div class="panel mt-8"><div class="panel-head"><h3>珍宝阁 · 灵石兑换</h3><span class="small muted">灵宠蛋 · 悟道灵丹 · 盲盒法器</span></div><div class="panel-body"><div class="card-grid grid-3">' + cards + '</div></div></div>';
  }

  // ---------------- 主区域：江湖社交 ----------------
  function fmtTime(ts) {
    var d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function renderSocialView() {
    if (!S) return '<div class="panel"><div class="panel-body">社交模块未加载</div></div>';
    var so = S.ensureState(state);
    S.seedWorld(state);
    S.tickMarket(state);
    S.updateFriendStatus(state);
    var myListings = so.market.filter(function (l) { return l.kind === 'player'; }).length;
    var nav = '<div class="social-nav">' +
      '<button class="btn btn-sm ' + (ui.socialSub === 'world' ? 'active' : '') + '" data-action="social-sub" data-sub="world">世界频道' + (so.unread ? '<span class="social-count">' + Math.min(99, so.unread) + '</span>' : '') + '</button>' +
      '<button class="btn btn-sm ' + (ui.socialSub === 'friends' ? 'active' : '') + '" data-action="social-sub" data-sub="friends">道友名录<span class="social-count">' + so.friends.length + '</span></button>' +
      '<button class="btn btn-sm ' + (ui.socialSub === 'market' ? 'active' : '') + '" data-action="social-sub" data-sub="market">交易行' + (myListings ? '<span class="social-count">' + myListings + '</span>' : '') + '</button>' +
      '<span class="small muted" style="margin-left:auto;align-self:center">纯单机模拟 · 道友与行情皆随游戏世界流转</span></div>';
    if (ui.socialSub === 'world') return nav + renderWorldPanel(so);
    if (ui.socialSub === 'friends') return nav + renderFriendsPanel(so);
    return nav + renderMarketPanel(so);
  }

  function renderWorldPanel(so) {
    var msgs = so.world.slice().reverse().map(function (m) {
      var cls = m.type === 'system' ? 'system' : m.type === 'self' ? 'self' : 'chat';
      var who = m.type === 'system' ? '' : '<span class="world-who" style="color:' + pc(m.phase) + '">[' + esc(m.speaker) + ']</span>';
      var befriend = m.stranger && m.speakerId ? '<button class="btn btn-xs btn-ghost world-befriend" data-action="add-friend" data-id="' + esc(m.speakerId) + '">结识</button>' : '';
      return '<div class="world-msg ' + cls + '"><span class="world-time">' + fmtTime(m.time) + '</span>' + who + '<span class="world-text">' + esc(m.text) + '</span>' + befriend + '</div>';
    }).join('') || '<div class="small muted">频道初开，静候传音……</div>';
    var online = so.friends.filter(function (f) { return f.online; }).slice(0, 9).map(function (f) {
      return '<div class="online-friend" data-action="goto-friend" data-id="' + esc(f.id) + '"><div class="between"><span class="flex"><span class="online-dot"></span><b class="small">' + esc(f.name) + '</b></span>' + pBadge(f.phase) + '</div>' +
        '<div class="tiny muted mt-6">' + esc(f.status) + '</div></div>';
    }).join('');
    return '<div class="social-layout"><div class="panel"><div class="panel-head"><h3>世界频道</h3><span class="small muted">传音四方 · 每过片刻便有新消息</span></div><div class="panel-body">' +
      '<div class="world-feed" id="world-feed">' + msgs + '</div>' +
      '<div class="social-input-row"><input id="world-input" class="input" maxlength="90" placeholder="向世界频道传音，回车发送…" /><button class="btn btn-primary btn-sm" data-action="send-world">传音</button></div>' +
      '</div></div><div class="panel"><div class="panel-head"><h3>江湖在线</h3><span class="small muted">' + so.friends.filter(function (f) { return f.online; }).length + ' / ' + so.friends.length + '</span></div><div class="panel-body">' +
      (online || '<div class="small muted">名录尚空，去左侧频道点「结识」结交道友。</div>') +
      '<div class="passive-note small mt-8">点击在线道友可查看其详情与互动。</div></div></div></div>';
  }

  function renderFriendsPanel(so) {
    var list = so.friends.slice().sort(function (a, b) { return (b.favor || 0) - (a.favor || 0); });
    var cur = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === ui.selectedFriend) cur = list[i];
    if (!cur && list.length) cur = list[0];
    if (cur) ui.selectedFriend = cur.id;

    var rows = list.map(function (f) {
      var tier = S.friendTier(f.favor || 0);
      return '<button class="friend-row ' + (cur && cur.id === f.id ? 'selected' : '') + '" data-action="select-friend" data-id="' + esc(f.id) + '">' +
        portraitDiv(f.phase, 'friend-portrait') +
        '<div class="grow"><div class="between"><b class="small">' + esc(f.name) + '</b><span class="online-dot ' + (f.online ? '' : 'off') + '" title="' + (f.online ? '在线' : '离线') + '"></span></div>' +
        '<div class="tiny muted">' + esc(D.SECTS.filter(function (s) { return s.id === f.sectId; })[0].name) + ' · Lv.' + f.level + '</div>' +
        '<div class="favor-track"><i style="width:' + (f.favor || 0) + '%"></i></div>' +
        '<div class="tiny mt-6" style="color:' + tier.color + '">' + tier.name + ' · 好感 ' + (f.favor || 0) + '</div></div></button>';
    }).join('') || '<div class="small muted">尚无道友。点击「茶楼寻访」或在世界频道「结识」吧。</div>';

    var detail = '';
    if (cur) {
      var sect = D.SECTS.filter(function (s) { return s.id === cur.sectId; })[0];
      var prof = D.PROFESSIONS.filter(function (p) { return p.id === cur.profId; })[0];
      var pers = S.persOf(cur), tier = S.friendTier(cur.favor || 0);
      var gLeft = S.greetLeft(cur), cLeft = S.chatFavorLeft(cur);
      var chats = (cur.chats || []).map(function (c) {
        return '<div class="chat-line ' + esc(c.from) + '"><span class="chat-bubble">' + esc(c.text) + '</span></div>';
      }).join('') || '<div class="small muted" style="text-align:center;padding:24px 0">尚未传音，打个招呼吧。</div>';
      var consOpts = Object.keys(D.CONSUMABLES).map(function (k) {
        return '<option value="' + k + '" ' + ((state.consumables[k] || 0) <= 0 ? 'disabled' : '') + '>' + esc(D.CONSUMABLES[k].name) + '（持有 ' + (state.consumables[k] || 0) + '）</option>';
      }).join('');
      var equipOpts = state.bag.map(function (it) {
        return '<option value="' + esc(it.uid) + '">' + esc(it.name) + ' · ' + D.RARITIES[it.rarity].name + '</option>';
      }).join('');
      detail = '<div class="panel"><div class="panel-head"><h3>道友详情</h3><button class="btn btn-xs btn-danger-ghost" data-action="remove-friend" data-id="' + esc(cur.id) + '">除名</button></div><div class="panel-body">' +
        '<div class="friend-detail-head" style="--friend-c:' + pc(cur.phase) + ';--friend-soft:' + ps(cur.phase) + '">' + portraitDiv(cur.phase, 'friend-portrait-lg') +
        '<div class="grow"><div class="between wrap"><b class="serif" style="font-size:19px">' + esc(cur.name) + '</b><span class="tag tag-gold" style="color:' + tier.color + '">「' + tier.name + '」</span></div>' +
        '<div class="small dim mt-6">' + esc(sect.name) + ' · ' + esc(prof.name) + ' · Lv.' + cur.level + ' ' + pBadge(cur.phase) + '</div>' +
        '<div class="tiny muted mt-6">性格：' + esc(pers.name) + '（喜好' + esc(pers.like) + '） · ' + esc(pers.desc) + '</div>' +
        '<div class="tiny dim mt-6">近况：' + esc(cur.status) + ' · 战力 ' + cur.power + '</div>' +
        '<div class="between tiny mt-8"><span class="muted">好感度</span><span style="color:' + tier.color + '">' + (cur.favor || 0) + '/100</span></div><div class="favor-track"><i style="width:' + (cur.favor || 0) + '%"></i></div></div></div>' +
        '<div class="btn-row mt-10"><button class="btn btn-xs btn-primary" data-action="greet-friend" data-id="' + esc(cur.id) + '" ' + (gLeft <= 0 ? 'disabled ' : '') + 'title="每日可问候 1 次">' + (gLeft > 0 ? '拱手问候' : '今日已问候') + '</button>' +
        '<button class="btn btn-xs" data-action="gift-panel" data-id="' + esc(cur.id) + '">' + (ui.giftPanel ? '收起赠礼' : '赠礼') + '</button>' +
        '<button class="btn btn-xs" data-action="duel-friend" data-id="' + esc(cur.id) + '">论道切磋</button>' +
        '<button class="btn btn-xs" data-action="invite-friend" data-id="' + esc(cur.id) + '">邀约同行</button></div>' +
        (ui.giftPanel ? '<div class="gift-panel"><div class="small gold">赠礼（每人每日 3 次 · 喜好加成）</div>' +
          '<div class="btn-row mt-6"><span class="tiny muted">赠灵石：</span>' +
          [100, 300, 500].map(function (n) { return '<button class="btn btn-xs" data-action="gift-gold" data-id="' + esc(cur.id) + '" data-count="' + n + '" ' + (state.gold < n ? 'disabled' : '') + '>' + n + '</button>'; }).join('') + '</div>' +
          '<div class="btn-row mt-6"><select id="gift-cons" class="input btn-xs">' + consOpts + '</select><button class="btn btn-xs btn-primary" data-action="gift-cons" data-id="' + esc(cur.id) + '">赠丹药</button></div>' +
          '<div class="btn-row mt-6"><select id="gift-equip" class="input btn-xs">' + (equipOpts || '<option value="">背包中暂无装备</option>') + '</select><button class="btn btn-xs btn-primary" data-action="gift-equip" data-id="' + esc(cur.id) + '" ' + (!equipOpts ? 'disabled' : '') + '>赠装备</button></div>' +
          '<div class="tiny muted mt-6">相性相合额外 +2 好感；情谊分初识、点头之交、道友、知己、莫逆之交五阶。</div></div>' : '') +
        '<div class="section-caption mt-10"><span>与「' + esc(cur.name) + '」的传音</span><span class="tiny">' + (cur.chats || []).length + ' 条 · 今日涨好感 ' + cLeft + '/5</span></div>' +
        '<div class="chat-feed" id="chat-feed">' + chats + '</div>' +
        '<div class="social-input-row"><input id="friend-chat-input" class="input" maxlength="80" placeholder="私聊传音，回车发送…" data-friend="' + esc(cur.id) + '" /><button class="btn btn-primary btn-sm" data-action="send-chat" data-id="' + esc(cur.id) + '">发送</button></div>' +
        '</div></div>';
    } else {
      detail = '<div class="panel"><div class="panel-head"><h3>道友详情</h3></div><div class="panel-body"><div class="small muted">你还没有道友，点击左侧「茶楼寻访」或在世界频道「结识」一位吧。</div></div></div>';
    }
    var seekCost = 80 + state.level * 12;
    return '<div class="social-layout-friends"><div class="panel"><div class="panel-head"><h3>道友名录</h3><button class="btn btn-xs btn-primary" data-action="seek-friend" ' + (state.gold < seekCost ? 'disabled' : '') + '>茶楼寻访（' + seekCost + '）</button></div><div class="panel-body">' + rows + '</div></div>' + detail + '</div>';
  }

  function renderMarketPanel(so) {
    var mine = so.market.filter(function (l) { return l.kind === 'player'; });
    var npcList = so.market.filter(function (l) { return l.kind === 'npc'; });
    var tab = '<div class="filter-bar mb-8"><button class="btn btn-xs ' + (ui.marketTab === 'buy' ? 'btn-primary' : '') + '" data-action="market-tab" data-sub="buy">市场淘货（' + npcList.length + '）</button>' +
      '<button class="btn btn-xs ' + (ui.marketTab === 'sell' ? 'btn-primary' : '') + '" data-action="market-tab" data-sub="sell">寄售与求购（' + mine.length + '）</button></div>';

    var body = '';
    if (ui.marketTab === 'buy') {
      var cards = npcList.map(function (l) {
        return '<div>' + itemCardHtml(l.item, 'market', l.id) + '<div class="tiny muted mt-6">卖家：' + esc(l.seller) + ' · ' + pBadge(l.sellerPhase) + '</div></div>';
      }).join('') || '<div class="small muted">市场暂时空空如也，稍候片刻即有道友上新货。</div>';
      body = '<div class="panel"><div class="panel-head"><h3>交易行 · 在售法器</h3><span class="small gold">持有灵石 ' + fmt(state.gold) + '</span></div><div class="panel-body"><div class="market-grid">' + cards + '</div>' +
        '<div class="passive-note small mt-8">交易行商品由江湖道友挂售，价格随行情浮动；购入的装备直接进入行囊并录入图鉴。</div></div></div>';
    } else {
      var bagOpts = state.bag.map(function (it) {
        return '<option value="' + esc(it.uid) + '" data-price="' + it.price + '">' + esc(it.name) + ' · ' + D.RARITIES[it.rarity].name + '（参考价 ' + it.price + '）</option>';
      }).join('');
      var myRows = mine.map(function (l) {
        return '<div class="want-row"><div class="grow"><b class="small">' + esc(l.item.name) + '</b> ' + pBadge(l.item.phase) + '<div class="tiny muted mt-6">标价 ' + l.price + ' 灵石 · 参考价 ' + l.item.price + ' · 定价越合理越易售出</div></div>' +
          '<button class="btn btn-xs btn-danger-ghost" data-action="cancel-listing" data-id="' + esc(l.id) + '">下架取回</button></div>';
      }).join('') || '<div class="small muted">暂无寄售中的装备。</div>';
      var wants = so.wants.map(function (w) {
        var matches = state.bag.filter(function (it) { return it.phase === w.phase && it.slot === w.slot && it.rarity >= w.minRarity; });
        var btns = matches.map(function (it) {
          return '<button class="btn btn-xs btn-primary" data-action="sell-want" data-id="' + esc(w.id) + '" data-item="' + esc(it.uid) + '">交付【' + esc(it.name) + '】</button>';
        }).join('') || '<span class="tiny muted">行囊中暂无符合要求的装备</span>';
        return '<div class="want-row"><div class="grow"><b class="small">' + esc(w.buyer) + ' 求购</b> ' + pBadge(w.phase) + '<div class="tiny dim mt-6">' + esc(w.note) + ' · 溢价 <b class="gold">' + w.price + ' 灵石</b></div>' +
          '<div class="want-matches">' + btns + '</div></div></div>';
      }).join('') || '<div class="small muted">暂无求购单。</div>';
      body = '<div class="panel"><div class="panel-head"><h3>寄售法器</h3><span class="small muted">手续费 5%，成交自动入账</span></div><div class="panel-body">' +
        '<div class="btn-row"><select id="list-item" class="input">' + (bagOpts || '<option value="">行囊中暂无装备</option>') + '</select>' +
        '<input id="list-price" class="input" type="number" min="20" style="width:110px" placeholder="标价" />' +
        '<button class="btn btn-xs btn-primary" data-action="list-item" ' + (!bagOpts ? 'disabled' : '') + '>寄售</button></div>' +
        '<div class="tiny muted mt-6">留空标价则按参考价寄售；定价在参考价 0.5~4 倍之间。道友每隔片刻会路过，定价合理更易成交。</div>' +
        '<div class="section-caption mt-10"><span>我的寄售（' + mine.length + '/6）</span></div>' + myRows + '</div></div>' +
        '<div class="panel mt-8"><div class="panel-head"><h3>江湖求购单</h3><span class="small muted">溢价 30%~50% 收购</span></div><div class="panel-body">' + wants + '</div></div>';
    }
    var st = so.stats || {};
    return tab + body + '<div class="panel mt-8"><div class="panel-head"><h3>交易记录</h3><span class="small muted">本地江湖统计</span></div><div class="panel-body"><div class="btn-row small dim">' +
      '<span>市场购入 <b class="gold">' + (st.trades || 0) + '</b> 笔</span><span>· 寄售成交 <b class="gold">' + (st.sold || 0) + '</b> 笔</span>' +
      '<span>· 传音 <b class="gold">' + (st.chats || 0) + '</b> 次</span><span>· 赠礼 <b class="gold">' + (st.gifts || 0) + '</b> 次</span>' +
      '<span>· 切磋 <b class="gold">' + (st.duels || 0) + '</b> 场</span></div></div></div>';
  }

  // ---------------- 主区域：七相图鉴 ----------------
  function wheelSvg() {
    var cx = 180, cy = 162, r = 116;
    var pos = {};
    D.PHASE_ORDER.forEach(function (p, i) {
      var ang = (-90 + i * (360 / 7)) * Math.PI / 180;
      pos[p] = { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
    });
    var markers = D.PHASE_ORDER.map(function (p, i) {
      return '<marker id="arr' + i + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="' + pc(p) + '" /></marker>';
    }).join('');

    var lines = '';
    D.PHASE_ORDER.forEach(function (p, i) {
      var a = pos[p];
      D.PHASES[p].controls.forEach(function (t) {
        var b = pos[t];
        var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy);
        var sx = a.x + dx / len * 29, sy = a.y + dy / len * 29, ex = b.x - dx / len * 32, ey = b.y - dy / len * 32;
        // 弧线向轮盘外侧弯曲，避免所有克制线穿过圆心文字
        var mx = (sx + ex) / 2, my = (sy + ey) / 2;
        var qx = mx + (mx - cx) * 0.46, qy = my + (my - cy) * 0.46;
        var activeEdge = ui.codexPhase === p || ui.codexPhase === t;
        lines += '<path d="M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q ' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + '" fill="none" stroke="' + pc(p) + '" stroke-width="' + (activeEdge ? 2.3 : 1.1) + '" opacity="' + (activeEdge ? 0.95 : 0.17) + '" marker-end="url(#arr' + i + ')" />';
      });
    });

    var nodes = D.PHASE_ORDER.map(function (p) {
      var o = pos[p], sel = ui.codexPhase === p;
      return '<g class="wheel-node" data-action="codex-phase" data-phase="' + p + '" style="color:' + pc(p) + '">' +
        '<circle cx="' + o.x + '" cy="' + o.y + '" r="' + (sel ? 31 : 27) + '" fill="' + (sel ? ps(p) : '#131d27') + '" stroke="' + pc(p) + '" stroke-width="' + (sel ? 3 : 1.5) + '" />' +
        '<text x="' + o.x + '" y="' + (o.y + 6) + '" text-anchor="middle" fill="' + pc(p) + '" font-size="21" font-weight="bold" font-family="serif">' + D.PHASES[p].symbol + '</text>' +
        '<text x="' + o.x + '" y="' + (o.y + 45) + '" text-anchor="middle" fill="#c9c2b4" font-size="11">' + p + '</text></g>';
    }).join('');

    return '<svg class="phase-wheel" viewBox="0 0 360 324" role="img" aria-label="七相克制罗盘"><defs>' + markers + '</defs>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(212,178,84,.18)" stroke-dasharray="3 5" />' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="46" fill="rgba(212,178,84,.07)" stroke="rgba(212,178,84,.3)" />' +
      '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" fill="#f2d07b" font-size="16" font-weight="bold" font-family="serif">七相</text>' +
      '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" fill="#b8b3a8" font-size="11">相生相克</text>' +
      lines + nodes + '</svg>';
  }

  function renderCodexView() {
    var p = ui.codexPhase, info = D.PHASES[p];
    var weakTo = counterPhases(p);
    var sect = D.SECTS.filter(function (s) { return s.phase === p; })[0];
    var pet = D.PET_TEMPLATES[p];

    var tableRows = D.PHASE_ORDER.map(function (ph) {
      var it = D.PHASES[ph];
      return '<tr><td>' + pBadge(ph, it.name.slice(0, 2)) + '</td><td style="color:' + pc(ph) + '">' + it.controls.join('、') + '</td><td>' + counterPhases(ph).join('、') + '</td><td>' + it.statusName + '</td><td class="muted small">' + esc(it.motto) + '</td></tr>';
    }).join('');

    var sectCards = D.SECTS.map(function (s) {
      return '<div class="info-card" style="border-top:2px solid ' + pc(s.phase) + '"><div class="flex"><div class="grow"><div class="between"><b class="serif" style="font-size:15px">' + esc(s.name) + '</b>' + pBadge(s.phase, s.kind === 'phy' ? '物理' : '法术') + '</div><div class="tiny gold mt-6">「' + esc(s.motto) + '」</div></div>' + portraitDiv(s.phase, 'sect-card-thumb') + '</div>' +
        '<p class="tiny dim mt-6">' + esc(s.desc) + '</p><div class="tiny"><b style="color:' + pc(s.phase) + '">' + esc(s.passive.name) + '</b>：' + esc(s.passive.desc) + '</div>' +
        '<div class="tiny muted mt-6">镇派功法：' + D.SECT_SKILLS[s.id].map(function (sk) { return sk.name; }).join(' · ') + '</div></div>';
    }).join('');

    var profCards = D.PROFESSIONS.map(function (pr) {
      return '<div class="info-card"><div class="flex">' + portraitDiv(pr.affinity, 'prof-card-thumb') + '<div class="grow"><div class="between wrap"><b class="serif" style="font-size:15px">' + pr.icon + ' · ' + esc(pr.name) + '</b>' + pBadge(pr.affinity) + '</div><div class="tiny gold mt-6">' + esc(pr.role) + '</div></div></div><p class="tiny dim mt-6">' + esc(pr.desc) + '</p><div class="tiny"><b class="gold">' + esc(pr.passive.name) + '</b>：' + esc(pr.passive.desc) + '</div></div>';
    }).join('');

    var monCards = D.REGIONS.map(function (r) {
      var ids = r.pool.concat([r.boss]);
      return ids.map(function (id) {
        var m = D.MONSTERS[id], seen = state.codexMonsters[id];
        return '<div class="info-card" style="padding:9px;opacity:' + (seen ? 1 : 0.58) + '"><div class="between"><b class="small">' + (seen ? esc(m.name) : '未遭遇的妖物') + '</b>' + pBadge(m.phase) + '</div><div class="tiny muted mt-6">' + esc(r.name) + (m.boss ? ' · 首领' : '') + '</div>' + (seen ? '<div class="tiny dim mt-6">' + esc(m.lore) + '</div>' : '') + '</div>';
      }).join('');
    }).join('');

    return '<div class="panel"><div class="panel-head"><h3>七相轮盘</h3><span class="small muted">箭头由克制方指向被克方 · 点击节点查看</span></div><div class="panel-body"><div class="wheel-wrap">' + wheelSvg() +
      '<div class="info-card" style="border-color:' + pc(p) + '66;background:' + ps(p) + ';padding:16px">' +
        '<div class="codex-banner-wrap">' + portraitDiv(p, 'codex-detail-banner') + '<span class="codex-banner-tag">' + p + '相修士 · 立绘典藏</span></div>' +
        '<div class="flex"><span class="phase-orb" style="color:' + pc(p) + ';background:rgba(10,15,20,.6);border-color:' + pc(p) + '">' + info.symbol + '</span><div><h3 class="serif" style="margin:0;font-size:22px;color:' + pc(p) + '">' + info.name + '</h3><div class="tiny dim">「' + esc(info.motto) + '」</div></div></div>' +
        '<p class="small dim mt-10">' + esc(info.desc) + '</p>' +
        '<div class="small mt-8"><b class="gold">克制关系</b>：克【' + info.controls.join('、') + '】　被【' + weakTo.join('、') + '】克制</div>' +
        '<div class="small mt-6"><b class="gold">招牌障碍</b>：【' + info.statusName + '】— ' + esc(D.STATUS[info.status].desc) + '</div>' +
        '<div class="small mt-6"><b class="gold">代表势力</b>：门派「' + esc(sect.name) + '」 · 灵兽「' + esc(pet.name) + '」</div>' +
      '</div></div></div></div>' +

      '<div class="panel mt-8"><div class="panel-head"><h3>七相关系总表</h3><span class="small muted">克制伤害 ×1.30 · 被克伤害 ×0.80 · 同相 ×1.08</span></div><div class="panel-body" style="overflow-x:auto"><table class="relation-table"><thead><tr><th>相性</th><th>所克之相</th><th>克我之相</th><th>招牌障碍</th><th>相性箴言</th></tr></thead><tbody>' + tableRows + '</tbody></table></div></div>' +
      '<div class="panel mt-8"><div class="panel-head"><h3>七大门派</h3><span class="small muted">门派与本相绑定</span></div><div class="panel-body"><div class="card-grid grid-2">' + sectCards + '</div></div></div>' +
      '<div class="panel mt-8"><div class="panel-head"><h3>四大职业</h3><span class="small muted">职业可与任意门派自由组合</span></div><div class="panel-body"><div class="card-grid grid-2">' + profCards + '</div></div></div>' +
      '<div class="panel mt-8"><div class="panel-head"><h3>妖怪风物志</h3><span class="small muted">已收录 ' + Object.keys(state.codexMonsters).length + ' 种</span></div><div class="panel-body"><div class="card-grid grid-3">' + monCards + '</div></div></div>';
  }

  function renderView() {
    var root = document.getElementById('view-root');
    if (ui.tab === 'battle') root.innerHTML = renderBattleView();
    else if (ui.tab === 'role') root.innerHTML = renderRoleView();
    else if (ui.tab === 'bag') root.innerHTML = renderBagView();
    else if (ui.tab === 'pet') root.innerHTML = renderPetView();
    else if (ui.tab === 'shop') root.innerHTML = renderShopView();
    else if (ui.tab === 'social') root.innerHTML = renderSocialView();
    else if (ui.tab === 'codex') root.innerHTML = renderCodexView();
    if (window.BattleVFX && ui.tab === 'battle' && state.battle) BattleVFX.onStageRendered(state.battle.regionPhase);
    scrollLogIfNeeded();
  }

  function clearMainUI() {
    ['char-card', 'attr-card', 'phase-card', 'quest-panel', 'intel-panel', 'phase-quick'].forEach(function (id) {
      document.getElementById(id).innerHTML = '';
    });
    document.getElementById('top-resources').innerHTML = '';
    document.getElementById('view-root').innerHTML = '';
  }

  function renderAll() {
    if (!state) return;
    renderChrome();
    renderView();
  }

  // ---------------- 战斗动作封装与自动历练 ----------------
  function doRound(action, fromAuto) {
    if (!state || !state.battle || state.battle.ended) return;
    var beforeLogLen = state.logs.length;
    var res = E.performAction(state, action);
    var newLogs = state.logs.slice(beforeLogLen);
    if (res.ended) {
      ui.auto = res.result === 'victory' ? ui.auto : false;
      if (res.result === 'defeat') toast('你不幸战败，已损失少量灵石并恢复五成气血。可回城调息后卷土重来。', false);
      E.checkTitles(state);
    }
    persist(true);
    renderAll();
    if (window.BattleVFX) BattleVFX.playEvents(newLogs, { result: res.ended ? res.result : null });
    else {
      if (newLogs.some(function (l) { return l.type === 'crit'; })) playTone('crit');
      if (res.ended) playTone(res.result === 'victory' ? 'win' : 'loss');
    }
    if (ui.auto) scheduleAuto();
  }

  function scheduleAuto() {
    clearTimeout(ui.autoTimer);
    if (!ui.auto) return;
    ui.autoTimer = setTimeout(function () {
      if (!ui.auto || !state) return;
      if (ui.modalOpen || document.getElementById('onboarding-root').innerHTML) { scheduleAuto(); return; }
      if (state.battle && !state.battle.ended) {
        doRound(E.aiChooseAction(state), true);
        scheduleAuto();
      } else {
        if (state.battle && state.battle.result === 'defeat') {
          ui.auto = false; renderAll(); return;
        }
        var st = E.calcStats(state);
        if (state.hp < st.maxHp * 0.5 || state.mp < st.maxMp * 0.3) E.rest(state);
        var mode = (state.battle && state.battle.mode) ? state.battle.mode : ui.lastMode || 'normal';
        var r = E.startBattle(state, { regionId: state.regionId, mode: mode });
        if (!r.ok) { ui.auto = false; toast(r.msg, false); }
        persist(true); renderAll();
        scheduleAuto();
      }
    }, window.BattleVFX && BattleVFX.getMode() === 'high' ? 1120 : 760);
  }

  function toggleAuto() {
    ui.auto = !ui.auto;
    playTone('click');
    if (ui.auto) {
      toast('自动历练已开启：系统会自动施放功法、嗑药解控，并在战间免费调息。点击「自动历练」按钮或按 A 随时停止。', true);
      // 若当前在城镇，立即发起第一场
      if (!state.battle || state.battle.ended) {
        var lastMode = state.battle && state.battle.mode ? state.battle.mode : ui.lastMode;
        var r = E.startBattle(state, { regionId: state.regionId, mode: lastMode || 'normal' });
        if (!r.ok) { ui.auto = false; toast(r.msg, false); }
      }
      scheduleAuto();
    } else {
      clearTimeout(ui.autoTimer);
      toast('自动历练已暂停');
    }
    renderAll();
  }

  // ---------------- 事件分发 ----------------
  function handleAction(action, el) {
    if (action === 'open-help') { openHelp(); return; }
    if (action === 'close-modal') { closeModal(); return; }
    if (action === 'confirm-yes') {
      var cb = ui.confirmCb; closeModal();
      if (typeof cb === 'function') cb();
      return;
    }
    if (!state) return;

    switch (action) {
      case 'manual-save': persist(false); toast('存档已写入本地浏览器', true); break;
      case 'export-save': exportSave(); break;
      case 'toggle-sound':
        ui.sound = !ui.sound;
        try { localStorage.setItem(SOUND_KEY, ui.sound ? 'on' : 'off'); } catch (e) {}
        if (window.BattleVFX) BattleVFX.setSound(ui.sound);
        renderChrome(); if (ui.sound) playTone('click');
        break;
      case 'toggle-vfx':
        if (window.BattleVFX) {
          var m = BattleVFX.toggleMode();
          toast(m === 'high' ? '已开启完整相性特效与震屏演出' : '已切换省电模式：减少粒子并关闭震屏', true);
        }
        renderChrome();
        break;
      case 'toggle-bgm':
        if (window.GameBGM) {
          GameBGM.unlock();
          var next = !GameBGM.getState().enabled;
          GameBGM.setEnabled(next);
          toast(next ? '已开启背景音乐，将随场景自动切曲' : '已关闭背景音乐', true);
        }
        renderChrome();
        break;
      case 'restart-game':
        confirmDialog('重开仙途？', '这会清除当前角色的本地存档，并返回创角界面重新选择门派与职业。若想保留当前角色，请先点击「导出」备份存档。', function () {
          try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
          state = null; closeModal(); clearMainUI(); showOnboarding();
        }, '确认重开');
        break;
      case 'add-stat': notifyResult(E.allocateStat(state, el.getAttribute('data-key'), parseInt(el.getAttribute('data-count') || '1', 10)), true); afterChange(); break;
      case 'auto-alloc': notifyResult(E.autoAllocateStats(state)); afterChange(); break;
      case 'reset-stats': notifyResult(E.resetStats(state)); afterChange(); break;
      case 'add-phase': notifyResult(E.allocatePhase(state, el.getAttribute('data-phase'), parseInt(el.getAttribute('data-count') || '1', 10)), true); afterChange(); break;
      case 'reset-phases': notifyResult(E.resetPhases(state)); afterChange(); break;
      case 'upgrade-skill': notifyResult(E.upgradeSkill(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'set-title': notifyResult(E.setTitle(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'equip-item': notifyResult(E.equipItem(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'unequip': notifyResult(E.unequipItem(state, el.getAttribute('data-slot'))); afterChange(); break;
      case 'enhance-item': {
        var r = E.enhanceItem(state, el.getAttribute('data-id'));
        if (r.ok && r.success !== false) playTone('win'); else playTone('click');
        notifyResult(r); afterChange(); break;
      }
      case 'auto-enhance': {
        var owned = Object.keys(state.equip).map(function (s) { return state.equip[s]; }).filter(Boolean).sort(function (a, b) { return (a.enhance || 0) - (b.enhance || 0); });
        if (!owned.length) { toast('身上还没有穿戴装备', false); break; }
        var rr = E.enhanceItem(state, owned[0].uid); notifyResult(rr); afterChange(); break;
      }
      case 'sell-item': notifyResult(E.sellItem(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'sell-common': {
        var commons = state.bag.filter(function (it) { return it.rarity <= 1; });
        if (!commons.length) { toast('背包中没有凡品或良品装备', false); break; }
        var total = commons.reduce(function (s, it) { return s + E.itemSellPrice(it); }, 0);
        confirmDialog('出售低阶装备', '将一次性出售背包中 ' + commons.length + ' 件凡品/良品装备（灵品及以上保留），预计获得约 ' + total + ' 灵石。确认出售？', function () {
          var sum = 0;
          state.bag = state.bag.filter(function (it) {
            if (it.rarity <= 1) { sum += E.itemSellPrice(it); return false; }
            return true;
          });
          state.gold += sum;
          toast('已售出低阶装备，获得 ' + sum + ' 灵石', true);
          afterChange();
        }, '全部出售');
        break;
      }
      case 'bag-filter-phase': ui.bagPhase = el.getAttribute('data-id'); renderAll(); break;
      case 'filter-skill': ui.skillOrigin = el.getAttribute('data-id'); renderAll(); break;
      case 'filter-log': ui.logFilter = el.getAttribute('data-id'); renderAll(); break;
      case 'goto-codex': ui.tab = 'codex'; renderAll(); break;
      case 'goto-shop': ui.tab = 'shop'; renderAll(); break;
      case 'codex-phase': ui.codexPhase = el.getAttribute('data-phase'); renderView(); break;
      case 'claim-quest': notifyResult(E.claimQuest(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'buy-consumable': notifyResult(E.buyConsumable(state, el.getAttribute('data-id'), parseInt(el.getAttribute('data-count') || '1', 10))); afterChange(); break;
      case 'buy-shop-item': notifyResult(E.buyShopItem(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'refresh-shop': notifyResult(E.refreshShop(state)); afterChange(); break;
      case 'set-pet-stance':
        if (state.battle) state.battle.petStance = el.value; break;
      case 'active-pet': notifyResult(E.setActivePet(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'feed-pet': notifyResult(E.feedPet(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'select-region':
        state.regionId = el.getAttribute('data-id');
        E.rest(state);
        renderAll(); persist(true); playTone('click'); break;
      case 'start-battle': {
        ui.auto = false; clearTimeout(ui.autoTimer);
        var mode = el.getAttribute('data-mode') || 'normal';
        var bMode = mode;
        if (mode !== 'tower' && state.battle && state.battle.mode === 'tower' && state.battle.ended) bMode = mode;
        var stB = E.startBattle(state, { regionId: state.regionId, mode: bMode });
        if (stB.ok) { ui.lastMode = mode; playTone('click'); afterChange(); }
        else notifyResult(stB);
        break;
      }
      case 'close-result':
        state.battle = null; ui.auto = false; clearTimeout(ui.autoTimer); afterChange(); break;
      case 'rest':
        var rr2 = E.rest(state); notifyResult(rr2); afterChange(); break;
      case 'adventure': {
        var adv = E.rollAdventure(state);
        if (adv.kind === 'battle') { playTone('click'); afterChange(); toast('奇遇触发：暗处跳出妖物，进入战斗！'); }
        else if (adv.kind === 'treasure') { toast(adv.msg, true); afterChange(); }
        else if (adv.kind === 'event') {
          openEventModal(adv.event);
          afterChange();
        }
        break;
      }
      case 'event-choice': {
        var out = E.resolveEventChoice(state, el.getAttribute('data-event'), el.getAttribute('data-effect'));
        if (out.ok) { closeModal(); toast(out.msg, true); playTone('win'); afterChange(); }
        else toast(out.msg, false);
        break;
      }
      case 'target-enemy':
        if (state.battle && !state.battle.ended) {
          state.battle.targetUid = el.getAttribute('data-id'); renderView(); playTone('click');
        }
        break;
      case 'basic-attack': doRound({ type: 'basic' }); break;
      case 'defend': doRound({ type: 'defend' }); break;
      case 'escape': doRound({ type: 'escape' }); break;
      case 'use-skill': doRound({ type: 'skill', id: el.getAttribute('data-id') }); break;
      case 'use-item': doRound({ type: 'item', id: el.getAttribute('data-id') }); break;
      case 'toggle-auto': toggleAuto(); break;
      case 'toggle-fullscreen': toggleFullscreen(); break;
      case 'toggle-more': {
        var tb = document.querySelector('.topbar');
        if (tb) tb.classList.toggle('more-open');
        break;
      }

      // ---- 江湖社交 ----
      case 'social-sub': {
        ui.socialSub = el.getAttribute('data-sub') || 'world';
        if (S) { var so = S.ensureState(state); so.unread = 0; }
        renderAll();
        break;
      }
      case 'goto-friend': {
        ui.socialSub = 'friends';
        ui.selectedFriend = el.getAttribute('data-id');
        ui.giftPanel = false;
        if (S) S.ensureState(state).unread = 0;
        renderAll();
        break;
      }
      case 'send-world': {
        var wi = document.getElementById('world-input');
        var r = S.sendWorld(state, wi ? wi.value : '');
        notifyResult(r); if (r.ok) { if (wi) wi.value = ''; afterChange(); }
        break;
      }
      case 'add-friend': notifyResult(S.befriendStranger(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'seek-friend': notifyResult(S.seekFriend(state)); afterChange(); break;
      case 'select-friend': ui.selectedFriend = el.getAttribute('data-id'); ui.giftPanel = false; renderAll(); break;
      case 'gift-panel': ui.selectedFriend = el.getAttribute('data-id'); ui.giftPanel = !ui.giftPanel; renderAll(); break;
      case 'remove-friend': {
        var fid = el.getAttribute('data-id');
        var target = S.findFriend(S.ensureState(state), fid);
        confirmDialog('移出道友名录？', '确定将「' + (target ? target.name : '该道友') + '」移出名录吗？好感与传音记录将一并清除。', function () {
          notifyResult(S.removeFriend(state, fid)); afterChange();
        }, '确认除名');
        break;
      }
      case 'greet-friend': notifyResult(S.greetFriend(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'duel-friend': notifyResult(S.duelFriend(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'invite-friend': notifyResult(S.inviteFriend(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'send-chat': {
        var ci = document.getElementById('friend-chat-input');
        var cr = S.chatFriend(state, el.getAttribute('data-id'), ci ? ci.value : '');
        notifyResult(cr); if (cr.ok) { if (ci) ci.value = ''; afterChange(); }
        break;
      }
      case 'gift-gold': notifyResult(S.giftFriend(state, el.getAttribute('data-id'), 'gold', parseInt(el.getAttribute('data-count') || '100', 10))); afterChange(); break;
      case 'gift-cons': {
        var gs = document.getElementById('gift-cons');
        notifyResult(S.giftFriend(state, el.getAttribute('data-id'), 'consumable', gs ? gs.value : '')); afterChange();
        break;
      }
      case 'gift-equip': {
        var ge = document.getElementById('gift-equip');
        notifyResult(S.giftFriend(state, el.getAttribute('data-id'), 'equip', ge ? ge.value : '')); afterChange();
        break;
      }
      case 'market-tab': ui.marketTab = el.getAttribute('data-sub') || 'buy'; renderAll(); break;
      case 'list-item': {
        var li = document.getElementById('list-item'), lp = document.getElementById('list-price');
        notifyResult(S.listItem(state, li ? li.value : '', lp ? lp.value : '')); afterChange();
        break;
      }
      case 'cancel-listing': notifyResult(S.cancelListing(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'buy-listing': notifyResult(S.buyListing(state, el.getAttribute('data-id'))); afterChange(); break;
      case 'sell-want': notifyResult(S.sellToWant(state, el.getAttribute('data-id'), el.getAttribute('data-item'))); afterChange(); break;
      case 'buy-special': notifyResult(S.buySpecial(state, el.getAttribute('data-id'))); afterChange(); break;
    }
  }

  function afterChange() {
    E.checkTitles(state);
    persist(true);
    renderAll();
  }

  function openEventModal(ev) {
    var html = '<div class="region-hero" data-symbol="' + D.PHASES[ev.phase].symbol + '" style="margin-bottom:12px">' + pBadge(ev.phase, '奇遇') + '<h3 class="serif" style="margin:8px 0 6px">' + esc(ev.title) + '</h3><p class="region-scene" style="max-width:100%">' + esc(ev.text) + '</p></div>' +
      '<div class="card-grid">';
    ev.options.forEach(function (opt) {
      var disabled = (opt.effect === 'offer' && state.gold < 100) || (opt.effect === 'buyMystery' && state.gold < 380) || (opt.effect === 'buyEgg' && state.gold < 300);
      html += '<button class="info-card" style="text-align:left" data-action="event-choice" data-event="' + ev.id + '" data-effect="' + opt.effect + '" ' + (disabled ? 'disabled' : '') + '>' +
        '<b class="gold serif">' + esc(opt.label) + '</b><div class="small muted mt-6">' + esc(opt.hint) + (disabled ? '（灵石不足）' : '') + '</div></button>';
    });
    html += '</div>';
    openModal({ title: '奇遇 · ' + ev.title, subtitle: '天地机缘稍纵即逝，选择将立即结算', html: html, closable: true });
  }

  function exportSave() {
    if (!state) return;
    persist(true);
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '七相仙录-' + state.name + '-Lv' + state.level + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('存档文件已导出，请妥善保存', true);
  }

  function importSaveFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        var ns = E.normalizeState(parsed);
        if (!ns) throw new Error('不是有效的《七相仙录》存档');
        state = ns; ui.auto = false; clearTimeout(ui.autoTimer);
        document.getElementById('onboarding-root').innerHTML = '';
        closeModal(); afterChange();
        toast('存档导入成功：道友「' + state.name + '」（Lv.' + state.level + '）', true);
      } catch (err) { toast('导入失败：' + err.message, false); }
    };
    reader.readAsText(file, 'utf-8');
  }

  // 全局点击代理
  function syncBgmScene() {
    if (!window.GameBGM) return;
    var scene = 'town';
    if (state && state.battle && !state.battle.ended) {
      scene = (state.battle.mode === 'boss' || state.battle.mode === 'tower') ? 'boss' : 'battle';
    }
    GameBGM.play(scene);
  }

  function unlockAudioOnce() {
    if (window.GameBGM) GameBGM.unlock();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
    document.addEventListener(evt, unlockAudioOnce, { once: true, passive: true });
  });

  function toggleFullscreen() {
    var el = document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) req.call(el);
        else toast('当前浏览器不支持全屏 API，页面已按视口铺满显示', true);
      } else {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document);
      }
    } catch (err) { toast('全屏切换失败：' + err.message, false); }
  }
  function syncFullscreenBtn() {
    var btn = document.getElementById('fullscreen-btn');
    if (!btn) return;
    var on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    btn.textContent = on ? '退出全屏' : '全屏';
    document.body.classList.toggle('is-fullscreen', on);
  }
  document.addEventListener('fullscreenchange', syncFullscreenBtn);
  document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);

  document.addEventListener('click', function (e) {
    if (window.GameBGM) GameBGM.unlock();
    var obEl = e.target.closest('[data-ob]');
    if (obEl) {
      var type = obEl.getAttribute('data-ob');
      if (type === 'sect') ui.ob.sectId = obEl.getAttribute('data-id');
      if (type === 'prof') ui.ob.profId = obEl.getAttribute('data-id');
      if (type === 'fate') ui.ob.fateId = obEl.getAttribute('data-id');
      renderOnboarding();
      var inp = document.getElementById('ob-name');
      if (inp) inp.value = ui.ob.name;
      return;
    }
    var obAction = e.target.closest('[data-ob-action]');
    if (obAction) {
      var act = obAction.getAttribute('data-ob-action');
      if (act === 'random-name') {
        var oldName = ui.ob.name;
        ui.ob.name = randomName();
        if (ui.ob.name === oldName) ui.ob.name = randomName();
        renderOnboarding();
      } else if (act === 'quick-random') finishOnboarding(true);
      else if (act === 'start') {
        var checkbox = document.getElementById('ob-auto');
        if (checkbox) ui.ob.autoAlloc = checkbox.checked;
        finishOnboarding(false);
      }
      return;
    }

    var tabEl = e.target.closest('[data-tab]');
    if (tabEl) {
      if (!state) return;
      ui.tab = tabEl.getAttribute('data-tab');
      if (ui.tab === 'social' && S) {
        S.seedWorld(state);
        S.tickMarket(state);
        S.ensureState(state).unread = 0;
        persist(true);
      }
      playTone('click');
      renderAll();
      return;
    }

    var actEl = e.target.closest('[data-action]');
    if (actEl) {
      if (actEl.tagName === 'BUTTON' && actEl.disabled) return;
      var actName = actEl.getAttribute('data-action');
      if (actName !== 'toggle-more') {
        var openBar = document.querySelector('.topbar.more-open');
        if (openBar) openBar.classList.remove('more-open');
      }
      handleAction(actName, actEl);
      return;
    }
    var openTopbar = document.querySelector('.topbar.more-open');
    if (openTopbar && !e.target.closest('.top-actions')) openTopbar.classList.remove('more-open');

    if (e.target.id === 'modal-root' && ui.modalOpen) closeModal();
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'ob-name' && ui.ob) ui.ob.name = e.target.value;
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute('data-change') === 'pet-stance' && state && state.battle) {
      state.battle.petStance = t.value; persist(true); toast('灵宠策略切换为：' + t.options[t.selectedIndex].text);
    } else if (t.getAttribute('data-change') === 'bag-slot') {
      ui.bagSlot = t.value; renderAll();
    } else if (t.getAttribute('data-change') === 'bag-sort') {
      ui.bagSort = t.value; renderAll();
    } else if (t.id === 'list-item') {
      var pEl = document.getElementById('list-price');
      if (pEl && t.selectedIndex >= 0) pEl.value = t.options[t.selectedIndex].getAttribute('data-price') || '';
    } else if (t.getAttribute('data-ob-change') === 'auto' && ui.ob) {
      ui.ob.autoAlloc = t.checked;
    } else if (t.id === 'import-file' && t.files && t.files[0]) {
      importSaveFile(t.files[0]);
      t.value = '';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (!state || ui.modalOpen || document.getElementById('onboarding-root').innerHTML) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (e.key === 'Enter' && (e.target.id === 'world-input' || e.target.id === 'friend-chat-input')) {
      e.preventDefault();
      var act = e.target.id === 'world-input' ? 'send-world' : 'send-chat';
      handleAction(act, { getAttribute: function (k) { return k === 'data-id' ? e.target.getAttribute('data-friend') : null; } });
      return;
    }
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    var k = e.key.toLowerCase();
    if (k === 'a') { e.preventDefault(); toggleAuto(); return; }
    if (!state.battle || state.battle.ended || ui.tab !== 'battle') return;
    if (k === '1') { e.preventDefault(); doRound({ type: 'basic' }); }
    else if (k === ' ') { e.preventDefault(); doRound({ type: 'defend' }); }
    else if (/^[2-9]$/.test(k)) {
      var idx = parseInt(k, 10) - 2;
      var defs = E.getSkillDefs(state);
      if (defs[idx] && defs[idx].unlocked) {
        var sk = defs[idx];
        var p = E.unitView(state, state.battle, 'player');
        var disabled = !sk.unlocked || E.cdRemaining({ cds: state.battle.player.cds }, sk.id) > 0 || p.mp < sk.mp || p.statuses.feng;
        if (!disabled) doRound({ type: 'skill', id: sk.id });
        else toast('该功法当前无法施展（未解锁/冷却中/法力不足或被封窍）', false);
      }
    }
  });

  // 江湖世界心跳：定时刷新世界频道、好友动态与交易行行情
  function tickSocial() {
    if (!state || !S) return;
    var so = S.ensureState(state);
    S.tickWorld(state);
    var events = S.tickMarket(state);
    S.updateFriendStatus(state);
    for (var i = 0; i < events.length; i++) toast(events[i].msg, true);
    if (events.length) { persist(true); renderChrome(); }
    else if (ui.tab === 'social' && !ui.modalOpen && !document.getElementById('onboarding-root').innerHTML) {
      // 仅在江湖页且输入框未聚焦时局部刷新，避免打断输入
      var focusId = document.activeElement && document.activeElement.id;
      if (focusId !== 'world-input' && focusId !== 'friend-chat-input' && focusId !== 'list-price') renderView();
      else renderChrome();
    } else renderChrome();
  }
  setInterval(tickSocial, 13000);

  // 暴露给自动化测试与调试控制台
  window.QXGame = {
    getState: function () { return state; },
    setTab: function (t) { ui.tab = t; if (t === 'social' && S) { S.seedWorld(state); S.tickMarket(state); S.ensureState(state).unread = 0; } renderAll(); },
    render: renderAll,
    tickSocial: tickSocial,
    getSocial: function () { return S; },
    openHelp: openHelp,
    closeModal: closeModal
  };

  // 初始化
  (function init() {
    injectAssetStyles();
    var saved = loadSaved();
    if (saved) {
      state = saved;
      if (S) { S.seedWorld(state); S.tickMarket(state); }
      renderAll();
    } else {
      clearMainUI();
      showOnboarding();
    }
  })();
})();
