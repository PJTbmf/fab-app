"""Read files out of a big zip on a web server, fetching only the bytes needed (explicit byte ranges)."""
import io, zipfile, requests, sys
class RangeFile(io.RawIOBase):
    def __init__(s, url, size): s.url, s.size, s.pos, s.cache = url, size, 0, {}
    def seekable(s): return True
    def readable(s): return True
    def seek(s, off, wh=0): s.pos = off if wh == 0 else s.pos + off if wh == 1 else s.size + off; return s.pos
    def tell(s): return s.pos
    def readinto(s, b):
        n = min(len(b), s.size - s.pos)
        if n <= 0: return 0
        r = requests.get(s.url, headers={'Range': f'bytes={s.pos}-{s.pos + n - 1}'}, timeout=300); r.raise_for_status()
        d = r.content; b[:len(d)] = d; s.pos += len(d); return len(d)
def open_zip(url):
    size = int(requests.head(url, timeout=60).headers['Content-Length'])
    return zipfile.ZipFile(io.BufferedReader(RangeFile(url, size), buffer_size=1 << 20))
if __name__ == '__main__':
    for z in sys.argv[1:]:
        url = f'https://opendatani.blob.core.windows.net/dfiriverslidar/BelfastCityLidar_{z}_18032006.zip'
        with open_zip(url) as zf:
            L = zf.infolist(); open(f'{z}.txt', 'w').write('\n'.join(f'{i.filename}\t{i.file_size}\t{i.compress_size}' for i in L)); print(z, len(L))
