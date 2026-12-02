"""Generate stylized animated video backgrounds using Pillow + NumPy + FFmpeg."""
from __future__ import annotations

import argparse
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ASPECT_DIMS = {
    "9:16": (720, 1280),
    "16:9": (1280, 720),
    "1:1": (1080, 1080),
    "4:5": (864, 1080),
}

STYLE_PALETTES = {
    "cinematic_3d": ((10, 14, 28), (42, 22, 84), (0, 210, 255)),
    "realistic": ((14, 18, 22), (38, 52, 64), (245, 180, 90)),
    "animation": ((24, 12, 46), (110, 32, 130), (60, 255, 160)),
    "documentary": ((14, 14, 16), (48, 42, 34), (220, 175, 95)),
    "educational": ((10, 22, 36), (20, 62, 105), (56, 235, 135)),
}


def build_backdrop(width: int, height: int, style: str, seed: int = 0) -> Image.Image:
    c1, c2, accent = STYLE_PALETTES.get(style, STYLE_PALETTES["cinematic_3d"])
    y = np.linspace(0.0, 1.0, height)[:, None]
    x = np.linspace(0.0, 1.0, width)[None, :]

    # Smooth diagonal gradient base
    mix = np.clip(0.65 * y + 0.35 * x, 0.0, 1.0)
    arr = np.zeros((height, width, 3), dtype=np.float32)
    for ch in range(3):
        arr[:, :, ch] = c1[ch] * (1.0 - mix) + c2[ch] * mix

    img = Image.fromarray(arr.astype(np.uint8), mode="RGB").convert("RGBA")
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    rng_offset = (seed * 73) % 360
    # Draw glowing depth orbs / geometric layers depending on style
    for i in range(6):
        ang = math.radians(rng_offset + i * 58)
        cx = int(width * (0.5 + 0.32 * math.cos(ang)))
        cy = int(height * (0.45 + 0.32 * math.sin(ang * 1.2)))
        rad = int(min(width, height) * (0.18 + 0.06 * (i % 3)))
        alpha = 42 if style != "documentary" else 28
        col = accent if i % 2 == 0 else c2
        draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(col[0], col[1], col[2], alpha))

    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=max(24, min(width, height) // 18)))
    img = Image.alpha_composite(img, overlay)

    if style in ("educational", "cinematic_3d", "animation"):
        grid = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(grid)
        step = max(48, min(width, height) // 12)
        for gx in range(0, width, step):
            gdraw.line([(gx, 0), (gx, height)], fill=(255, 255, 255, 12), width=1)
        for gy in range(0, height, step):
            gdraw.line([(0, gy), (width, gy)], fill=(255, 255, 255, 12), width=1)
        img = Image.alpha_composite(img, grid)

    return img.convert("RGB")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--duration", type=float, required=True)
    ap.add_argument("--aspect", default="9:16")
    ap.add_argument("--style", default="cinematic_3d")
    args = ap.parse_args()

    w, h = ASPECT_DIMS.get(args.aspect, (720, 1280))
    # Render a slightly larger canvas for smooth Ken Burns pan/zoom
    cw, ch = int(w * 1.12), int(h * 1.12)
    bg_path = Path(args.out).with_suffix(".bg.png")
    bg = build_backdrop(cw, ch, args.style, seed=int(args.duration))
    bg.save(bg_path, quality=95)

    fps = 30
    total_frames = max(30, int(math.ceil(args.duration * fps)))
    vf = (
        f"zoompan=z='min(zoom+0.0005,1.12)':"
        f"x='iw/2-(iw/zoom/2)+sin(on/45)*18':"
        f"y='ih/2-(ih/zoom/2)+cos(on/55)*18':"
        f"d={total_frames}:s={w}x{h}:fps={fps},"
        f"format=yuv420p"
    )

    cmd = [
        "ffmpeg",
        "-y",
        "-loop",
        "1",
        "-i",
        str(bg_path),
        "-i",
        args.audio,
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-t",
        f"{args.duration:.2f}",
        "-movflags",
        "+faststart",
        args.out,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        sys.stderr.write(res.stderr)
        return res.returncode
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
