"""Makes the home screen icons (round 78) from the Fab Fox picture already inside index.html (.fab-char.fab).
Run from the repository folder: python3 tools/icons.py   (needs Pillow)"""
import base64, io, re
from PIL import Image
html = open('index.html', encoding='utf-8').read()
src = re.search(r"\.fab-char\.fab\{\s*background-image:url\(data:image/webp;base64,([A-Za-z0-9+/=]+)\)", html).group(1)
fox = Image.open(io.BytesIO(base64.b64decode(src))).convert('RGBA')
fox = fox.crop((0, 0, round(fox.width * .878), round(fox.height * .634)))          # head, shoulders and rainbow badge
def icon(size, scale, name):
    S = 1024; bg = Image.new('RGBA', (S, S), (255, 212, 131, 255))                 # brand light beige, no see-through parts
    w = int(S * scale); f = fox.resize((w, int(fox.height * w / fox.width)), Image.LANCZOS)
    bg.alpha_composite(f, ((S - w) // 2, S - f.height + 20))
    bg.convert('RGB').resize((size, size), Image.LANCZOS).save(name, optimize=True)
icon(180, .86, 'icon-180.png'); icon(192, .86, 'icon-192.png'); icon(512, .86, 'icon-512.png'); icon(512, .70, 'icon-512-maskable.png')
