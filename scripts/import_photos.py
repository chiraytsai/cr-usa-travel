"""一次性匯入實景圖片。網站訪客不需連線到圖片來源。
用法：python -m pip install Pillow
      python scripts/import_photos.py
所有來源圖片先完整下載、驗證、壓縮，再寫入本機資料夾。
新增候選照片不自動發布，避免未經人工檢視的人物或景點誤認。
"""
import hashlib
import io
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import quote
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = json.loads((ROOT / 'scripts/photo_sources.json').read_text(encoding='utf-8'))
TARGET = ROOT / 'assets/images'
AGENT = 'AmericanWestTravelPhotoImporter/1.0 (one-time static website asset import)'
LIMIT = 35 * 1024 * 1024

def fetch_image(filename):
    name = filename.replace(' ', '_')
    md5 = hashlib.md5(name.encode('utf-8')).hexdigest()
    url = 'https://upload.wikimedia.org/wikipedia/commons/' + md5[0] + '/' + md5[:2] + '/' + quote(name, safe='')
    req = Request(url, headers={'User-Agent': AGENT, 'Accept': 'image/*'})
    with urlopen(req, timeout=45) as response:
        if not response.headers.get_content_type().startswith('image/'):
            raise ValueError('非圖片回應：' + filename)
        data = response.read(LIMIT + 1)
        if len(data) > LIMIT:
            raise ValueError('原圖過大：' + filename)
    return data

def optimize(raw, flip=False):
    with Image.open(io.BytesIO(raw)) as source:
        source.load()
        im = ImageOps.exif_transpose(source).convert('RGB')
    if flip:
        im = ImageOps.mirror(im)
    im.thumbnail((1200, 1000), Image.Resampling.LANCZOS)
    for quality in (82, 76, 70, 64):
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=quality, method=6)
        data = buf.getvalue()
        if len(data) <= 150 * 1024:
            break
    if len(data) > 150 * 1024:
        im.thumbnail((960, 800), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=64, method=6)
        data = buf.getvalue()
    with Image.open(io.BytesIO(data)) as check:
        check.load()
        if check.format != 'WEBP':
            raise ValueError('WebP 驗證失敗')
    return data, im.size

def main():
    staged = []
    errors = []
    for item in MANIFEST:
        try:
            data, size = optimize(fetch_image(item['file']), item.get('flip', False))
            staged.append((item, data, size))
        except Exception as exc:
            errors.append((item, str(exc)))
            print('FAILED:', item['key'], exc)
    if any(item['activate'] for item, _ in errors):
        raise SystemExit('原有照片匯入失敗，網站不切換；請先確認網路與原始檔名。')
    TARGET.mkdir(parents=True, exist_ok=True)
    report = []
    for item, data, size in staged:
        p = TARGET / (item['key'] + '.webp')
        p.write_bytes(data)
        report.append({**item, 'path': p.relative_to(ROOT).as_posix(), 'bytes': len(data), 'dimensions': list(size), 'source': 'https://commons.wikimedia.org/wiki/File:' + quote(item['file'].replace(' ', '_'))})
        print(p.name, size, len(data), 'bytes')
    (TARGET / 'import-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('匯入完成；仍須檢查照片內容並切換 itinerary.js 路徑。')

if __name__ == '__main__':
    main()
