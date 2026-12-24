#!/usr/bin/env python3
"""Generates branded Android launcher icons and splash screens into android-res/.
Run once after changing the palette: python3 tools/generate_android_assets.py
Requires Pillow (PIL)."""
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'android-res')
TEAL = (15, 126, 128)
TEAL_DARK = (11, 107, 109)
BLUE = (46, 91, 223)
GREEN = (67, 176, 60)
INK = (38, 48, 61)
PAPER = (247, 250, 253)


def draw_stickman(d, cx, cy, scale, color, weapon=True, width=6):
    """Hand-drawn style blue stickman warrior."""
    w = max(2, int(width * scale))
    # head
    r = 11 * scale
    d.ellipse([cx - r, cy - 27 * scale - r, cx + r, cy - 27 * scale + r], outline=color, width=w)
    # torso
    d.line([(cx, cy - 16 * scale), (cx, cy + 8 * scale)], fill=color, width=w)
    # legs
    d.line([(cx, cy + 8 * scale), (cx - 11 * scale, cy + 28 * scale)], fill=color, width=w)
    d.line([(cx, cy + 8 * scale), (cx + 11 * scale, cy + 28 * scale)], fill=color, width=w)
    # arms
    d.line([(cx, cy - 10 * scale), (cx - 13 * scale, cy + 2 * scale)], fill=color, width=w)
    d.line([(cx, cy - 10 * scale), (cx + 13 * scale, cy - 18 * scale)], fill=color, width=w)
    if weapon:
        # club / sword raised
        d.line([(cx + 13 * scale, cy - 18 * scale), (cx + 24 * scale, cy - 38 * scale)], fill=color, width=w)
        d.ellipse([cx + 19 * scale, cy - 45 * scale, cx + 30 * scale, cy - 34 * scale], fill=color)


def grid(d, w, h, step, color):
    for x in range(0, w, step):
        d.line([(x, 0), (x, h)], fill=color, width=1)
    for y in range(0, h, step):
        d.line([(0, y), (w, y)], fill=color, width=1)


def make_icon(size, round_mask=False, foreground_only=False):
    scale = size / 108.0
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if not foreground_only:
        d.rectangle([0, 0, size, size], fill=TEAL)
        grid(d, size, size, max(6, int(10 * scale)), (255, 255, 255, 26))
        # white sketchy ground line
        d.line([(int(10 * scale), int(88 * scale)), (int(98 * scale), int(88 * scale))],
               fill=(255, 255, 255, 150), width=max(2, int(2 * scale)))
    # adaptive icon foreground safe zone is the central 72/108 of the canvas
    s = (size / 72.0) if foreground_only else (size / 108.0) * 1.05
    cx = size / 2 - (4 * s if foreground_only else 2 * s)
    cy = size / 2 + (8 * s if foreground_only else 6 * s)
    # small green rival on the right
    draw_stickman(d, cx + 26 * s, cy - 2 * s, s * 0.62, GREEN, weapon=False, width=5)
    # hero blue stickman (blue on both teal icon and adaptive foreground)
    draw_stickman(d, cx - 6 * s, cy, s, BLUE, weapon=True, width=6)
    if round_mask:
        mask = Image.new('L', (size, size), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, size - 1, size - 1], fill=255)
        im.putalpha(mask)
    return im


def make_splash(w, h):
    im = Image.new('RGB', (w, h), TEAL)
    d = ImageDraw.Draw(im)
    step = max(16, int(min(w, h) / 24))
    grid(d, w, h, step, (255, 255, 255, 28))
    s = min(w, h) / 360.0
    cx, cy = w / 2, h * 0.46
    draw_stickman(d, cx - 18 * s, cy + 14 * s, 1.5 * s, PAPER, weapon=True, width=5)
    draw_stickman(d, cx + 42 * s, cy + 12 * s, 1.1 * s, GREEN, weapon=False, width=4)
    d.rectangle([0, int(h * 0.80), w, h], fill=TEAL_DARK)
    return im


DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
SPLASH_SIZES = {
    'port-mdpi': (320, 480), 'port-hdpi': (480, 800), 'port-xhdpi': (720, 1280),
    'port-xxhdpi': (960, 1600), 'port-xxxhdpi': (1280, 1920),
    'land-mdpi': (480, 320), 'land-hdpi': (800, 480), 'land-xhdpi': (1280, 720),
    'land-xxhdpi': (1600, 960), 'land-xxxhdpi': (1920, 1280),
}

for dpi, size in DENSITIES.items():
    folder = os.path.join(OUT, 'mipmap-' + dpi)
    os.makedirs(folder, exist_ok=True)
    make_icon(size).save(os.path.join(folder, 'ic_launcher.png'))
    make_icon(size, round_mask=True).save(os.path.join(folder, 'ic_launcher_round.png'))
    make_icon(int(size * 2.25), foreground_only=True).save(os.path.join(folder, 'ic_launcher_foreground.png'))

os.makedirs(os.path.join(OUT, 'drawable'), exist_ok=True)
with open(os.path.join(OUT, 'drawable', 'ic_launcher_background.xml'), 'w', encoding='utf-8') as f:
    parts = ['<?xml version="1.0" encoding="utf-8"?>',
             '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
             '    android:width="108dp" android:height="108dp"',
             '    android:viewportWidth="108" android:viewportHeight="108">',
             '  <path android:fillColor="#0F7E80" android:pathData="M0,0h108v108h-108z" />']
    for p in range(9, 108, 9):
        parts.append(f'  <path android:strokeColor="#22FFFFFF" android:strokeWidth="0.8" '
                     f'android:pathData="M{p},0L{p},108 M0,{p}L108,{p}" />')
    parts.append('</vector>')
    f.write('\n'.join(parts) + '\n')
make_splash(480, 320).save(os.path.join(OUT, 'drawable', 'splash.png'))

for name, (w, h) in SPLASH_SIZES.items():
    folder = os.path.join(OUT, 'drawable-' + name)
    os.makedirs(folder, exist_ok=True)
    make_splash(w, h).save(os.path.join(folder, 'splash.png'))

print('Generated branded Android resources in', OUT)
