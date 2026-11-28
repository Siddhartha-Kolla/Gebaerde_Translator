"""
Builds the SignBridge brand assets from the two logo files (SVGs that wrap a PNG).

    python scripts/brand/make-brand-assets.py <icon.svg> <wordmark.svg>

Needs: numpy, opencv-python-headless, potracer (pip install numpy opencv-python-headless potracer).

What it does:
  1. Reads the PNG inside each SVG and upscales it 4x.
  2. Sorts every pixel to the nearest of the three logo colours (dark green, amber, white or paper) and smooths
     the edges, so the shapes become clean and sharp. JPEG-like noise and the soft edges disappear.
  3. Removes the background around the icon.
  4. Traces the shapes to real vector paths (potrace), written as SVG masters into assets/brand/.
  5. Renders the PNGs the app needs into assets/images/: app icon, Android icon layers, splash, logo parts
     for the launch animation and the wordmark in a light and a dark version.

Run it again after a new logo arrives. Nothing else has to be edited by hand.
"""
import base64
import os
import re
import sys

import cv2
import numpy as np
import potrace

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
IMAGES = os.path.join(ROOT, "assets", "images")
BRAND = os.path.join(ROOT, "assets", "brand")

GREEN = (4, 50, 49)  # #043231
AMBER = (251, 173, 16)  # #FBAD10
WHITE = (250, 251, 251)
INK_DARK_THEME = (232, 238, 235)  # the text colour of the dark theme in the app
SCALE = 4


# ----------------------------------------------------------------------------- reading and cleaning


def read_png(svg_path: str) -> np.ndarray:
    """RGB image from the PNG that is embedded in the SVG."""
    svg = open(svg_path, encoding="utf-8").read()
    match = re.search(r'href="data:image/png;base64,([^"]+)"', svg)
    if not match:
        raise SystemExit(f"{svg_path}: no embedded PNG found")
    data = np.frombuffer(base64.b64decode(match.group(1)), np.uint8)
    return cv2.cvtColor(cv2.imdecode(data, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)


def classify(image: np.ndarray, palette: list[tuple[int, int, int]]) -> list[np.ndarray]:
    """One clean boolean mask per palette colour, at SCALE times the size."""
    up = cv2.resize(image, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    colours = np.array(palette, np.float32)
    distance = np.stack([((up - c) ** 2).sum(-1) for c in colours], axis=-1)
    labels = distance.argmin(-1)

    # Soften every class a little and decide again. This straightens jagged edges.
    sigma = SCALE * 0.6
    scores = np.stack(
        [cv2.GaussianBlur((labels == i).astype(np.float32), (0, 0), sigma) for i in range(len(palette))], axis=-1
    )
    labels = scores.argmax(-1)
    return [remove_specks(labels == i) for i in range(len(palette))]


def remove_specks(mask: np.ndarray, min_area: int = 40 * SCALE * SCALE) -> np.ndarray:
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    keep = np.zeros(mask.shape, bool)
    for i in range(1, count):
        if stats[i, cv2.CC_STAT_AREA] >= min_area:
            keep |= labels == i
    return keep


def split_outside(white: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """White that touches the image border is the background, the rest is part of the logo."""
    count, labels, _, _ = cv2.connectedComponentsWithStats(white.astype(np.uint8), connectivity=8)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    outside = np.isin(labels, [b for b in border if b != 0])
    return outside, white & ~outside


# ----------------------------------------------------------------------------- vectors


def trace(mask: np.ndarray) -> str:
    """SVG path data (curves, not pixels) for a mask. Holes work with fill-rule evenodd."""
    bitmap = potrace.Bitmap(mask)
    parts = []
    for curve in bitmap.trace(turdsize=60, alphamax=1.0, opticurve=True, opttolerance=0.4):
        start = curve.start_point
        parts.append(f"M{start.x:.1f} {start.y:.1f}")
        for segment in curve.segments:
            if segment.is_corner:
                parts.append(f"L{segment.c.x:.1f} {segment.c.y:.1f}L{segment.end_point.x:.1f} {segment.end_point.y:.1f}")
            else:
                parts.append(
                    f"C{segment.c1.x:.1f} {segment.c1.y:.1f} {segment.c2.x:.1f} {segment.c2.y:.1f} "
                    f"{segment.end_point.x:.1f} {segment.end_point.y:.1f}"
                )
        parts.append("Z")
    return "".join(parts)


def hexcolour(rgb: tuple[int, int, int]) -> str:
    return "#%02X%02X%02X" % rgb


def write_svg(name: str, width: int, height: int, layers: list[tuple[str, tuple[int, int, int]]], title: str):
    body = "\n".join(f'  <path fill="{hexcolour(c)}" fill-rule="evenodd" d="{d}"/>' for d, c in layers)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-label="{title}">\n'
        f"  <title>{title}</title>\n{body}\n</svg>\n"
    )
    open(os.path.join(BRAND, name), "w", encoding="utf-8").write(svg)


# ----------------------------------------------------------------------------- rendering


def bbox(*masks: np.ndarray, pad: float = 0.02) -> tuple[int, int, int, int]:
    union = np.zeros(masks[0].shape, bool)
    for m in masks:
        union |= m
    ys, xs = np.where(union)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    px, py = int((x1 - x0) * pad), int((y1 - y0) * pad)
    return max(0, x0 - px), min(union.shape[1], x1 + px), max(0, y0 - py), min(union.shape[0], y1 + py)


def alpha_of(mask: np.ndarray, crop: tuple[int, int, int, int], size: tuple[int, int]) -> np.ndarray:
    """Soft alpha (0..1) of the cropped mask at the target size. Shrinking a big mask gives clean antialiasing."""
    x0, x1, y0, y1 = crop
    piece = mask[y0:y1, x0:x1].astype(np.float32)
    return cv2.resize(piece, size, interpolation=cv2.INTER_AREA)


def compose(size: tuple[int, int], layers: list[tuple[np.ndarray, tuple[int, int, int]]]) -> np.ndarray:
    """RGBA image from (alpha, colour) layers, drawn in order."""
    w, h = size
    rgb = np.zeros((h, w, 3), np.float32)
    alpha = np.zeros((h, w), np.float32)
    for a, colour in layers:
        a3 = a[..., None]
        rgb = rgb * (1 - a3) + np.array(colour, np.float32) * a3
        alpha = alpha + a * (1 - alpha)
    return np.dstack([np.clip(rgb, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8)


def save(name: str, rgba: np.ndarray, folder: str = IMAGES, opaque: bool = False):
    if opaque:
        out = cv2.cvtColor(rgba[..., :3], cv2.COLOR_RGB2BGR)
    else:
        out = cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA)
    cv2.imwrite(os.path.join(folder, name), out)
    print(f"  {name}  {out.shape[1]}x{out.shape[0]}")


def centred(layers_alpha: list[np.ndarray], canvas: int, width: int) -> list[np.ndarray]:
    """Place same-sized alpha layers in the middle of a square canvas, `width` pixels wide."""
    h, w = layers_alpha[0].shape
    height = round(width * h / w)
    out = []
    for a in layers_alpha:
        small = cv2.resize(a, (width, height), interpolation=cv2.INTER_AREA)
        sheet = np.zeros((canvas, canvas), np.float32)
        top, left = (canvas - height) // 2, (canvas - width) // 2
        sheet[top : top + height, left : left + width] = small
        out.append(sheet)
    return out


# ----------------------------------------------------------------------------- main


def main(icon_svg: str, wordmark_svg: str):
    os.makedirs(IMAGES, exist_ok=True)
    os.makedirs(BRAND, exist_ok=True)

    # --- icon: green square, white hands, amber arc
    icon = read_png(icon_svg)
    green, white, amber = classify(icon, [GREEN, WHITE, AMBER])
    outside, hands = split_outside(white)
    square = ~outside  # the rounded square without the white corners
    h, w = square.shape
    print(f"icon source {icon.shape[1]}x{icon.shape[0]}, clean masks at {w}x{h}")

    # vector masters
    write_svg(
        "signbridge-icon.svg", w, h, [(trace(square), GREEN), (trace(hands), WHITE), (trace(amber), AMBER)], "SignBridge"
    )
    mark_box = bbox(hands, amber)
    mx0, mx1, my0, my1 = mark_box
    write_svg(
        "signbridge-mark.svg",
        w,
        h,
        [(trace(hands), GREEN), (trace(amber), AMBER)],
        "SignBridge",
    )
    # crop the mark SVG to its content
    mark_svg = open(os.path.join(BRAND, "signbridge-mark.svg"), encoding="utf-8").read()
    mark_svg = mark_svg.replace(f'viewBox="0 0 {w} {h}"', f'viewBox="{mx0} {my0} {mx1 - mx0} {my1 - my0}"')
    open(os.path.join(BRAND, "signbridge-mark.svg"), "w", encoding="utf-8").write(mark_svg)

    print("assets/images:")
    # iOS icon: full square, no transparency. The rounded square is stretched to the canvas and its corners filled.
    sq = bbox(square, pad=0.0)
    sx0, sx1, sy0, sy1 = sq
    full = (sx0, sx1, sy0, sy1)
    size = (1024, 1024)
    flat = np.full((1024, 1024, 3), GREEN, np.uint8)
    icon_rgba = compose(
        size,
        [
            (np.ones((1024, 1024), np.float32), GREEN),
            (alpha_of(hands, full, size), WHITE),
            (alpha_of(amber, full, size), AMBER),
        ],
    )
    save("icon.png", icon_rgba, opaque=True)
    save("favicon.png", cv2.resize(icon_rgba, (196, 196), interpolation=cv2.INTER_AREA), opaque=True)

    # Android adaptive icon: the mark in the safe zone, a flat background, a one-colour version
    mark_h, mark_a = alpha_of(hands, mark_box, (mx1 - mx0, my1 - my0)), alpha_of(amber, mark_box, (mx1 - mx0, my1 - my0))
    diagonal = 640  # fits inside the round mask of adaptive icons
    mw = round(diagonal * (mx1 - mx0) / np.hypot(mx1 - mx0, my1 - my0))
    fg_h, fg_a = centred([mark_h, mark_a], 1024, mw)
    save("android-icon-foreground.png", compose(size, [(fg_h, WHITE), (fg_a, AMBER)]))
    save("android-icon-background.png", compose(size, [(np.ones((1024, 1024), np.float32), GREEN)]), opaque=True)
    save("android-icon-monochrome.png", compose(size, [(np.maximum(fg_h, fg_a), (255, 255, 255))]))

    # splash and in-app mark: hands and arc as separate layers on the same canvas, so the arc can be animated
    out_w = 900
    out_h = round(out_w * (my1 - my0) / (mx1 - mx0))
    mark_size = (out_w, out_h)
    ah, aa = alpha_of(hands, mark_box, mark_size), alpha_of(amber, mark_box, mark_size)
    save("splash-icon.png", compose(mark_size, [(ah, GREEN), (aa, AMBER)]))
    save("splash-icon-dark.png", compose(mark_size, [(ah, INK_DARK_THEME), (aa, AMBER)]))
    save("logo-hands.png", compose(mark_size, [(ah, GREEN)]))
    save("logo-hands-dark.png", compose(mark_size, [(ah, INK_DARK_THEME)]))
    save("logo-arc.png", compose(mark_size, [(aa, AMBER)]))

    # --- wordmark: dark green and amber on paper
    word = read_png(wordmark_svg)
    paper, ink, amber_w = classify(word, [WHITE, GREEN, AMBER])
    ww = ink.shape[1]
    wh = ink.shape[0]
    print(f"wordmark source {word.shape[1]}x{word.shape[0]}, clean masks at {ww}x{wh}")
    write_svg("signbridge-wordmark.svg", ww, wh, [(trace(ink), GREEN), (trace(amber_w), AMBER)], "SignBridge")
    box = bbox(ink, amber_w, pad=0.01)
    bx0, bx1, by0, by1 = box
    out = (2 * 1110 * (bx1 - bx0) // ww, 2 * 270 * (by1 - by0) // wh)  # about twice the original size
    wi, wa = alpha_of(ink, box, out), alpha_of(amber_w, box, out)
    save("wordmark.png", compose(out, [(wi, GREEN), (wa, AMBER)]))
    save("wordmark-dark.png", compose(out, [(wi, INK_DARK_THEME), (wa, AMBER)]))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
