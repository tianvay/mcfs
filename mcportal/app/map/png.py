"""Minimal PNG writer and reader (RGBA, 8 bit) - no Pillow needed on the server."""
from __future__ import annotations

import struct
import zlib


def _chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def encode_rgba(width: int, height: int, rgba: bytes, level: int = 6) -> bytes:
    if len(rgba) != width * height * 4:
        raise ValueError("pixel buffer has the wrong size")
    stride = width * 4
    raw = b"".join(b"\x00" + rgba[r * stride:(r + 1) * stride] for r in range(height))
    return (b"\x89PNG\r\n\x1a\n"
            + _chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
            + _chunk(b"IDAT", zlib.compress(raw, level))
            + _chunk(b"IEND", b""))


def decode_rgba(data: bytes) -> tuple[int, int, bytearray] | None:
    """(width, height, RGBA pixels) of a small 8 bit PNG (grey, grey+alpha, RGB or RGBA, not interlaced);
    None for anything else (palette, 16 bit, interlaced, broken)."""
    try:
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            return None
        pos, idat, head = 8, b"", None
        while pos < len(data):
            n, kind = struct.unpack(">I4s", data[pos:pos + 8])
            body = data[pos + 8:pos + 8 + n]
            if kind == b"IHDR":
                head = struct.unpack(">IIBBBBB", body)
            elif kind == b"IDAT":
                idat += body
            elif kind == b"IEND":
                break
            pos += 12 + n
        if head is None:
            return None
        w, h, depth, ctype, _c, _f, interlace = head
        channels = {0: 1, 2: 3, 4: 2, 6: 4}.get(ctype)
        if depth != 8 or interlace or channels is None or w * h > 256 * 256:
            return None
        raw = zlib.decompress(idat)
        stride = w * channels
        prev = bytearray(stride)
        out = bytearray()
        for y in range(h):
            f = raw[y * (stride + 1)]
            line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
            for i in range(stride):
                a = line[i - channels] if i >= channels else 0
                b = prev[i]
                c = prev[i - channels] if i >= channels else 0
                if f == 1:
                    line[i] = (line[i] + a) & 255
                elif f == 2:
                    line[i] = (line[i] + b) & 255
                elif f == 3:
                    line[i] = (line[i] + (a + b) // 2) & 255
                elif f == 4:
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
            prev = line
            for x in range(w):
                px = line[x * channels:(x + 1) * channels]
                if channels == 1:
                    out += bytes((px[0], px[0], px[0], 255))
                elif channels == 2:
                    out += bytes((px[0], px[0], px[0], px[1]))
                elif channels == 3:
                    out += bytes((px[0], px[1], px[2], 255))
                else:
                    out += px
        return w, h, out
    except (struct.error, zlib.error, IndexError, ValueError):
        return None


def tint(data: bytes, rgb: tuple[int, int, int]) -> bytes:
    """Multiply a PNG with a colour - the way the game colours grey leaves and grass; unchanged if unreadable."""
    got = decode_rgba(data)
    if got is None:
        return data
    w, h, px = got
    for i in range(0, len(px), 4):
        for k in range(3):
            px[i + k] = px[i + k] * rgb[k] // 255
    return encode_rgba(w, h, bytes(px))
