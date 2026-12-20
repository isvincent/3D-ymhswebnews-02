#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
純 Python 標準函式庫產生高品質 PWA PNG 圖示（192x192, 512x512, 180x180）與 SVG 圖示。
無須依賴 Pillow，直接輸出符合 PNG 標準規範（zlib 壓縮 RGBA）的星際全息觀測站漸層幾何圖示。
"""

import math
import os
import struct
import zlib


def write_png(filepath: str, width: int, height: int, rgba_bytes: bytes) -> None:
    def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
        chunk = chunk_type + data
        return struct.pack("!I", len(data)) + chunk + struct.pack("!I", zlib.crc32(chunk) & 0xFFFFFFFF)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # Filter type 0 (None)
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), level=9)

    with open(filepath, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(png_chunk(b"IHDR", ihdr))
        f.write(png_chunk(b"IDAT", idat))
        f.write(png_chunk(b"IEND", b""))


def render_icon(size: int) -> bytes:
    buf = bytearray(size * size * 4)
    cx = (size - 1) / 2.0
    cy = (size - 1) / 2.0
    max_r = size * 0.5

    for y in range(size):
        ny = (y - cy) / max_r  # -1..1
        for x in range(size):
            nx = (x - cx) / max_r  # -1..1
            dist = math.hypot(nx, ny)

            # 圓角矩形遮罩 (squircle)
            ax, ay = abs(nx), abs(ny)
            corner = max(ax - 0.72, 0.0) ** 2 + max(ay - 0.72, 0.0) ** 2
            if ax > 0.96 or ay > 0.96 or corner > 0.24**2:
                alpha = 0
                r = g = b = 0
            else:
                # 邊緣柔化抗鋸齒
                edge_dist = 0.24 - math.sqrt(corner) if (ax > 0.72 and ay > 0.72) else min(0.96 - ax, 0.96 - ay)
                alpha = int(max(0.0, min(1.0, edge_dist * size * 0.25)) * 255)

                # 深空午夜藍底色 + 中心量子青光暈
                glow = math.exp(-dist * dist * 2.6)
                r = 7 + 16 * glow
                g = 14 + 75 * glow
                b = 30 + 115 * glow

                # 外層星環 1 (橢圓軌道)
                rx1 = nx * 0.92 + ny * 0.35
                ry1 = (-nx * 0.35 + ny * 0.92) * 1.85
                d_ring1 = abs(math.hypot(rx1, ry1) - 0.68)
                if d_ring1 < 0.045:
                    t = (1.0 - d_ring1 / 0.045) ** 1.6
                    r += 30 * t
                    g += 215 * t
                    b += 255 * t

                # 外層星環 2 (反向傾斜軌道)
                rx2 = nx * 0.88 - ny * 0.45
                ry2 = (nx * 0.45 + ny * 0.88) * 1.95
                d_ring2 = abs(math.hypot(rx2, ry2) - 0.56)
                if d_ring2 < 0.038:
                    t = (1.0 - d_ring2 / 0.038) ** 1.6
                    r += 168 * t
                    g += 95 * t
                    b += 255 * t

                # 觀測站圓形外環刻度圈
                d_outer = abs(dist - 0.74)
                if d_outer < 0.018:
                    t = 1.0 - d_outer / 0.018
                    r += 56 * t
                    g += 189 * t
                    b += 248 * t

                # 中央八角菱形量子晶體核心
                diamond = abs(nx) * 1.15 + abs(ny) * 0.82
                if diamond < 0.30:
                    core_t = (1.0 - diamond / 0.30) ** 0.75
                    facet = 1.12 if (nx * ny > 0) else 0.92
                    r = r * (1.0 - core_t) + min(255, (70 + 170 * core_t) * facet) * core_t
                    g = g * (1.0 - core_t) + min(255, (210 + 45 * core_t) * facet) * core_t
                    b = b * (1.0 - core_t) + 255 * core_t

                # 衛星光點
                for sx, sy, sr, cr, cg, cb in [
                    (0.56, -0.22, 0.065, 250, 204, 21),
                    (-0.52, 0.25, 0.055, 56, 239, 255),
                    (0.0, -0.74, 0.05, 192, 132, 252),
                ]:
                    sd = math.hypot(nx - sx, ny - sy)
                    if sd < sr:
                        st = (1.0 - sd / sr) ** 1.3
                        r += cr * st
                        g += cg * st
                        b += cb * st

            idx = (y * size + x) * 4
            buf[idx] = int(max(0, min(255, r)))
            buf[idx + 1] = int(max(0, min(255, g)))
            buf[idx + 2] = int(max(0, min(255, b)))
            buf[idx + 3] = alpha

    return bytes(buf)


def main() -> None:
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(repo_root, "assets", "icons")
    os.makedirs(icons_dir, exist_ok=True)

    svg_content = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="48%" r="65%">
      <stop offset="0%" stop-color="#10375c"/>
      <stop offset="55%" stop-color="#081428"/>
      <stop offset="100%" stop-color="#040914"/>
    </radialGradient>
    <linearGradient id="crystal" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e0faff"/>
      <stop offset="45%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#6366f1"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="108" fill="url(#bg)" stroke="#1e3a5f" stroke-width="8"/>
  <circle cx="256" cy="256" r="188" fill="none" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="4" stroke-dasharray="14 10"/>
  <ellipse cx="256" cy="256" rx="185" ry="78" transform="rotate(-22 256 256)" fill="none" stroke="#22d3ee" stroke-width="10" stroke-opacity="0.85"/>
  <ellipse cx="256" cy="256" rx="158" ry="66" transform="rotate(26 256 256)" fill="none" stroke="#a855f7" stroke-width="8" stroke-opacity="0.8"/>
  <polygon points="256,146 334,256 256,366 178,256" fill="url(#crystal)" stroke="#ffffff" stroke-width="4"/>
  <line x1="256" y1="146" x2="256" y2="366" stroke="#ffffff" stroke-opacity="0.55" stroke-width="3"/>
  <line x1="178" y1="256" x2="334" y2="256" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3"/>
  <circle cx="396" cy="198" r="14" fill="#facc15"/>
  <circle cx="122" cy="316" r="12" fill="#22d3ee"/>
  <circle cx="256" cy="68" r="10" fill="#c084fc"/>
</svg>
"""
    with open(os.path.join(icons_dir, "icon.svg"), "w", encoding="utf-8") as f:
        f.write(svg_content)

    for fname, sz in [
        ("icon-192.png", 192),
        ("icon-512.png", 512),
        ("apple-touch-icon.png", 180),
    ]:
        out_path = os.path.join(icons_dir, fname)
        write_png(out_path, sz, sz, render_icon(sz))
        print(f"已產生圖示：{out_path} ({sz}x{sz})")


if __name__ == "__main__":
    main()
