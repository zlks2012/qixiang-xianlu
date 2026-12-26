const fs = require('fs');
const path = require('path');

const root = __dirname;
// 统一换行符为 LF：工作区文件在 Windows 上可能是 CRLF，若原样内联会导致单文件与
// Git（core.autocrlf=true 规范化为 LF）部署到 Pages 的版本字节数不一致。
const lf = (s) => s.replace(/\r\n/g, '\n');
const read = (f) => lf(fs.readFileSync(path.join(root, f), 'utf8')).replace(/<\/script/gi, '<\\/script');

const css = lf(fs.readFileSync(path.join(root, 'styles.css'), 'utf8'));
const parts = {
  'data.js': read('data.js'),
  'assets.js': read('assets.js'),
  'engine.js': read('engine.js'),
  'vfx.js': read('vfx.js'),
  'audio-assets.js': read('audio-assets.js'),
  'bgm.js': read('bgm.js'),
  'social.js': read('social.js'),
  'app.js': read('app.js')
};

let html = lf(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
html = html.replace('<link rel="stylesheet" href="styles.css" />', '<style>\n' + css + '\n</style>');
Object.keys(parts).forEach((file) => {
  html = html.replace('<script src="' + file + '"></script>', '<script>\n' + parts[file] + '\n</script>');
});

const leftover = html.match(/<script[^>]+src=|<link[^>]+stylesheet/gi);
const out = path.join(root, '七相仙录.html');
fs.writeFileSync(out, html, 'utf8');

// 同步到 docs/index.html 作为 GitHub Pages 根路径，并提供英文名副本
const docsDir = path.join(root, 'docs');
fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(root, 'standalone.html'), html, 'utf8');

const kb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
console.log('Built standalone:', out, kb + ' KB');
console.log('  docs/index.html (GitHub Pages) + standalone.html 已同步');
if (leftover) { console.error('仍有未内联的外部引用:', leftover); process.exit(1); }
