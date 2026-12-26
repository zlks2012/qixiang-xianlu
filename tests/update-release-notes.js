// 更新已有 Release 的说明正文（文件名已改为 ASCII）
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const OWNER = 'zlks2012';
const REPO = 'qixiang-xianlu';
const RELEASE_ID = '498411413';
const NOTES = fs.readFileSync(path.join(__dirname, 'release-notes-v1.0.0.md'), 'utf8');

const cred = spawnSync('git', ['credential', 'fill'], {
  input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8'
});
const kv = {};
cred.stdout.split(/\r?\n/).forEach(l => {
  const i = l.indexOf('=');
  if (i > 0) kv[l.slice(0, i)] = l.slice(i + 1);
});
const TOKEN = kv.password;
if (!TOKEN) { console.error('无法读取凭据'); process.exit(1); }

const cfg = path.join(process.env.TEMP, 'qx-rel-update.json');
fs.writeFileSync(cfg, JSON.stringify({ body: NOTES }), 'utf8');

const r = spawnSync('curl', [
  '-sS', '-m', '120', '-X', 'PATCH',
  '-H', 'Authorization: Bearer ' + TOKEN,
  '-H', 'Accept: application/vnd.github+json',
  '-H', 'User-Agent: qixiang-publisher',
  '-H', 'Content-Type: application/json',
  '-d', '@' + cfg,
  `https://api.github.com/repos/${OWNER}/${REPO}/releases/${RELEASE_ID}`
], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
fs.unlinkSync(cfg);

try {
  const j = JSON.parse(r.stdout);
  if (j.message) { console.error('更新失败:', j.message); process.exit(1); }
  console.log('Release 标题:', j.name);
  console.log('标签:', j.tag_name, '| 草稿:', j.draft, '| 预发布:', j.prerelease);
  console.log('附件:', j.assets.map(a => `${a.name} (${(a.size / 1048576).toFixed(2)}MB)`).join(', '));
  console.log('正文含正确文件名:', (j.body || '').includes('qixiang-xianlu-v1.0.0.html'));
  console.log('页面:', j.html_url);
} catch (e) {
  console.error('解析失败:', r.stdout.slice(0, 500));
  process.exit(1);
}
