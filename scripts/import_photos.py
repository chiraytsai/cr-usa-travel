"""一次性匯入實景圖片。網站訪客不需連線到圖片來源。
用法：python -m pip install Pillow
      python scripts/import_photos.py
離線匯入：python scripts/import_photos.py --from-dir <原圖資料夾>
所有來源圖片先完整下載、驗證、壓縮，再寫入本機資料夾。
新增候選照片不自動發布，避免未經人工檢視的人物或景點誤認。
"""
import argparse
import hashlib
import io
import json
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import quote
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = json.loads((ROOT / 'scripts/photo_sources.json').read_text(encoding='utf-8'))
TARGET = ROOT / 'assets/images'
AGENT = 'AmericanWestTravelPhotoImporter/1.0 (one-time static website asset import)'
LIMIT = 35 * 1024 * 1024

def fetch_image(item):
    filename = item['file']
    url = item.get('url')
    if item.get('catalog'):
        request = Request(item['catalog'], headers={'User-Agent': AGENT, 'Accept': 'application/json'})
        with urlopen(request, timeout=45) as response:
            record = json.load(response)
        options = []
        for resource in record.get('resources', []):
            for group in resource.get('files', []):
                for img in group:
                    if img.get('mimetype') == 'image/jpeg' and img.get('url'):
                        options.append(img)
        if not options:
            raise ValueError('LOC 未提供 JPEG 圖片')
        url = min(options, key=lambda img: abs((img.get('width') or 0)-1200))['url']
    if not url or not url.startswith('https://'):
        raise ValueError('未指定 HTTPS 圖片來源')
    req = Request(url, headers={'User-Agent': AGENT, 'Accept': 'image/*'})
    for attempt in range(2):
        try:
            with urlopen(req, timeout=45) as response:
                if not response.headers.get_content_type().startswith('image/'):
                    raise ValueError('非圖片回應：' + filename)
                data = response.read(LIMIT + 1)
                if len(data) > LIMIT:
                    raise ValueError('原圖過大：' + filename)
            return data
        except HTTPError as exc:
            if exc.code != 429:
                raise
            # 尊重來源的頻率限制；沒有明確的短暫等待時間時停止本次網路匯入。
            wait = exc.headers.get('Retry-After', '')
            if attempt == 0 and wait.isdigit() and 0 < int(wait) <= 60:
                time.sleep(int(wait))
                continue
            raise RuntimeError('來源限制下載（HTTP 429），停止網路匯入；可改用已下載的原圖資料夾。') from exc
    raise RuntimeError('下載失敗')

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
    parser = argparse.ArgumentParser(description='匯入 WebP 旅遊照片')
    parser.add_argument('--from-dir', type=Path, help='離線使用已下載且檔名符合清單的原圖資料夾')
    args = parser.parse_args()
    staged = []
    errors = []
    for item in MANIFEST:
        try:
            if args.from_dir:
                raw_path = args.from_dir / item['file']
                if raw_path.stat().st_size > LIMIT:
                    raise ValueError('原圖過大')
                raw = raw_path.read_bytes()
            else:
                raw = fetch_image(item)
                time.sleep(2)
            data, size = optimize(raw)
            staged.append((item, data, size))
        except Exception as exc:
            errors.append((item, str(exc)))
            print('FAILED:', item['key'], exc)
            if 'HTTP 429' in str(exc) and not args.from_dir:
                raise SystemExit('來源限制下載，已中止；沒有切換網站。') from exc
    if any(item['activate'] for item, _ in errors):
        raise SystemExit('原有照片匯入失敗，網站不切換；請先確認網路與原始檔名。')
    TARGET.mkdir(parents=True, exist_ok=True)
    report = []
    for item, data, size in staged:
        p = TARGET / (item['key'] + '.webp')
        p.write_bytes(data)
        report.append({**item, 'path': p.relative_to(ROOT).as_posix(), 'bytes': len(data), 'dimensions': list(size), 'source': item['page']})
        print(p.name, size, len(data), 'bytes')
    (TARGET / 'import-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('匯入完成；仍須檢查照片內容並切換 itinerary.js 路徑。')

if __name__ == '__main__':
    main()
