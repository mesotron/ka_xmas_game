#!/usr/bin/env python3
"""
Build the lettered scene images for scenes 18-28 from Ellen's raw drawings.

Run from anywhere:
    python xmas_game/tools/letter_scenes.py

Lettering uses Kalam (SIL Open Font License, see xmas_game/fonts/OFL.txt),
which closely matches the lettering on the existing scenes. The game's
in-page text (puzzle boxes, buttons) uses the same bundled font.

Each scene is described in SCENES below: which raw drawing to use, where to
fit it on the 2360x1640 canvas, and which text boxes to letter. Text is
auto-wrapped and shrunk until it fits its box. Edit a box and re-run to adjust.
"""

import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
REPO = os.path.dirname(GAME)
RAW = os.path.join(REPO, "ellen_images")
OUT = os.path.join(GAME, "images")
FONTS = os.path.join(GAME, "fonts")

W, H = 2360, 1640
INK = (0, 0, 0, 255)


# ---------------------------------------------------------------- fonts

def get_font_paths():
    paths = {"400": os.path.join(FONTS, "Kalam-Regular.ttf"),
             "700": os.path.join(FONTS, "Kalam-Bold.ttf")}
    missing = [p for p in paths.values() if not os.path.exists(p)]
    if missing:
        sys.exit(f"Missing font files: {missing}")
    return paths


FONT_PATHS = get_font_paths()
_font_cache = {}


def font(size, bold=False):
    key = (size, bold)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONT_PATHS["700" if bold else "400"], size)
    return _font_cache[key]


# ---------------------------------------------------------------- art

def load_raw(name):
    return Image.open(os.path.join(RAW, name)).convert("RGBA")


def ink_bbox(img, threshold=200):
    """Bounding box of the drawn lines (pixels darker than threshold)."""
    g = img.convert("L").point(lambda v: 255 if v < threshold else 0)
    return g.getbbox()


def fit_art(canvas, img, box):
    """Scale the drawn part of img to fit inside box (keeping aspect), centred."""
    crop = img.crop(ink_bbox(img))
    bx0, by0, bx1, by1 = box
    s = min((bx1 - bx0) / crop.width, (by1 - by0) / crop.height)
    crop = crop.resize((round(crop.width * s), round(crop.height * s)), Image.LANCZOS)
    x = bx0 + ((bx1 - bx0) - crop.width) // 2
    y = by0 + ((by1 - by0) - crop.height) // 2
    canvas.alpha_composite(crop, (x, y))
    return x, y, s


def paste_fit(canvas, img, box):
    """Paste a whole image scaled to fit inside box, centred."""
    bx0, by0, bx1, by1 = box
    s = min((bx1 - bx0) / img.width, (by1 - by0) / img.height)
    im = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    canvas.alpha_composite(im.convert("RGBA"), (bx0 + ((bx1 - bx0) - im.width) // 2,
                                                by0 + ((by1 - by0) - im.height) // 2))


# ---------------------------------------------------------------- lettering

def wrap(words, fnt, max_w):
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if cur and fnt.getlength(trial) > max_w:
            lines.append(cur)
            cur = w
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


def letter(canvas, text, box, size=110, bold=False, align="center", valign="center",
           rotate=0, spacing=1.12, underline=False):
    """Letter text inside box, wrapping and shrinking until it fits.
    A '|' in text forces a line break."""
    bx0, by0, bx1, by1 = box
    bw, bh = bx1 - bx0, by1 - by0
    paras = [p.split() for p in text.split("|")]
    while True:
        fnt = font(size, bold)
        lines = [l for p in paras for l in wrap(p, fnt, bw)]
        lh = round(size * spacing)
        tw = max(fnt.getlength(l) for l in lines)
        th = lh * len(lines)
        if (tw <= bw and th <= bh) or size <= 30:
            break
        size -= 4

    layer = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    y = {"top": 0, "center": (bh - th) // 2, "bottom": bh - th}[valign]
    for l in lines:
        lw = fnt.getlength(l)
        x = {"left": 0, "center": (bw - lw) / 2, "right": bw - lw}[align]
        d.text((x, y), l, font=fnt, fill=INK)
        if underline:
            uy = y + round(size * 1.05)
            d.line((x, uy, x + lw, uy), fill=INK, width=max(4, size // 18))
        y += lh
    if rotate:
        layer = layer.rotate(rotate, resample=Image.BICUBIC, expand=True)
    cx, cy = (bx0 + bx1) // 2, (by0 + by1) // 2
    canvas.alpha_composite(layer, (cx - layer.width // 2, cy - layer.height // 2))
    return size


def blank():
    return Image.new("RGBA", (W, H), (255, 255, 255, 255))


def save(img, name):
    path = os.path.join(OUT, name)
    img.convert("RGB").save(path, optimize=True)
    print("wrote", os.path.relpath(path, REPO))


def pct(box, canvas_w=W, canvas_h=H):
    x0, y0, x1, y1 = box
    return {"x": round(x0 / canvas_w * 100, 2), "y": round(y0 / canvas_h * 100, 2),
            "w": round((x1 - x0) / canvas_w * 100, 2), "h": round((y1 - y0) / canvas_h * 100, 2)}


# ---------------------------------------------------------------- scenes

def scene_success():
    """18: laptop. The screen shows the top of the Wikipedia page."""
    c = blank()
    art = load_raw("laptop_success.png")
    x, y, s = fit_art(c, art, (520, 420, 1880, 1610))
    # Screen inside the raw drawing, found by measuring the drawing.
    sx0, sy0, sx1, sy1 = SCREEN_RAW
    bb = ink_bbox(art)
    screen = tuple(round(v) for v in (x + (sx0 - bb[0]) * s, y + (sy0 - bb[1]) * s,
                                      x + (sx1 - bb[0]) * s, y + (sy1 - bb[1]) * s))
    Image.MAX_IMAGE_PIXELS = None
    wiki = Image.open(os.path.join(OUT, "protocuneiform_wiki.png")).convert("RGBA")
    sw, sh = screen[2] - screen[0], screen[3] - screen[1]
    shot = wiki.crop((0, 0, wiki.width, round(wiki.width * sh / sw)))
    c.alpha_composite(shot.resize((sw, sh), Image.LANCZOS), screen[:2])
    letter(c, "SUCCESS!!", (40, 40, 900, 420), size=190, bold=True, rotate=12)
    letter(c, "WIKIPEDIA HAS MUCH TO SAY|ABOUT CUNEIFORM", (980, 70, 2320, 360), size=110)
    save(c, "14.png")
    return screen


def scene_coordinates():
    """19: coordinates puzzle background. The Lat/Lon inputs are HTML,
    positioned over the two small boxes (see js/coordinates.js)."""
    c = load_raw("lat_long_blank.png")
    msg = Image.open(os.path.join(OUT, "protocuneiform_message.png")).convert("RGBA")
    paste_fit(c, msg, (BIG_BOX[0] + 90, BIG_BOX[1] + 90, BIG_BOX[2] - 90, BIG_BOX[3] - 90))
    letter(c, "IT'S SOME KIND OF COORDINATES", (60, 60, 1820, 300), size=115)
    letter(c, "BUT WHERE|SHOULD|WE DIG?", (1850, 360, 2330, 1080), size=115)
    letter(c, "LAT:", (1100, LAT_BOX[1], LAT_BOX[0] - 70, LAT_BOX[3]), size=110, align="right")
    letter(c, "LON:", (1100, LON_BOX[1], LON_BOX[0] - 70, LON_BOX[3]), size=110, align="right")
    save(c, "coordinates_puzzle.png")


def scene_to_the_star():
    """20: running off with the shovel."""
    c = blank()
    art = load_raw("to_the_star.png")
    art = art.point(lambda v: 255 if v > 225 else v)   # the scan's paper is slightly grey
    fit_art(c, art, (1000, 160, 2280, 1580))
    letter(c, "TO THE|STAR!!", (60, 120, 1000, 1000), size=230, bold=True, rotate=8)
    save(c, "15.png")


def scene_keepsake():
    """21: digging up the star."""
    c = blank()
    fit_art(c, load_raw("dig_up_star.png"), (160, 660, 2200, 1600))
    letter(c, "THE", (600, 40, 1760, 170), size=110)
    letter(c, "KEEPSAKE", (600, 160, 1760, 330), size=170, bold=True)
    letter(c, "OF THE", (600, 330, 1760, 450), size=110)
    letter(c, "HOMESTEAD", (600, 440, 1760, 620), size=170, bold=True)
    save(c, "16.png")


def scene_so_beautiful():
    """22: the star."""
    c = blank()
    fit_art(c, load_raw("star_so_beautiful.png"), (120, 200, 1500, 1580))
    letter(c, "IT'S SO|BEAUTIFUL", (1500, 380, 2320, 1000), size=130)
    save(c, "17.png")


def scene_etsy():
    """23: Uriel on the Ouija board."""
    c = blank()
    fit_art(c, load_raw("top-down_ouija.png"), (120, 420, 1480, 1610))
    letter(c, "NOW WE CAN LIST IT ON ETSY", (60, 80, 2320, 340), size=125, align="left")
    letter(c, "I'LL HAVE URIEL WRITE A DESCRIPTION FOR THE LISTING",
           (1560, 420, 2320, 1250), size=105)
    save(c, "18.png")


def scene_two_weeks():
    """24: title card."""
    c = blank()
    letter(c, "TWO WEEKS LATER...", (200, 480, 2160, 1100), size=200, rotate=4)
    save(c, "19.png")


def scene_hoop_house():
    """25: the finished hoop house."""
    c = blank()
    fit_art(c, load_raw("hoophouse_interior.png"), (60, 560, 2300, 1640))
    letter(c, "THE HOOP HOUSE IS COMPLETE!", (60, 40, 2300, 260), size=150, bold=True)
    letter(c, "NOW WE JUST NEED ANCHORS SO IT WON'T BLOW AWAY IN THE WIND",
           (60, 270, 2300, 530), size=100)
    save(c, "20.png")


def regulation_text():
    """The anchor regulation as the puzzle shows it (index.html, #anc-reg),
    as (kind, text) pairs, so the page in the drawing never drifts from it."""
    import html, re
    page = open(os.path.join(GAME, "index.html"), encoding="utf-8").read()
    start = page.index('id="anc-reg"')
    block = page[start:page.index("</div>\n", page.index("</p>", page.index('data-clause="h"')))]
    out = [("title", html.unescape(re.search(r"<h2>(.*?)</h2>", block).group(1)))]
    for m in re.finditer(r'<p class="pre">(.*?)</p>|<p data-clause="\w">\((\w)\) <b>(.*?)</b> (.*?)</p>', block, re.S):
        if m.group(1):
            out.append(("pre", html.unescape(m.group(1))))
        else:
            out.append(("clause", (m.group(2), html.unescape(m.group(3)), html.unescape(m.group(4)))))
    return out


def perspective_coeffs(dst, src):
    """PIL PERSPECTIVE coefficients mapping output points dst to input points src."""
    import numpy as np
    rows, rhs = [], []
    for (x, y), (u, v) in zip(dst, src):
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); rhs.append(u)
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y]); rhs.append(v)
    return list(np.linalg.solve(np.array(rows, float), np.array(rhs, float)))


def regulation_page(canvas, quad, page_w=1100, page_h=1000, margin=60):
    """Type the regulation on a flat page and lay it onto the drawn page.
    quad: the page's corners in the drawing, clockwise from top left."""
    mono = os.path.join("/usr/share/fonts/truetype/liberation", "LiberationMono-Regular.ttf")
    mono_b = os.path.join("/usr/share/fonts/truetype/liberation", "LiberationMono-Bold.ttf")
    if not os.path.exists(mono):
        sys.exit("Missing Liberation Mono (apt-get install fonts-liberation)")
    size = 27
    reg, bold = ImageFont.truetype(mono, size), ImageFont.truetype(mono_b, size)
    head = ImageFont.truetype(mono_b, size + 5)
    page = Image.new("L", (page_w, page_h), 0)       # ink as alpha
    d = ImageDraw.Draw(page)
    max_w = page_w - 2 * margin
    lh = int(size * 1.35)
    y = margin

    def para(runs, indent=0):
        """runs: [(text, font)]; wrap word by word across runs."""
        nonlocal y
        x = margin + indent
        for text, f in runs:
            for word in text.split(" "):
                if not word:
                    continue
                w = d.textlength(word + " ", font=f)
                if x + d.textlength(word, font=f) > margin + max_w:
                    x, y = margin + indent, y + lh
                d.text((x, y), word, font=f, fill=235)
                if f is bold:   # underline clause titles, as on the clipboard
                    d.line((x, y + size + 2, x + d.textlength(word, font=f), y + size + 2), fill=235, width=2)
                x += w
        y += lh + int(size * 0.5)

    for kind, val in regulation_text():
        if kind == "title":
            for line in wrap(val.upper().split(), head, max_w):
                tw = d.textlength(line, font=head)
                d.text(((page_w - tw) / 2, y), line, font=head, fill=235)
                y += int(lh * 1.1)
            y += int(size * 0.6)
        elif kind == "pre":
            para([(val, reg)])
        else:
            letter_, title, body = val
            para([(f"({letter_})", reg), (title, bold), (body, reg)])
        if y > page_h:
            break

    src = [(0, 0), (page_w, 0), (page_w, page_h), (0, page_h)]
    coeffs = perspective_coeffs(quad, src)
    ink = page.transform(canvas.size, Image.PERSPECTIVE, coeffs, Image.BICUBIC)
    canvas.paste(Image.new("RGBA", canvas.size, (25, 25, 25, 255)), (0, 0), ink)


def scene_inspector():
    """26: the inspector, with the regulation typed on the pad in front of him."""
    c = load_raw("inspector_wait_a_minute.png")
    letter(c, "NOT SO|FAST", (190, 200, 900, 640), size=190, bold=True)
    letter(c, "NEW JERSEY HAS NEW REGULATIONS THIS YEAR FOR HOOP HOUSE ANCHORS",
           (1560, 960, 2320, 1560), size=105)
    # The front page of the pad on the desk, inside its drawn edges. Its
    # bottom runs off the picture, so only the top of the regulation shows.
    regulation_page(c, [(165, 1150), (1195, 815), (1700, 2120), (540, 2300)])
    save(c, "21.png")


def scene_last_time():
    """Part 2's opening card (part2.html), before the recap of part 1."""
    c = blank()
    letter(c, "LAST TIME...", (300, 500, 2060, 1140), size=230, bold=True, rotate=4)
    save(c, "last_time.png")


def scene_congrats():
    """28: the inspector, after the anchor puzzle is passed."""
    c = load_raw("congrats_i_knew_you_could_do_it.png")
    letter(c, "I KNEW|YOU COULD|DO IT", (1360, 420, 2220, 1120), size=170, bold=True)
    save(c, "22.png")


def inspector_face():
    """The yelling inspector's face, without the speech bubble, shown when an
    anchor inspection fails (see js/anchors.js)."""
    c = load_raw("inspector_wait_a_minute.png")
    d = ImageDraw.Draw(c)
    paper = c.getpixel((2300, 20))                                   # the drawing's paper colour
    d.rectangle((1000, 300, 1080, 440), fill=paper)                  # tip of the speech bubble
    d.rectangle((1080, 355, 1092, 392), fill=paper)
    d.rectangle((1790, 470, 1960, 700), fill=paper)                  # edge of the hand
    face = c.crop((1040, 0, 1900, 560))
    face.thumbnail((520, 520), Image.LANCZOS)
    path = os.path.join(OUT, "inspector_yelling.png")
    face.convert("RGB").save(path, optimize=True)
    print("wrote", os.path.relpath(path, REPO))


# Measured positions in the raw drawings (pixels on the 2360x1640 canvas).
SCREEN_RAW = (0, 0, 0, 0)   # laptop_success.png screen, set by measure()
BIG_BOX = (0, 0, 0, 0)      # lat_long_blank.png large box
LAT_BOX = (0, 0, 0, 0)      # lat_long_blank.png upper small box
LON_BOX = (0, 0, 0, 0)      # lat_long_blank.png lower small box


def find_rects(img):
    """Find enclosed white regions (the boxes) in a line drawing.
    Returns bounding boxes of white areas not connected to the canvas edge,
    largest first."""
    g = img.convert("L").point(lambda v: 255 if v > 200 else 0)
    small = g.resize((g.width // 4, g.height // 4), Image.NEAREST)
    w, h = small.size
    px = small.load()
    seen = bytearray(w * h)
    regions = []
    for sy in range(h):
        for sx in range(w):
            if px[sx, sy] != 255 or seen[sy * w + sx]:
                continue
            stack = [(sx, sy)]
            seen[sy * w + sx] = 1
            x0 = x1 = sx
            y0 = y1 = sy
            n = 0
            edge = False
            while stack:
                x, y = stack.pop()
                n += 1
                x0, x1, y0, y1 = min(x0, x), max(x1, x), min(y0, y), max(y1, y)
                if x in (0, w - 1) or y in (0, h - 1):
                    edge = True
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny] == 255:
                        seen[ny * w + nx] = 1
                        stack.append((nx, ny))
            if not edge and n > 400:
                regions.append((n, (x0 * 4, y0 * 4, x1 * 4 + 4, y1 * 4 + 4)))
    regions.sort(reverse=True)
    return [r for _, r in regions]


def measure():
    global SCREEN_RAW, BIG_BOX, LAT_BOX, LON_BOX
    SCREEN_RAW = find_rects(load_raw("laptop_success.png"))[0]
    rects = find_rects(load_raw("lat_long_blank.png"))
    BIG_BOX = rects[0]
    LAT_BOX = rects[1]
    # The lower box's outline has a gap, so it isn't detected as enclosed;
    # it sits directly below the upper one and is the same size.
    x0, y0, x1, y1 = LAT_BOX
    LON_BOX = (x0, y1 + 12, x1, y1 + 12 + (y1 - y0))


if __name__ == "__main__":
    measure()
    screen = scene_success()
    scene_coordinates()
    scene_to_the_star()
    scene_keepsake()
    scene_so_beautiful()
    scene_etsy()
    scene_two_weeks()
    scene_hoop_house()
    scene_inspector()
    scene_congrats()
    scene_last_time()
    inspector_face()
    print("laptop screen (percent of scene):", pct(screen))
    print("lat input (percent):", pct(LAT_BOX))
    print("lon input (percent):", pct(LON_BOX))
