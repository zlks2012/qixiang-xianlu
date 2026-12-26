// 将 assets/audio/encoded/*.m4a 编码为 Base64，生成 audio-assets.js（window.GAME_AUDIO）
// 运行：node build-audio.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname);
const SRC = path.join(ROOT, 'assets', 'audio', 'encoded');
const OUT = path.join(ROOT, 'audio-assets.js');

const META = {
  town: {
    title: 'A Peaceful Morning',
    artist: 'kaazoom',
    page: 'https://pixabay.com/music/folk-a-peaceful-morning-traditional-chinese-style-folk-music-129024/',
    scene: '城镇 · 修炼',
    desc: '竹笛与古筝交织的宁静晨曲，适合洞府修行、坊市闲逛时聆听。'
  },
  battle: {
    title: "Warrior's Pulse",
    artist: 'Mohamed Hassan',
    page: 'https://pixabay.com/music/rock-warriorx27s-pulse-437210/',
    scene: '历练 · 斗法',
    desc: '急促鼓点与弦乐，衬托斗法过招的紧张节奏。'
  },
  boss: {
    title: 'China Chinese Epic Music',
    artist: 'tunetank',
    page: 'https://pixabay.com/music/action-china-chinese-epic-music-348422/',
    scene: '首领 · 镇妖塔',
    desc: '恢弘史诗管弦，迎战镇守妖首与登塔时的气势主题曲。'
  }
};

function build() {
  const out = {};
  let total = 0;
  Object.keys(META).forEach(key => {
    const file = path.join(SRC, key + '.m4a');
    if (!fs.existsSync(file)) { console.warn('缺少', file); return; }
    const buf = fs.readFileSync(file);
    total += buf.length;
    out[key] = 'data:audio/mp4;base64,' + buf.toString('base64');
  });
  const payload = {};
  Object.keys(out).forEach(k => { payload[k] = out[k]; });
  const meta = JSON.stringify(META, null, 2);
  const js = [
    '// 自动生成：node build-audio.js —— 请勿手改',
    '// 音乐来源：Pixabay Content License（免费商用、无需署名）',
    '(function (root) {',
    '  var AUDIO_META = ' + meta + ';',
    '  var AUDIO_DATA = ' + JSON.stringify(payload) + ';',
    '  root.GAME_AUDIO = { tracks: AUDIO_DATA, meta: AUDIO_META };',
    '  if (typeof module !== "undefined" && module.exports) module.exports = root.GAME_AUDIO;',
    '})(typeof window !== "undefined" ? window : globalThis);',
    ''
  ].join('\n');
  fs.writeFileSync(OUT, js, 'utf8');
  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  console.log('Built ' + path.basename(OUT) + ' : ' + kb(Buffer.byteLength(js, 'utf8')));
  console.log('  原始音频合计: ' + kb(total) + ' (' + Object.keys(out).length + ' 首)');
  Object.keys(out).forEach(k => console.log('  - ' + k + ': ' + kb(out[k].length)));
}

build();
