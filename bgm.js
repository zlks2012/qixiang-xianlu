/*
 * 七相仙录 · 背景音乐管理器（window.GameBGM）
 * - 三首 Pixabay 免费商用乐曲：town / battle / boss
 * - 场景自动切换 + 交叉淡入淡出 + 无缝循环
 * - 首次用户交互后才启动（符合浏览器自动播放策略）
 * - 受全局音效开关控制，档位存 localStorage
 */
(function (root) {
  'use strict';

  var A = root.GAME_AUDIO || { tracks: {}, meta: {} };
  var STORE_KEY = 'qixiang_xianlu_bgm';

  var state = {
    enabled: true,        // 是否开启背景音乐
    volume: 0.55,         // 主音量
    current: null,        // 当前场景 key
    pendingScene: 'town', // 解锁后要播放的场景
    unlocked: false,      // 是否已被用户手势解锁
    ready: {}             // 各曲目 AudioBuffer 是否已解码
  };

  var ctx = null;
  var master = null;
  var buffers = {};
  var active = null;      // { source, gain, key }
  var fadeTimer = null;
  var decodeQueue = [];
  var loadErrors = [];

  function load() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var j = JSON.parse(raw);
      if (typeof j.enabled === 'boolean') state.enabled = j.enabled;
      if (typeof j.volume === 'number') state.volume = Math.max(0, Math.min(1, j.volume));
    } catch (e) { /* 忽略损坏的存档 */ }
  }
  function save() {
    try {
      root.localStorage && root.localStorage.setItem(STORE_KEY, JSON.stringify({ enabled: state.enabled, volume: state.volume }));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = state.enabled ? state.volume : 0;
    master.connect(ctx.destination);
    return ctx;
  }

  function dataUrlToArrayBuffer(dataUrl) {
    var comma = dataUrl.indexOf(',');
    var b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
    var bin = root.atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function decode(key, cb) {
    if (buffers[key]) { cb(null, buffers[key]); return; }
    var dataUrl = A.tracks[key];
    if (!dataUrl) { cb(new Error('无此曲目: ' + key)); return; }
    var c = ensureCtx();
    if (!c) { cb(new Error('WebAudio 不可用')); return; }
    var done = function (err, buf) { if (state.ready[key]) return; state.ready[key] = true; cb(err, buf); };
    if (c.decodeAudioData.length >= 2) {
      // 旧版 Safari 回调形式
      c.decodeAudioData(dataUrlToArrayBuffer(dataUrl), function (buf) {
        buffers[key] = buf; done(null, buf);
      }, function (err) { done(err); });
    } else {
      c.decodeAudioData(dataUrlToArrayBuffer(dataUrl)).then(function (buf) {
        buffers[key] = buf; done(null, buf);
      }).catch(function (err) { done(err); });
    }
  }

  function stopActive(fadeSec) {
    if (!active) return;
    var old = active;
    active = null;
    if (!ctx || !master) { try { old.source.stop(); } catch (e) {} return; }
    var now = ctx.currentTime;
    try {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0, now + fadeSec);
      old.source.stop(now + fadeSec + 0.05);
    } catch (e) { try { old.source.stop(); } catch (e2) {} }
  }

  function startScene(key, fadeSec) {
    if (!state.enabled) { state.pendingScene = key; return; }
    if (!state.unlocked) { state.pendingScene = key; return; }
    if (state.current === key && active) return;
    state.current = key;
    decode(key, function (err, buf) {
      if (err || !buf) { loadErrors.push(key + ': ' + (err && err.message)); return; }
      if (state.current !== key) return;
      stopActive(fadeSec || 1.2);
      var c = ensureCtx();
      if (!c) return;
      if (c.state === 'suspended') c.resume();
      var src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var g = c.createGain();
      g.gain.value = 0;
      src.connect(g);
      g.connect(master);
      var now = c.currentTime;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(1, now + (fadeSec || 1.2));
      src.start(now);
      active = { source: src, gain: g, key: key };
      if (fadeTimer) clearTimeout(fadeTimer);
    });
  }

  function play(scene, opts) {
    opts = opts || {};
    var key = A.tracks[scene] ? scene : 'town';
    startScene(key, opts.fade);
  }

  // 由界面在用户首次点击/按键时调用，解锁自动播放
  function unlock() {
    if (state.unlocked) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
    var c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    state.unlocked = true;
    if (state.enabled) startScene(state.pendingScene || 'town', 1.6);
  }

  function setEnabled(on) {
    state.enabled = !!on;
    save();
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(state.enabled ? state.volume : 0, ctx.currentTime + 0.35);
    }
    if (state.enabled && state.unlocked) startScene(state.pendingScene || state.current || 'town', 1.2);
    else if (!state.enabled) { stopActive(0.4); state.current = null; }
  }

  function setVolume(v) {
    state.volume = Math.max(0, Math.min(1, Number(v) || 0));
    save();
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(state.enabled ? state.volume : 0, ctx.currentTime + 0.2);
    }
  }

  function preload(keys, onDone) {
    var list = (keys && keys.length ? keys : Object.keys(A.tracks)).filter(function (k) { return !!A.tracks[k]; });
    var left = list.length;
    if (!left) { onDone && onDone([]); return; }
    list.forEach(function (k) {
      decodeQueue.push(k);
      decode(k, function () { left--; if (left === 0 && onDone) onDone(loadErrors.slice()); });
    });
  }

  function getState() {
    return {
      enabled: state.enabled, volume: state.volume, current: state.current,
      unlocked: state.unlocked, ctxState: ctx ? ctx.state : 'none',
      loaded: Object.keys(buffers), errors: loadErrors.slice(),
      active: active ? active.key : null
    };
  }

  load();

  root.GameBGM = {
    play: play,
    unlock: unlock,
    setEnabled: setEnabled,
    setVolume: setVolume,
    preload: preload,
    getState: getState,
    scenes: function () { return Object.keys(A.tracks); },
    meta: A.meta
  };
})(typeof window !== 'undefined' ? window : globalThis);
