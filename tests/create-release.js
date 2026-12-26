// 创建 GitHub Release 并上传游戏文件
// 用法：node tests/create-release.js
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OWNER = 'zlks2012';
const REPO = 'qixiang-xianlu';
const TAG = 'v1.0.0';
const NOTES = fs.readFileSync(path.join(__dirname, 'release-notes-v1.0.0.md'), 'utf8');
const ASSET = path.join(ROOT, "qixiang-xianlu-v1.0.0.html");

// 从 Git 凭据管理器读取令牌（不打印、不落盘）
const cred = spawnSync('git', ['credential', 'fill'], {
  input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8'
});
if (cred.status !== 0) { console.error('无法读取 GitHub 凭据'); process.exit(1); }
const kv = {};
cred.stdout.split(/\r?\n/).forEach(l => {
  const i = l.indexOf('=');
  if (i > 0) kv[l.slice(0, i)] = l.slice(i + 1);
});
const TOKEN = kv.password;
if (!TOKEN) { console.error('凭据中没有令牌'); process.exit(1); }
console.log('凭据账号:', kv.username, '| 令牌长度:', TOKEN.length);

constHeaders = {
  'Authorization': 'Bearer ' + TOKEN,
  'Accept': 'application/vnd.github+json',
  'User-Agent': 'qixiang-publisher',
  'X-GitHub-Api-Version': '2022-11-28'
};

function api(url, opts) {
  const r = spawnSync('curl', [
    '-sS', '-m', '300',
    '-H', 'Authorization: Bearer ' + TOKEN,
    '-H', 'Accept: application/vnd.github+json',
    '-H', 'User-Agent: qixiang-publisher',
    '-H', 'X-GitHub-Api-Version: 2022-11-28',
    ...(opts.headers || []).map(h => '-H:' + h),
    '-X', opts.method,
    ...(opts.body ? ['-d', '@-'] : []),
    url
  ], { input: opts.body || '', encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r;
}

(async () => {
  // 1. 检查是否已有 Release
  const list = spawnSync('curl', ['-sS', '-m', '60',
    '-H', 'Authorization: Bearer ' + TOKEN,
    '-H', 'Accept: application/vnd.github+json',
    '-H', 'User-Agent: qixiang-publisher',
    `https://api.github.com/repos/${OWNER}/${REPO}/releases/tags/${TAG}`
  ], { encoding: 'utf8' });
  let existing = null;
  try { existing = JSON.parse(list.stdout); } catch (e) {}
  if (existing && existing.id) {
    console.log('已存在 Release，复用 id =', existing.id, '| url =', existing.html_url);
  } else {
    // 2. 创建 Release
    const payload = JSON.stringify({
      tag_name: TAG,
      name: '七相仙录 v1.0.0',
      body: NOTES,
      draft: false,
      prerelease: false,
      generate_release_notes: false
    });
    const created = spawnSync('curl', ['-sS', '-m', '120',
      '-X', 'POST',
      '-H', 'Authorization: Bearer ' + TOKEN,
      '-H', 'Accept: application/vnd.github+json',
      '-H', 'User-Agent: qixiang-publisher',
      '-H', 'Content-Type: application/json',
      '-d', payload,
      `https://api.github.com/repos/${OWNER}/${REPO}/releases`
    ], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    let rel = null;
    try { rel = JSON.parse(created.stdout); } catch (e) {}
    if (!rel || !rel.id) {
      console.error('创建 Release 失败:', (created.stdout || '').slice(0, 800));
      process.exit(1);
    }
    existing = rel;
    console.log('已创建 Release id =', rel.id);
  }
  const rel = existing;
  console.log('Release 页面:', rel.html_url);
  const uploadUrl = rel.upload_url.replace(/\{.*\}$/, '');

  // 3. 上传游戏单文件（使用 ASCII 文件名，避免 Windows curl 对非 ASCII 名称的编码问题）
  const fileName = 'qixiang-xianlu-v1.0.0.html';
  const encodedName = encodeURIComponent(fileName);
  const fileData = fs.readFileSync(ASSET);
  console.log('上传文件:', fileName, '|', (fileData.length / 1048576).toFixed(2), 'MB');

  // 清理之前因编码问题产生的 default.html 或同名附件
  (rel.assets || []).forEach(a => {
    if (a.name === 'default.html' || a.name === fileName || /^七相仙录/.test(a.name)) {
      const del = spawnSync('curl', ['-sS', '-m', '60', '-X', 'DELETE',
        '-H', 'Authorization: Bearer ' + TOKEN,
        '-H', 'User-Agent: qixiang-publisher',
        a.url
      ], { encoding: 'utf8' });
      console.log('删除旧附件:', a.name, del.status === 0 ? 'OK' : '失败');
    }
  });

  const up = spawnSync('curl', ['-sS', '-m', '900', '--retry', '2',
    '-X', 'POST',
    '-H', 'Authorization: Bearer ' + TOKEN,
    '-H', 'User-Agent: qixiang-publisher',
    '-H', 'Content-Type: text/html; charset=utf-8',
    '--data-binary', '@' + ASSET,
    '-w', '\n__HTTP__%{http_code}',
    `${uploadUrl}?name=${encodedName}`
  ], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const rawOut = up.stdout || '';
  const httpCode = (rawOut.match(/__HTTP__(\d+)/) || [])[1];
  const jsonPart = rawOut.split('\n__HTTP__')[0];
  let upRes = null;
  try { upRes = JSON.parse(jsonPart); } catch (e) {}
  if (upRes && upRes.id) {
    console.log('上传成功:', upRes.name, '|', (upRes.size / 1048576).toFixed(2), 'MB', '| HTTP', httpCode);
    console.log('下载地址:', upRes.browser_download_url);
  } else {
    console.error('上传失败 HTTP', httpCode, ':', jsonPart.slice(0, 800));
    process.exit(1);
  }

  // 4. 校验
  const verify = spawnSync('curl', ['-sS', '-m', '60',
    '-H', 'Authorization: Bearer ' + TOKEN,
    '-H', 'Accept: application/vnd.github+json',
    '-H', 'User-Agent: qixiang-publisher',
    `https://api.github.com/repos/${OWNER}/${REPO}/releases/tags/${TAG}`
  ], { encoding: 'utf8' });
  try {
    const v = JSON.parse(verify.stdout);
    console.log('\n=== 发布确认 ===');
    console.log('标签:', v.tag_name, '| 标题:', v.name);
    console.log('草稿:', v.draft, '| 预发布:', v.prerelease);
    console.log('附件数:', v.assets.length);
    v.assets.forEach(a => console.log('  -', a.name, (a.size / 1048576).toFixed(2) + 'MB', '下载', a.download_count));
    console.log('页面:', v.html_url);
  } catch (e) { console.log('校验解析失败'); }
})();
