#!/usr/bin/env python3
"""Tar bort alfakanalen ur appikonerna som accord skriver (AppIcon*.png i .app-mappen).

accord gör RGBA-PNG:er (färgtyp 6) även när källbilden AppIcon 1024 är RGB utan alfa, och inskickskoll.py
varnar då för ITMS-90396 (2026-12-13, Cafe Tycoon bygge 1). Ikonen är helt ogenomskinlig, så alfan läggs mot
svart och kastas. Ren Python (WSL har ingen PIL): 8 bitar, inte interlace.
  python3 utan-alfa.py <App.app>
"""
import os, re, struct, sys, zlib


def chunks(b):
    i = 8
    while i < len(b):
        n, = struct.unpack('>I', b[i:i + 4])
        yield b[i + 4:i + 8], b[i + 8:i + 8 + n]
        i += 12 + n


def unfilter(raw, w, h, bpp):
    stride = w * bpp
    ut = bytearray()
    prev = bytearray(stride)
    i = 0
    for _ in range(h):
        f = raw[i]; rad = bytearray(raw[i + 1:i + 1 + stride]); i += 1 + stride
        for x in range(stride):
            a = rad[x - bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if f == 1: rad[x] = (rad[x] + a) & 255
            elif f == 2: rad[x] = (rad[x] + b) & 255
            elif f == 3: rad[x] = (rad[x] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                rad[x] = (rad[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        ut += rad; prev = rad
    return ut


def chunk(typ, data):
    return struct.pack('>I', len(data)) + typ + data + struct.pack('>I', zlib.crc32(typ + data) & 0xffffffff)


def platta(p):
    b = open(p, 'rb').read()
    if b[:8] != b'\x89PNG\r\n\x1a\n' or b[12:16] == b'CgBI':
        return 'hoppar över (inte vanlig PNG)'
    ihdr = dict(chunks(b))[b'IHDR']
    w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', ihdr)
    if ct == 2 and b'tRNS' not in b:
        return 'redan RGB'
    if bd != 8 or il != 0 or ct not in (6, 2):
        raise SystemExit(f'{p}: kan inte platta färgtyp {ct}, {bd} bitar, interlace {il}')
    idat = b''.join(d for t, d in chunks(b) if t == b'IDAT')
    px = unfilter(zlib.decompress(idat), w, h, 4 if ct == 6 else 3)
    if ct == 6:
        rgb = bytearray(w * h * 3)
        for k in range(w * h):
            a = px[4 * k + 3]
            for j in range(3):
                rgb[3 * k + j] = px[4 * k + j] * a // 255
    else:
        rgb = px
    rader = b''.join(b'\x00' + bytes(rgb[y * w * 3:(y + 1) * w * 3]) for y in range(h))
    ut = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(rader, 9)) + chunk(b'IEND', b'')
    open(p, 'wb').write(ut)
    return f'{w}×{h} RGBA → RGB'


app = sys.argv[1]
for f in sorted(os.listdir(app)):
    if re.match(r'(AppIcon|Icon).*\.png$', f):
        print(f'utan-alfa: {f}: {platta(os.path.join(app, f))}')
