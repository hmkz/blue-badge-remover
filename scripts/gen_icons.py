import math
import os
import struct
import zlib


def write_png(path, width, height, rgba_bytes):
    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def dist_to_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = vx * wx + vy * wy
    if c1 <= 0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    t = c1 / c2
    projx, projy = ax + t * vx, ay + t * vy
    return math.hypot(px - projx, py - projy)


def sample_icon(nx, ny):
    # Normalized coordinates nx, ny in [-1, 1]
    r = math.hypot(nx, ny)
    angle = math.atan2(ny, nx)

    # 8-lobed scalloped verified seal radius
    seal_r = 0.78 + 0.085 * math.cos(8.0 * angle)

    # Slash line from top-left (-0.58, -0.58) to bottom-right (0.58, 0.58)
    slash_d = dist_to_segment(nx, ny, -0.64, -0.64, 0.64, 0.64)

    # Red prohibition slash with dark outline
    if slash_d <= 0.125:
        return (244, 33, 46, 255)  # X red #f4212e
    if slash_d <= 0.185 and r <= seal_r + 0.04:
        return (15, 20, 25, 255)  # Dark cutout border #0f1419

    if r > seal_r:
        return (0, 0, 0, 0)

    # White checkmark inside seal
    d1 = dist_to_segment(nx, ny, -0.30, 0.03, -0.07, 0.26)
    d2 = dist_to_segment(nx, ny, -0.07, 0.26, 0.34, -0.22)
    if min(d1, d2) <= 0.105:
        return (255, 255, 255, 255)

    # X Blue badge fill (#1d9bf0) with subtle shading
    shade = max(0.88, min(1.06, 1.0 - 0.12 * (nx + ny)))
    return (
        min(255, int(29 * shade)),
        min(255, int(155 * shade)),
        min(255, int(240 * shade)),
        255,
    )


def render_size(size, out_path):
    ss = 4  # 4x4 supersampling for smooth edges
    buf = bytearray(size * size * 4)
    idx = 0
    for y in range(size):
        for x in range(size):
            ar = ag = ab = aa = 0.0
            for sy in range(ss):
                ny = ((y + (sy + 0.5) / ss) / size) * 2.0 - 1.0
                for sx in range(ss):
                    nx = ((x + (sx + 0.5) / ss) / size) * 2.0 - 1.0
                    cr, cg, cb, ca = sample_icon(nx, ny)
                    alpha = ca / 255.0
                    ar += cr * alpha
                    ag += cg * alpha
                    ab += cb * alpha
                    aa += alpha
            total = ss * ss
            final_a = aa / total
            if final_a > 0:
                buf[idx] = min(255, int(round(ar / aa)))
                buf[idx + 1] = min(255, int(round(ag / aa)))
                buf[idx + 2] = min(255, int(round(ab / aa)))
                buf[idx + 3] = min(255, int(round(final_a * 255)))
            idx += 4
    write_png(out_path, size, size, buf)


if __name__ == "__main__":
    base = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")
    for s in (16, 32, 48, 128):
        render_size(s, os.path.join(base, f"icon{s}.png"))
    print("Generated icons successfully.")
