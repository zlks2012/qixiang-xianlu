"""将三张高清原画裁切为独立 WebP 素材，并生成可内嵌的 assets.js 数据清单。"""
import base64
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'assets' / 'raw'
OUT = ROOT / 'assets'
PHASES = ['日', '月', '金', '木', '水', '火', '土']


def find_file(keyword):
    matches = list(RAW.glob(f'*{keyword}*.png'))
    if not matches:
        raise FileNotFoundError(keyword)
    return matches[0]


def to_data_uri(im, quality=80):
    buf = io.BytesIO()
    im.save(buf, format='WEBP', quality=quality, method=6)
    data = buf.getvalue()
    return 'data:image/webp;base64,' + base64.b64encode(data).decode('ascii'), len(data)


def cell_square_crop(sheet, col, row, inset_ratio=0.04):
    w, h = sheet.size
    cw, ch = w / 4.0, h / 2.0
    side = cw * (1 - inset_ratio * 2)
    cx = (col + 0.5) * cw
    cy = (row + 0.5) * ch
    left = cx - side / 2
    top = cy - side / 2
    box = (round(left), round(top), round(left + side), round(top + side))
    return sheet.crop(box).resize((320, 320), Image.Resampling.LANCZOS)


hero_src = Image.open(find_file('主视觉')).convert('RGB')
# 保留日月与七色星阵核心横向构图，16:9 原比例缩放
hero = hero_src.resize((1600, round(1600 * hero_src.height / hero_src.width)), Image.Resampling.LANCZOS)
hero_uri, hero_bytes = to_data_uri(hero, quality=82)
hero.save(OUT / 'hero-banner.webp', 'WEBP', quality=82, method=6)

sect_sheet = Image.open(find_file('修士立绘')).convert('RGB')
pet_sheet = Image.open(find_file('灵宠立绘')).convert('RGB')

portraits = {}
pets = {}
raw_bytes = hero_bytes

for idx, phase in enumerate(PHASES):
    col, row = idx % 4, idx // 4
    im = cell_square_crop(sect_sheet, col, row, inset_ratio=0.03)
    uri, nbytes = to_data_uri(im, quality=82)
    portraits[phase] = uri
    raw_bytes += nbytes
    im.save(OUT / f'sect-{phase}.webp', 'WEBP', quality=82, method=6)

    pim = cell_square_crop(pet_sheet, col, row, inset_ratio=0.02)
    puri, pnbytes = to_data_uri(pim, quality=84)
    pets[phase] = puri
    raw_bytes += pnbytes
    pim.save(OUT / f'pet-{phase}.webp', 'WEBP', quality=84, method=6)

cosmos_im = cell_square_crop(sect_sheet, 3, 1, inset_ratio=0.03)
cosmos_uri, cb = to_data_uri(cosmos_im, quality=82)
egg_im = cell_square_crop(pet_sheet, 3, 1, inset_ratio=0.02)
egg_uri, eb = to_data_uri(egg_im, quality=84)
raw_bytes += cb + eb
cosmos_im.save(OUT / 'cosmos-deity.webp', 'WEBP', quality=82, method=6)
egg_im.save(OUT / 'celestial-egg.webp', 'WEBP', quality=84, method=6)

payload = {
    'hero': hero_uri,
    'portraits': portraits,
    'pets': pets,
    'cosmos': cosmos_uri,
    'egg': egg_uri,
}
js = '/* 由 process-assets.py 自动生成：原创插画压缩内嵌，确保单文件离线可用 */\nwindow.GAME_ASSETS = ' + json.dumps(payload, ensure_ascii=False) + ';\n'
(ROOT / 'assets.js').write_text(js, encoding='utf-8')

# 生成一张竖版立绘索引预览方便核查裁切位置
contact = Image.new('RGB', (320 * 7, 640), (12, 18, 24))
for i, ph in enumerate(PHASES):
    p = Image.open(io.BytesIO(base64.b64decode(portraits[ph].split(',')[1])))
    q = Image.open(io.BytesIO(base64.b64decode(pets[ph].split(',')[1])))
    contact.paste(p, (i * 320, 0))
    contact.paste(q, (i * 320, 320))
contact.resize((1400, 500), Image.Resampling.LANCZOS).save(ROOT / 'tests' / 'assets-contact-sheet.jpg', quality=88)

print(f'Assets embedded OK. Optimized binary total: {raw_bytes / 1024:.1f} KB, assets.js: {(ROOT / "assets.js").stat().st_size / 1024:.1f} KB')
