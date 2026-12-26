const fs = require('fs');
const path = require('path');

const root = __dirname;
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script');

const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const parts = {
  'data.js': read('data.js'),
  'assets.js': read('assets.js'),
  'engine.js': read('engine.js'),
  'vfx.js': read('vfx.js'),
  'audio-assets.js': read('audio-assets.js'),
  'bgm.js': read('bgm.js'),
  'app.js': read('app.js')
};

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="styles.css" />', '<style>\n' + css + '\n</style>');
Object.keys(parts).forEach((file) => {
  html = html.replace('<script src="' + file + '"></script>', '<script>\n' + parts[file] + '\n</script>');
});

const leftover = html.match(/<script[^>]+src=|<link[^>]+stylesheet/gi);
const out = path.join(root, '七相仙录.html');
fs.writeFileSync(out, html, 'utf8');
console.log('Built standalone:', out, Math.round(Buffer.byteLength(html, 'utf8') / 1024) + ' KB');
if (leftover) { console.error('仍有未内联的外部引用:', leftover); process.exit(1); }
