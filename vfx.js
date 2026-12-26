/* 《七相仙录》战斗特效引擎：Canvas 粒子/弹道 + DOM 字卡飘字 + WebAudio 合成音效 */
(function (root) {
  'use strict';

  var COLORS = {
    '日': { main: '#f5b23b', bright: '#fff0ad', deep: '#d95f18', soft: 'rgba(245,178,59,.2)', rgb: '245,178,59' },
    '月': { main: '#b79aff', bright: '#f0e9ff', deep: '#7250e8', soft: 'rgba(183,154,255,.2)', rgb: '183,154,255' },
    '金': { main: '#e7c568', bright: '#fff7cf', deep: '#a97f24', soft: 'rgba(231,197,104,.2)', rgb: '231,197,104' },
    '木': { main: '#55d697', bright: '#caffdf', deep: '#208d58', soft: 'rgba(85,214,151,.2)', rgb: '85,214,151' },
    '水': { main: '#55bff0', bright: '#dcf6ff', deep: '#2475b5', soft: 'rgba(85,191,240,.2)', rgb: '85,191,240' },
    '火': { main: '#ff6657', bright: '#ffd1a6', deep: '#bd251e', soft: 'rgba(255,102,87,.2)', rgb: '255,102,87' },
    '土': { main: '#cf9b64', bright: '#f5dfba', deep: '#85552c', soft: 'rgba(207,155,100,.2)', rgb: '207,155,100' }
  };

  var HEAVY_SKILLS = ['五雷轰顶', '人剑合一', '周天星斗阵', '震天撼地', '百草仙灵阵', '追魂三叠'];
  var STORAGE_KEY = 'qixiang_xianlu_vfx';
  var mode = 'high';
  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'high' || saved === 'low') mode = saved;
    else if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) mode = 'low';
  } catch (e) {}

  var soundOn = true;
  var canvas = null, ctx = null, dpr = 1;
  var particles = [], projectiles = [], rings = [], bolts = [], blades = [];
  var timers = [], batchToken = 0;
  var ambientPhase = '木', ambientLast = 0;
  var motes = [];
  var audioCtx = null, noiseBuf = null;
  var stats = { spawnedParticles: 0, spawnedLabels: 0, cutins: 0, batches: 0, impacts: 0 };
  var hadDrawn = false;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  for (var mi = 0; mi < 42; mi++) {
    motes.push({ u: Math.random(), v: Math.random(), s: rand(1.2, 3.6), speed: rand(0.015, 0.065), drift: rand(-0.02, 0.02), phase: Math.random() * 6.28, rot: Math.random() * 6.28 });
  }

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return;
    canvas = document.createElement('canvas');
    canvas.id = 'qx-fx-canvas';
    canvas.className = 'qx-fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    requestAnimationFrame(mainLoop);
    requestAnimationFrame(ambientLoop);
  }

  function resizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(1.75, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }

  // ---------------- 音效 ----------------
  function getAudio() {
    if (!soundOn) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (!noiseBuf) {
        var len = Math.floor(audioCtx.sampleRate * 0.45);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        var data = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      }
      return audioCtx;
    } catch (e) { return null; }
  }

  function tone(freq, delay, dur, type, vol, endFreq) {
    var ac = getAudio(); if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.035, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, filterFreq, vol, delay) {
    var ac = getAudio(); if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var src = ac.createBufferSource(); src.buffer = noiseBuf;
    var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(filterFreq || 1200, t);
    f.frequency.exponentialRampToValueAtTime(180, t + (dur || 0.25));
    var g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.25));
    src.connect(f); f.connect(g); g.connect(ac.destination);
    src.start(t); src.stop(t + (dur || 0.25) + 0.03);
  }

  function sfx(kind, phase) {
    if (!soundOn) return;
    var pal = COLORS[phase] || COLORS['金'];
    if (kind === 'cast') {
      var base = { '日': 523.25, '月': 587.33, '金': 659.25, '木': 493.88, '水': 440, '火': 523.25, '土': 392 }[phase] || 523;
      tone(base, 0, 0.16, 'triangle', 0.025);
      tone(base * 1.25, 0.06, 0.18, 'sine', 0.022);
      tone(base * 1.5, 0.12, 0.26, 'sine', 0.018);
    } else if (kind === 'ult') {
      tone(110, 0, 0.55, 'sawtooth', 0.045, 55);
      tone(330, 0.05, 0.45, 'triangle', 0.04, 880);
      noise(0.5, 1600, 0.1, 0.08);
    } else if (kind === 'heal' || kind === 'buff') {
      tone(523.25, 0, 0.25, 'sine', 0.026); tone(659.25, 0.07, 0.28, 'sine', 0.026); tone(783.99, 0.14, 0.34, 'sine', 0.022);
    } else if (kind === 'hit' || kind === 'crit') {
      if (phase === '金') {
        tone(1250, 0, 0.12, 'triangle', 0.04, 620); tone(1860, 0.02, 0.09, 'sine', 0.025, 1100); noise(0.1, 4800, 0.035);
      } else if (phase === '火') { noise(0.3, 1800, kind === 'crit' ? 0.12 : 0.075); tone(150, 0, 0.25, 'sawtooth', 0.03, 55); }
      else if (phase === '水') { tone(760, 0, 0.22, 'sine', 0.038, 310); tone(1500, 0.03, 0.12, 'sine', 0.02, 2100); noise(0.18, 3200, 0.03); }
      else if (phase === '土') { tone(95, 0, 0.32, 'sine', 0.08, 38); noise(0.28, 700, 0.08); }
      else if (phase === '木') { tone(330, 0, 0.2, 'triangle', 0.04, 220); tone(495, 0.03, 0.22, 'sine', 0.025); noise(0.14, 1600, 0.03); }
      else if (phase === '日') { tone(880, 0, 0.16, 'sawtooth', 0.026, 440); tone(1320, 0.02, 0.18, 'sine', 0.03); noise(0.18, 2600, 0.045); }
      else if (phase === '月') { tone(1174, 0, 0.24, 'sine', 0.028, 880); tone(1568, 0.05, 0.22, 'sine', 0.022); noise(0.12, 3600, 0.02); }
      if (kind === 'crit') tone(90, 0, 0.3, 'sine', 0.07, 42);
    } else if (kind === 'victory') {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.09, 0.32, 'triangle', 0.03); });
    } else if (kind === 'combo') {
      // 连击达成：上行琶音 + 金属质感
      var steps = [659.25, 783.99, 987.77, 1318.5];
      steps.forEach(function (f, i) { tone(f, i * 0.055, 0.26, 'triangle', 0.028); });
      tone(1975.5, 0.2, 0.32, 'sine', 0.022);
      noise(0.12, 5200, 0.028, 0.16);
    } else if (kind === 'loss') {
      tone(220, 0, 0.4, 'sawtooth', 0.03, 120); tone(146.8, 0.18, 0.55, 'triangle', 0.03, 85);
    }
  }

  // ---------------- 几何位置与粒子工具 ----------------
  function findUnitEl(ref) {
    if (!ref) return null;
    return document.querySelector('.battle-stage [data-unit-ref="' + String(ref).replace(/"/g, '') + '"]');
  }

  function centerOf(el) {
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > window.innerHeight) return null;
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.44, w: r.width, h: r.height, el: el };
  }

  function spawnParticles(x, y, color, count, opts) {
    opts = opts || {};
    var maxCount = mode === 'high' ? count : Math.ceil(count * 0.42);
    if (particles.length > 850) particles.splice(0, Math.min(120, maxCount));
    for (var i = 0; i < maxCount; i++) {
      var ang = opts.angle !== undefined ? opts.angle + rand(-opts.spread || -0.4, opts.spread || 0.4) : rand(0, Math.PI * 2);
      var spd = rand(opts.minSpeed || 45, opts.maxSpeed || 240);
      var life = rand(opts.minLife || 0.42, opts.maxLife || 0.9);
      particles.push({
        x: x + rand(-4, 4), y: y + rand(-4, 4),
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd + (opts.upBias || 0),
        life: life, maxLife: life, size: rand(opts.minSize || 2, opts.maxSize || 5.5),
        color: Array.isArray(color) ? color[i % color.length] : color,
        gravity: opts.gravity !== undefined ? opts.gravity : 90,
        type: opts.type || 'orb', rot: rand(0, 6.28), vr: rand(-6, 6), drag: opts.drag || 0.985
      });
      stats.spawnedParticles++;
    }
  }

  function addRing(x, y, color, radius, dur, width) {
    rings.push({ x: x, y: y, color: color, maxR: radius || 85, life: dur || 0.55, maxLife: dur || 0.55, width: width || 3, r0: 8 });
  }

  function addBolt(x1, y1, x2, y2, color, dur, branches) {
    var pts = [{ x: x1, y: y1 }];
    var n = 9;
    for (var i = 1; i < n; i++) {
      var t = i / n;
      pts.push({ x: x1 + (x2 - x1) * t + rand(-14, 14), y: y1 + (y2 - y1) * t + rand(-14, 14) });
    }
    pts.push({ x: x2, y: y2 });
    bolts.push({ pts: pts, color: color, life: dur || 0.32, maxLife: dur || 0.32, branches: !!branches });
  }

  function addSlash(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      blades.push({ x: x, y: y, angle: rand(-1.2, 1.2) + (i % 2 ? 1.6 : 0), len: rand(90, 165), offset: rand(-16, 16), color: color, life: 0.38, maxLife: 0.38 });
    }
  }

  function flashCard(ref, cls) {
    var el = findUnitEl(ref);
    if (!el) return;
    var tokens = String(cls || 'vfx-hit-flash').split(/\s+/).filter(Boolean);
    if (!tokens.length) return;
    el.classList.remove.apply(el.classList, tokens);
    void el.offsetWidth;
    el.classList.add.apply(el.classList, tokens);
    setTimeout(function () { if (el) el.classList.remove.apply(el.classList, tokens); }, 520);
  }

  function shakeStage(heavy) {
    if (mode !== 'high') return;
    var st = document.querySelector('.battle-stage');
    if (!st) return;
    var cls = heavy ? 'vfx-shake-heavy' : 'vfx-shake';
    st.classList.remove('vfx-shake', 'vfx-shake-heavy');
    void st.offsetWidth;
    st.classList.add(cls);
    setTimeout(function () { st.classList.remove(cls); }, heavy ? 460 : 280);
  }

  var activeLabels = {};
  function spawnLabel(refOrPoint, main, sub, color, cls) {
    var isRef = typeof refOrPoint === 'string';
    var pos = isRef ? centerOf(findUnitEl(refOrPoint)) : refOrPoint;
    if (!pos) return;
    var key = isRef ? refOrPoint : 'point';
    var now = Date.now();
    var list = (activeLabels[key] || []).filter(function (t) { return now - t < 900; });
    var slot = list.length;
    activeLabels[key] = list;
    var el = document.createElement('div');
    el.className = 'fx-float ' + (cls || '');
    el.style.left = (pos.x + rand(-20, 20)) + 'px';
    el.style.top = (pos.y - 10 - slot * 38 + rand(-4, 4)) + 'px';
    el.style.setProperty('--fx-c', color || '#fff');
    el.innerHTML = '<div class="fx-float-main">' + main + '</div>' + (sub ? '<div class="fx-float-sub">' + sub + '</div>' : '');
    document.body.appendChild(el);
    stats.spawnedLabels++;
    var born = Date.now();
    list.push(born);
    var life = cls === 'fx-status-label' ? 1250 : 1050;
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      activeLabels[key] = (activeLabels[key] || []).filter(function (t) { return t !== born; });
    }, life);
  }

  function castPortrait(meta) {
    var A = root.GAME_ASSETS || {};
    if (meta.attackerRef === 'player' && A.portraits) return A.portraits[phaseOfMain()] || A.portraits[meta.phase] || '';
    if (meta.attackerRef === 'pet' && A.pets) return A.pets[meta.phase] || '';
    return '';
  }
  var currentMainPhase = '日';
  function phaseOfMain() { return currentMainPhase; }

  function showCutin(meta) {
    var stage = document.querySelector('.battle-stage');
    if (!stage) return;
    var p = meta.phase && COLORS[meta.phase] ? meta.phase : '金';
    var c = COLORS[p];
    var heavy = meta.skillType === 'ultimate' || HEAVY_SKILLS.indexOf(meta.skillName) !== -1;
    stage.querySelectorAll('.skill-cutin').forEach(function (el) { el.remove(); });

    var art = castPortrait(meta);
    var thumbHtml = art
      ? '<div class="cutin-portrait" style="background-image:url(' + art + ')"></div>'
      : '<div class="cutin-sigil">' + p + '</div>';

    var el = document.createElement('div');
    el.className = 'skill-cutin ' + (heavy ? 'cutin-ultimate' : '') + (meta.mini ? ' cutin-mini' : '');
    el.style.setProperty('--fx-c', c.main);
    el.style.setProperty('--fx-b', c.bright);
    el.style.setProperty('--fx-rgb', c.rgb);
    el.innerHTML =
      '<div class="cutin-sweep"></div>' +
      (meta.mini ? '' : thumbHtml) +
      '<div class="cutin-copy">' +
        '<div class="cutin-kicker">' + p + ' 相 · ' + (heavy ? '奥义神通' : skillTypeLabel(meta.skillType)) + '</div>' +
        '<div class="cutin-name">' + escHtml(meta.skillName || '神通') + '</div>' +
      '</div><div class="cutin-seal">' + p + '</div>';
    stage.appendChild(el);
    stats.cutins++;

    var dur = heavy ? 1050 : meta.mini ? 680 : 820;
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, dur);

    if (heavy && !meta.mini) {
      var ov = document.createElement('div');
      ov.className = 'ultimate-cinematic';
      ov.style.setProperty('--fx-c', c.main);
      ov.style.setProperty('--fx-b', c.bright);
      ov.style.setProperty('--fx-rgb', c.rgb);
      ov.innerHTML = '<div class="ult-ring r1"></div><div class="ult-ring r2"></div><div class="ult-orb">' + p + '</div>' +
        '<div class="ult-title">' + escHtml(meta.skillName || '奥义') + '</div><div class="ult-sub">七相引动 · 天地共鸣</div>';
      stage.appendChild(ov);
      setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 1150);
      if (mode === 'high') castPhaseDomain(p, c);
      spawnParticles(posCenterStage().x, posCenterStage().y, [c.main, c.bright, '#ffffff'], 90, { minSpeed: 90, maxSpeed: 460, maxLife: 1.1, minSize: 2, maxSize: 6, gravity: 20 });
      shakeStage(true);
      sfx('ult', p);
    } else {
      sfx('cast', p);
    }
  }

  function skillTypeLabel(t) {
    return { damage: '单体神通', aoe: '群体神通', control: '封控秘术', controlAoe: '群体禁制', buff: '护道真诀', heal: '回春仙术', ultimate: '镇派奥义' }[t] || '相性神通';
  }
  function escHtml(s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function posCenterStage() {
    var st = document.querySelector('.battle-stage');
    if (!st) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    var r = st.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: Math.max(100, Math.min(window.innerHeight - 120, r.top + Math.min(r.height * 0.42, 330))) };
  }

  function launchAttack(meta) {
    var src = centerOf(findUnitEl(meta.attackerRef));
    var dst = centerOf(findUnitEl(meta.targetRef));
    if (!dst) return;
    var phase = COLORS[meta.phase] ? meta.phase : '金';
    var c = COLORS[phase];
    var heavy = meta.coef >= 1.5 || meta.crit;
    var flight = meta.label === '普通攻击' || meta.label === '妖物攻击' ? 190 : 240;

    if (!src) { impact(meta, dst.x, dst.y, phase); return; }

    if (phase === '土') {
      // 土相：近身震击岩柱，不做飞行光球，直接沿地面延伸地刺
      bolts.push({ ground: true, x1: src.x, y1: src.y + 26, x2: dst.x, y2: dst.y + 26, color: c.main, life: 0.28, maxLife: 0.28 });
      stats.impacts++;
      setTimeout(function () { impact(meta, dst.x, dst.y, phase); }, flight);
      return;
    }

    if (phase === '日' && (heavy || meta.label === '普通攻击')) {
      bolts.push({ beam: true, x1: src.x, y1: src.y, x2: dst.x, y2: dst.y, color: c.main, bright: c.bright, life: 0.34, maxLife: 0.34, thick: heavy ? 11 : 5 });
    }

    projectiles.push({
      sx: src.x, sy: src.y, tx: dst.x, ty: dst.y, x: src.x, y: src.y,
      t: 0, dur: flight / 1000, phase: phase, color: c.main, bright: c.bright,
      kind: phase === '金' ? 'blade' : phase === '月' ? 'crescent' : phase === '木' ? 'vine' : phase === '水' ? 'ice' : phase === '日' ? 'sun' : 'fire',
      heavy: heavy, meta: meta, done: false
    });
  }

  function impact(meta, x, y, phase) {
    var c = COLORS[phase] || COLORS['金'];
    stats.impacts++;
    var amount = meta.amount || 0;
    var isCrit = !!meta.crit;
    var burstCount = isCrit ? 78 : amount > 120 ? 58 : 40;

    if (phase === '金') {
      addSlash(x, y, c.bright, isCrit ? 3 : 2);
      spawnParticles(x, y, [c.main, c.bright, '#ffffff'], burstCount, { type: 'spark', minSpeed: 120, maxSpeed: 360, gravity: 40, minLife: 0.25, maxLife: 0.55 });
    } else if (phase === '水') {
      spawnParticles(x, y, [c.main, c.bright, '#a8e6ff'], burstCount, { type: 'ice', minSpeed: 70, maxSpeed: 250, gravity: 190, minSize: 3, maxSize: 7 });
      addRing(x, y, c.main, 70, 0.45, 3);
    } else if (phase === '火') {
      spawnParticles(x, y, [c.main, '#ffae42', c.bright, '#ff3d2e'], burstCount + 15, { minSpeed: 50, maxSpeed: 290, gravity: -45, minSize: 3, maxSize: 8, maxLife: 0.85 });
      addRing(x, y, c.main, isCrit ? 115 : 85, 0.5, 5);
      if (mode === 'high') noise(0.25, 1100, isCrit ? 0.09 : 0.05);
    } else if (phase === '土') {
      spawnParticles(x, y, ['#9c6e3e', c.main, '#d8c3a5'], burstCount, { type: 'rock', minSpeed: 60, maxSpeed: 240, gravity: 380, minSize: 4, maxSize: 9 });
      addRing(x, y + 20, c.main, 105, 0.55, 6);
    } else if (phase === '木') {
      spawnParticles(x, y, [c.main, '#b8ff9f', '#2fae71'], burstCount, { type: 'leaf', minSpeed: 45, maxSpeed: 200, gravity: 75, minSize: 4, maxSize: 8 });
      addRing(x, y, c.main, 76, 0.55, 3);
    } else if (phase === '日') {
      spawnParticles(x, y, [c.main, c.bright, '#ffffff'], burstCount, { minSpeed: 100, maxSpeed: 330, gravity: -20, minSize: 2, maxSize: 5 });
      addRing(x, y, c.main, 105, 0.48, 4);
      bolts.push({ sunburst: true, x: x, y: y, color: c.main, life: 0.3, maxLife: 0.3 });
    } else {
      // 月
      spawnParticles(x, y, [c.main, c.bright, '#d9ceff'], burstCount, { type: 'star', minSpeed: 50, maxSpeed: 220, gravity: -30, minSize: 2, maxSize: 5.5 });
      addRing(x, y, c.main, 88, 0.6, 2.5);
    }

    var subParts = [];
    if (meta.relation === 'restraint') subParts.push('相性克制');
    if (absorbedText(meta)) subParts.push(meta.absorbedText || '');
    var label = (isCrit ? '<span class="fx-crit-word">暴击</span>' : '') + amount;
    var sub = (meta.relation === 'restraint' ? '克制！' : meta.relation === 'weak' ? '被克' : '') + (meta.absorbed > 0 ? (subParts.length ? ' · ' : '') + '盾抵' + meta.absorbed : '');
    spawnLabel({ x: x, y: y - 18 }, label, sub, isCrit ? '#ffd66e' : c.bright, isCrit ? 'fx-crit' : (amount >= 200 ? 'fx-big' : ''));
    flashCard(meta.targetRef, isCrit ? 'vfx-hit-flash crit-flash' : 'vfx-hit-flash');
    if (meta.targetRef !== 'player' && meta.targetRef !== 'pet') bumpCombo();
    if (isCrit) shakeStage(true);
    else if (meta.coef >= 1.4 || amount >= 150) shakeStage(false);
    sfx(isCrit ? 'crit' : 'hit', phase);
  }

  function absorbedText() { return ''; }

  function playSingleMeta(m, metaInfo) {
    if (!m) return;
    if (m.kind === 'cast') { showCutin(m); return; }
    if (m.kind === 'hit') { launchAttack(m); return; }
    if (m.kind === 'dot') {
      var dpos = centerOf(findUnitEl(m.targetRef));
      if (!dpos) return;
      var dc = COLORS[m.phase] || COLORS['木'];
      spawnParticles(dpos.x, dpos.y, [dc.main, dc.bright], 22, { minSpeed: 30, maxSpeed: 120, gravity: -50, minSize: 2, maxSize: 4 });
      addRing(dpos.x, dpos.y, dc.main, 58, 0.5, 2);
      spawnLabel(dpos, '-' + (m.amount || 0), m.phase === '木' ? '蛊毒发作' : '烈焰灼烧', dc.main, '');
      flashCard(m.targetRef);
      return;
    }
    if (m.kind === 'heal' || m.kind === 'buff') {
      var hp = centerOf(findUnitEl(m.targetRef));
      if (!hp) return;
      var hc = m.kind === 'heal' ? { main: '#67e3a4', bright: '#dcffe9' } : (COLORS[m.phase] || COLORS['金']);
      spawnParticles(hp.x, hp.y + 20, [hc.main, hc.bright], 38, { angle: -Math.PI / 2, spread: 0.9, minSpeed: 45, maxSpeed: 150, gravity: -45, maxLife: 1.0 });
      addRing(hp.x, hp.y + 12, hc.main, 68, 0.65, 3);
      spawnLabel(hp, (m.kind === 'heal' ? '+' : '') + (m.amount || 0), m.kind === 'heal' ? '气血恢复' : '护体加持', hc.bright, 'fx-heal');
      flashCard(m.targetRef, 'vfx-buff-flash');
      sfx('heal', m.phase || '木');
      return;
    }
    if (m.kind === 'status') {
      var sp = centerOf(findUnitEl(m.targetRef));
      if (!sp) return;
      var sc = COLORS[m.phase] || COLORS['月'];
      spawnParticles(sp.x, sp.y, [sc.main, sc.bright], 30, { type: m.statusId === 'bing' ? 'ice' : 'star', minSpeed: 25, maxSpeed: 130, gravity: m.statusId === 'bing' ? 120 : -20 });
      addRing(sp.x, sp.y, sc.main, 92, 0.85, 4);
      spawnLabel(sp, '【' + (m.statusName || '异常') + '】', '', sc.bright, 'fx-status-label');
      flashCard(m.targetRef, m.statusId === 'bing' ? 'vfx-frost-flash' : 'vfx-status-flash');
      sfx('hit', m.phase);
      return;
    }
    if (m.kind === 'resist') {
      var rp = centerOf(findUnitEl(m.targetRef));
      if (!rp) return;
      addRing(rp.x, rp.y, '#d9e2ef', 62, 0.45, 2.5);
      spawnLabel(rp, '抵抗', '道行护体', '#d7e0ee', 'fx-status-label fx-resist');
      return;
    }
    if (m.kind === 'mpDrain') {
      var mp = centerOf(findUnitEl(m.targetRef));
      if (!mp) return;
      spawnParticles(mp.x, mp.y, ['#b79aff', '#eadcff'], 24, { angle: -Math.PI / 2, spread: 0.7, minSpeed: 40, maxSpeed: 130, gravity: -90 });
      spawnLabel(mp, '-' + (m.amount || 0), '法力流失', '#d2c1ff', 'fx-status-label');
      return;
    }
    if (m.kind === 'miss') {
      var missP = centerOf(findUnitEl(m.targetRef));
      if (missP) spawnLabel(missP, '闪避', '未命中', '#b9c7d6', 'fx-status-label');
    }
  }

  function celebrate(result) {
    if (result === 'victory') {
      var c = posCenterStage();
      ['日', '金', '月'].forEach(function (p, i) {
        var col = COLORS[p];
        setTimeout(function () {
          spawnParticles(c.x + (i - 1) * 140, c.y - 30, [col.main, col.bright, '#ffffff'], 65, { minSpeed: 70, maxSpeed: 300, gravity: 130, minSize: 2.5, maxSize: 6 });
          addRing(c.x + (i - 1) * 140, c.y - 30, col.main, 110, 0.7, 3);
        }, i * 110);
      });
      showResultBanner('胜利', '七相归一 · 此战功成', '#e0b76a');
      sfx('victory', '日');
    } else if (result === 'defeat') {
      showResultBanner('败北', '道行未足 · 再修再战', '#9aa7b8');
      sfx('loss', '火');
    }
  }

  // 战斗结果动态字卡（使用 vfx- 前缀，避免与结算横幅 .result-banner 冲突）
  function showResultBanner(word, sub, color) {
    var stage = document.querySelector('.battle-stage');
    if (!stage) return;
    stage.querySelectorAll('.vfx-result-banner').forEach(function (el) { el.remove(); });
    var el = document.createElement('div');
    el.className = 'vfx-result-banner';
    el.style.setProperty('--fx-c', color);
    el.innerHTML = '<div class="vfx-result-word">' + word + '</div><div class="vfx-result-sub">' + sub + '</div>' +
      '<div class="vfx-result-line"></div>';
    stage.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1900);
  }

  // 连击计数：同一批次内连续命中累积，达到阈值时弹出连击字卡
  var comboState = { count: 0, timer: null };
  function bumpCombo() {
    comboState.count++;
    if (comboState.timer) clearTimeout(comboState.timer);
    comboState.timer = setTimeout(function () { comboState.count = 0; }, 2600);
    if (comboState.count < 2) return;
    var stage = document.querySelector('.battle-stage');
    if (!stage) return;
    var el = stage.querySelector('.combo-counter');
    if (!el) {
      el = document.createElement('div');
      el.className = 'combo-counter';
      stage.appendChild(el);
    }
    var tiers = [[2, '#c9d6e5'], [4, '#8fd3a8'], [6, '#7fc8e8'], [9, '#e0b76a'], [13, '#ff8a5c']];
    var col = tiers[0][1];
    for (var i = 0; i < tiers.length; i++) if (comboState.count >= tiers[i][0]) col = tiers[i][1];
    el.style.setProperty('--fx-c', col);
    el.innerHTML = '<span class="combo-num">' + comboState.count + '</span><span class="combo-word">连击</span>';
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1800);
    if (comboState.count === 4 || comboState.count === 9) sfx('combo', '金');
  }

  // 奥义领域：全屏法阵 + 七相符文环绕扩散
  function castPhaseDomain(phase, color) {
    var stage = document.querySelector('.battle-stage');
    if (!stage) return;
    stage.querySelectorAll('.phase-domain').forEach(function (el) { el.remove(); });
    var el = document.createElement('div');
    el.className = 'phase-domain';
    el.style.setProperty('--fx-c', color.main);
    el.style.setProperty('--fx-rgb', color.rgb);
    var runes = '';
    var order = ['日', '月', '金', '木', '水', '火', '土'];
    for (var i = 0; i < 14; i++) {
      var p = order[i % 7];
      runes += '<span class="domain-rune r' + i + '" style="--rot:' + (i * (360 / 14)) + 'deg;--delay:' + (i * 40) + 'ms">' + p + '</span>';
    }
    el.innerHTML = '<div class="domain-circle c1"></div><div class="domain-circle c2"></div>' +
      '<div class="domain-circle c3"></div><div class="domain-rays"></div>' + runes;
    stage.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1250);
  }

  function playEvents(events, opts) {
    ensureCanvas();
    currentMainPhase = (root.GameEngine && root.QXGame && root.QXGame.getState && root.QXGame.getState()) ? root.GameEngine.mainPhase(root.QXGame.getState()) : currentMainPhase;
    timers.forEach(clearTimeout);
    timers = [];
    // 清掉上一批残留字卡，避免快速连点堆叠
    document.querySelectorAll('.skill-cutin, .ultimate-cinematic').forEach(function (el) { el.remove(); });
    var token = ++batchToken;
    var list = (events || []).filter(function (e) { return e && e.meta; });
    var t = 30;
    stats.batches++;

    // 即使没有事件，也要播报战斗结果
    if (!list.length) {
      if (opts && opts.result) {
        timers.push(setTimeout(function () { if (token === batchToken) celebrate(opts.result); }, 60));
      }
      return;
    }

    list.forEach(function (ev) {
      var m = ev.meta;
      var delay = t;
      timers.push(setTimeout(function () { if (token === batchToken) playSingleMeta(m, ev); }, delay));
      if (m.kind === 'cast') t += m.mini ? 170 : (m.skillType === 'ultimate' || HEAVY_SKILLS.indexOf(m.skillName) !== -1 ? 720 : 430);
      else if (m.kind === 'hit') t += 285;
      else if (m.kind === 'heal' || m.kind === 'buff') t += 210;
      else if (m.kind === 'status') t += 230;
      else t += 165;
      // 控制整批总长在合理范围内，群攻满屏时仍清晰不拖沓
      if (t > 6500) t = 6500 + Math.random() * 40;
    });
    var result = opts && opts.result;
    timers.push(setTimeout(function () { if (token === batchToken && result) celebrate(result); }, t + 240));
  }

  // ---------------- 主画布循环 ----------------
  function mainLoop(ts) {
    if (!canvas || !ctx) { requestAnimationFrame(mainLoop); return; }
    var hasActive = particles.length || projectiles.length || rings.length || bolts.length || blades.length;
    if (!hasActive && !hadDrawn) { requestAnimationFrame(mainLoop); return; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    hadDrawn = !!hasActive;
    var dt = 0.016;

    // 地面裂缝 / 光柱 / 闪电
    for (var bi = bolts.length - 1; bi >= 0; bi--) {
      var b = bolts[bi]; b.life -= dt;
      if (b.life <= 0) { bolts.splice(bi, 1); continue; }
      var a = clamp(b.life / b.maxLife, 0, 1);
      ctx.save();
      if (b.beam) {
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = b.color; ctx.lineCap = 'round';
        ctx.lineWidth = (b.thick || 6) * (0.5 + a);
        ctx.shadowBlur = 24; ctx.shadowColor = b.color;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
        ctx.strokeStyle = b.bright || '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      } else if (b.ground) {
        ctx.globalAlpha = a;
        ctx.strokeStyle = b.color; ctx.lineWidth = 4; ctx.shadowBlur = 12; ctx.shadowColor = b.color;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
        var steps = 8;
        for (var si = 1; si <= steps; si++) {
          var tt = si / steps;
          ctx.lineTo(b.x1 + (b.x2 - b.x1) * tt, b.y1 + (b.y2 - b.y1) * tt + (si % 2 ? -8 : 8));
        }
        ctx.stroke();
      } else if (b.sunburst) {
        ctx.globalAlpha = a; ctx.strokeStyle = b.color; ctx.lineWidth = 2;
        for (var ri = 0; ri < 14; ri++) {
          var ang = (ri / 14) * Math.PI * 2;
          var r1 = (1 - a) * 70 + 15, r2 = r1 + 28 * a;
          ctx.beginPath(); ctx.moveTo(b.x + Math.cos(ang) * r1, b.y + Math.sin(ang) * r1); ctx.lineTo(b.x + Math.cos(ang) * r2, b.y + Math.sin(ang) * r2); ctx.stroke();
        }
      } else {
        ctx.globalAlpha = a; ctx.strokeStyle = b.color; ctx.lineWidth = b.branches ? 3 : 2;
        ctx.shadowBlur = 14; ctx.shadowColor = b.color;
        ctx.beginPath(); b.pts.forEach(function (p, idx) { if (!idx) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }); ctx.stroke();
      }
      ctx.restore();
    }

    // 冲击环
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var rj = rings.length - 1; rj >= 0; rj--) {
      var r = rings[rj]; r.life -= dt;
      if (r.life <= 0) { rings.splice(rj, 1); continue; }
      var ra = r.life / r.maxLife;
      var rad = r.r0 + (r.maxR - r.r0) * (1 - ra);
      ctx.globalAlpha = ra * 0.85;
      ctx.strokeStyle = r.color; ctx.lineWidth = r.width * ra + 0.5;
      ctx.shadowBlur = 16; ctx.shadowColor = r.color;
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // 飞刃斩击线
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var sl = blades.length - 1; sl >= 0; sl--) {
      var s = blades[sl]; s.life -= dt;
      if (s.life <= 0) { blades.splice(sl, 1); continue; }
      var sa = s.life / s.maxLife;
      var dx = Math.cos(s.angle), dy = Math.sin(s.angle);
      ctx.globalAlpha = sa;
      ctx.strokeStyle = s.color; ctx.lineWidth = 3 * sa + 0.5; ctx.shadowBlur = 16; ctx.shadowColor = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x - dx * s.len * 0.5 - dy * s.offset, s.y - dy * s.len * 0.5 + dx * s.offset);
      ctx.lineTo(s.x + dx * s.len * 0.5 - dy * s.offset, s.y + dy * s.len * 0.5 + dx * s.offset);
      ctx.stroke();
    }
    ctx.restore();

    // 弹道
    for (var pi = projectiles.length - 1; pi >= 0; pi--) {
      var p = projectiles[pi];
      p.t += dt / p.dur;
      var t = clamp(p.t, 0, 1);
      var ease = t * (2 - t);
      p.x = p.sx + (p.tx - p.sx) * ease;
      p.y = p.sy + (p.ty - p.sy) * ease - Math.sin(t * Math.PI) * 34;

      // 拖尾粒子
      if (Math.random() < (mode === 'high' ? 0.95 : 0.5)) {
        particles.push({ x: p.x + rand(-3, 3), y: p.y + rand(-3, 3), vx: rand(-25, 25), vy: rand(-20, 20), life: 0.32, maxLife: 0.32, size: rand(2, p.heavy ? 6 : 4), color: Math.random() < 0.5 ? p.color : p.bright, gravity: 0, type: 'orb', rot: 0, vr: 0, drag: 0.95 });
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.shadowBlur = p.heavy ? 28 : 18; ctx.shadowColor = p.color;
      var angle = Math.atan2(p.ty - p.sy, p.tx - p.sx);
      if (p.kind === 'blade') {
        ctx.rotate(angle);
        ctx.fillStyle = p.bright;
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-8, -5); ctx.lineTo(-15, 0); ctx.lineTo(-8, 5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.stroke();
      } else if (p.kind === 'crescent') {
        ctx.rotate(t * 5);
        ctx.strokeStyle = p.bright; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 11, 0.4, Math.PI * 1.65); ctx.stroke();
      } else if (p.kind === 'ice') {
        ctx.rotate(t * 4);
        ctx.fillStyle = p.bright;
        ctx.beginPath();
        for (var k = 0; k < 6; k++) { var ka = k * Math.PI / 3; if (k === 0) ctx.moveTo(Math.cos(ka) * 11, Math.sin(ka) * 11); else ctx.lineTo(Math.cos(ka) * 11, Math.sin(ka) * 11); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.stroke();
      } else {
        var grad = ctx.createRadialGradient(0, 0, 1, 0, 0, p.heavy ? 17 : 11);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, p.bright); grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, p.heavy ? 17 : 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.color; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.arc(0, 0, p.heavy ? 10 : 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if (p.t >= 1 && !p.done) {
        p.done = true;
        impact(p.meta, p.tx, p.ty, p.phase);
        projectiles.splice(pi, 1);
      }
    }

    // 粒子
    for (var i = particles.length - 1; i >= 0; i--) {
      var q = particles[i];
      q.life -= dt;
      if (q.life <= 0) { particles.splice(i, 1); continue; }
      q.vx *= q.drag; q.vy = q.vy * q.drag + q.gravity * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      var qa = clamp(q.life / q.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = qa;
      ctx.translate(q.x, q.y); ctx.rotate(q.rot);
      ctx.fillStyle = q.color;
      if (q.type === 'spark') {
        ctx.fillRect(-q.size * 1.5, -0.8, q.size * 3, 1.6);
      } else if (q.type === 'ice') {
        ctx.beginPath();
        for (var h = 0; h < 6; h++) { var ha = h * Math.PI / 3; if (!h) ctx.moveTo(Math.cos(ha) * q.size, Math.sin(ha) * q.size); else ctx.lineTo(Math.cos(ha) * q.size, Math.sin(ha) * q.size); }
        ctx.closePath(); ctx.fill();
      } else if (q.type === 'leaf') {
        ctx.beginPath(); ctx.ellipse(0, 0, q.size, q.size * 0.48, 0, 0, Math.PI * 2); ctx.fill();
      } else if (q.type === 'rock') {
        ctx.globalAlpha = qa; ctx.fillRect(-q.size * 0.6, -q.size * 0.5, q.size * 1.2, q.size);
      } else if (q.type === 'star') {
        ctx.beginPath();
        for (var st = 0; st < 8; st++) { var sr = st % 2 ? q.size * 0.4 : q.size * 1.3; var sa2 = st * Math.PI / 4; if (!st) ctx.moveTo(Math.cos(sa2) * sr, Math.sin(sa2) * sr); else ctx.lineTo(Math.cos(sa2) * sr, Math.sin(sa2) * sr); }
        ctx.closePath(); ctx.fill();
      } else {
        ctx.shadowBlur = 8; ctx.shadowColor = q.color;
        ctx.beginPath(); ctx.arc(0, 0, q.size * (0.4 + qa * 0.6), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    requestAnimationFrame(mainLoop);
  }

  // ---------------- 战场环境氛围画布 ----------------
  function ensureAmbientCanvas(phase) {
    ambientPhase = phase || ambientPhase;
    var stage = document.querySelector('.battle-stage');
    if (!stage) return;
    var c = stage.querySelector(':scope > .ambient-canvas');
    if (!c) {
      c = document.createElement('canvas');
      c.className = 'ambient-canvas';
      c.setAttribute('aria-hidden', 'true');
      stage.insertBefore(c, stage.firstChild);
    }
  }

  function ambientLoop(ts) {
    var dt = Math.min(0.05, (ts - ambientLast) / 1000 || 0.016);
    ambientLast = ts;
    if (!document.hidden && ambientPhase) {
      var c = document.querySelector('.battle-stage > .ambient-canvas');
      if (c) {
        var rect = c.getBoundingClientRect();
        var ratio = Math.min(1.5, window.devicePixelRatio || 1);
        var w = Math.max(10, Math.round(rect.width * ratio)), h = Math.max(10, Math.round(rect.height * ratio));
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        var g = c.getContext('2d');
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        var W = rect.width, H = rect.height;
        g.clearRect(0, 0, W, H);
        var col = COLORS[ambientPhase] || COLORS['金'];
        var count = mode === 'high' ? 32 : 13;
        for (var i = 0; i < count; i++) {
          var m = motes[i];
          if (ambientPhase === '火' || ambientPhase === '日' || ambientPhase === '水') m.v -= m.speed * dt * (ambientPhase === '水' ? 0.35 : 0.85);
          else m.v += m.speed * dt * (ambientPhase === '木' ? 0.55 : 0.28);
          m.u += (m.drift + Math.sin(ts * 0.001 + m.phase) * 0.012) * dt;
          if (m.v < 0) m.v += 1; if (m.v > 1) m.v -= 1;
          if (m.u < 0) m.u += 1; if (m.u > 1) m.u -= 1;
          var x = m.u * W, y = m.v * H;
          var alpha = 0.22 + Math.sin(ts * 0.002 + m.phase) * 0.13;
          g.save();
          g.translate(x, y);
          g.globalAlpha = Math.max(0.06, alpha);
          g.fillStyle = i % 3 === 0 ? col.bright : col.main;
          if (ambientPhase === '木') {
            g.rotate(ts * 0.0007 + m.rot);
            g.beginPath(); g.ellipse(0, 0, m.s * 2.3, m.s * 1.1, 0.4, 0, Math.PI * 2); g.fill();
          } else if (ambientPhase === '水') {
            g.strokeStyle = col.bright; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, m.s * 1.6, 0, Math.PI * 2); g.stroke();
          } else if (ambientPhase === '金') {
            g.rotate(0.6); g.fillRect(-m.s * 2.5, -0.7, m.s * 5, 1.4);
          } else if (ambientPhase === '土') {
            g.fillRect(-m.s, -m.s * 0.7, m.s * 2, m.s * 1.4);
          } else {
            g.shadowBlur = 8; g.shadowColor = col.main;
            g.beginPath(); g.arc(0, 0, m.s, 0, Math.PI * 2); g.fill();
          }
          g.restore();
        }
      }
    }
    requestAnimationFrame(ambientLoop);
  }

  function setMode(next) {
    if (next !== 'high' && next !== 'low') return;
    mode = next;
    try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) {}
    if (mode === 'low') particles = particles.filter(function (_, i) { return i % 3 === 0; });
  }

  var api = {
    COLORS: COLORS,
    setMode: setMode,
    getMode: function () { return mode; },
    toggleMode: function () { setMode(mode === 'high' ? 'low' : 'high'); return mode; },
    setSound: function (on) { soundOn = !!on; },
    playEvents: playEvents,
    onStageRendered: ensureAmbientCanvas,
    debugStats: function () {
      return {
        mode: mode, particles: particles.length, projectiles: projectiles.length,
        spawnedParticles: stats.spawnedParticles, spawnedLabels: stats.spawnedLabels,
        cutins: stats.cutins, impacts: stats.impacts, batches: stats.batches
      };
    }
  };

  root.BattleVFX = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureCanvas);
  else ensureCanvas();
})(window);
