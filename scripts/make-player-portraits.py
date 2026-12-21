"""Generate 96x96 pixel portraits for the 12 human SCUPH'r players.

Roman theme, modern attitude: toga-draped streetwear, gold chains, laurel pins,
hoop earrings, undercuts and sleek buns. Drawn on a 48x48 logical grid and
nearest-scaled 2x to match the hand-made 96x96 cast portraits.

Run: python scripts/make-player-portraits.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'olympus' / 'characters'
OUT.mkdir(parents=True, exist_ok=True)
N, S = 48, 2

# skin (base, shadow)
SKINS = [('#f4cca4', '#d9a97e'), ('#e8b98a', '#c99465'), ('#c98d5f', '#a06b40'),
         ('#8d5a3b', '#6b3f27'), ('#f7d9b8', '#dfb991'), ('#b47a4e', '#8f5a33')]
# hair (base, highlight)
HAIRS = [('#2b1b17', '#4a3026'), ('#5a3423', '#7a4a33'), ('#c98a3b', '#e8b25e'),
         ('#1d1d2b', '#39394f'), ('#8a8fa8', '#b8bcd0'), ('#3b2a2a', '#5c4444'),
         ('#7a4a2b', '#a06b3e'), ('#d9c07a', '#f0e0a8')]

GOLD = '#FFC53D'
GOLD_DARK = '#C58A1C'
IVORY = '#fff1d2'
INK = '#1a1220'
LIP_F = '#c96a6a'
LIP_M = '#9a5a50'

# id, gender, skin, hair, style, beard, laurel, earrings, shades, necklace, hat
CAST = [
    ('cyrus-vale', 'm', 0, 0, 'fade', 'none', True, False, False, True, 'none'),
    ('marcus-ridge', 'm', 1, 1, 'curls', 'none', False, False, False, True, 'headband'),
    ('cleo-litterly', 'f', 2, 3, 'long', 'none', False, True, False, False, 'none'),
    ('bruno-stone', 'm', 3, 0, 'buzz', 'beard', False, False, False, False, 'none'),
    ('titus-ember', 'm', 4, 4, 'fade', 'beard', False, False, True, False, 'none'),
    ('cato-sunbeam', 'm', 0, 2, 'curls', 'none', True, False, False, True, 'none'),
    ('duchess-hops', 'f', 5, 5, 'bun', 'none', False, True, False, False, 'none'),
    ('felix-briar', 'm', 1, 6, 'curls', 'none', False, False, False, False, 'bucket'),
    ('aurelia-dawn', 'f', 4, 7, 'ponytail', 'none', True, True, False, False, 'none'),
    ('julius-quinn', 'm', 2, 3, 'fade', 'mustache', False, False, False, True, 'headphones'),
    ('juno-hearth', 'f', 3, 1, 'long', 'none', False, True, False, False, 'none'),
    ('livia-lark', 'f', 0, 6, 'ponytail', 'none', False, True, False, False, 'none'),
]

PALETTE = {
    'cyrus-vale': ('#FFC53D', '#B51E32'),
    'marcus-ridge': ('#8B5A2B', '#603B91'),
    'cleo-litterly': ('#FF8736', '#603B91'),
    'bruno-stone': ('#FFF1D2', '#2458A6'),
    'titus-ember': ('#c9a46c', '#28633B'),
    'cato-sunbeam': ('#FFC53D', '#B51E32'),
    'duchess-hops': ('#C9A7EB', '#FFC53D'),
    'felix-briar': ('#84F000', '#28633B'),
    'aurelia-dawn': ('#FFF1D2', '#B51E32'),
    'julius-quinn': ('#FF8736', '#603B91'),
    'juno-hearth': ('#B51E32', '#FFC53D'),
    'livia-lark': ('#2458A6', '#84F000'),
}


def shade(color):
    """A cheap darker tone of a hex color."""
    r, g, b = int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16)
    return '#%02x%02x%02x' % (max(0, int(r * .68)), max(0, int(g * .68)), max(0, int(b * .68)))


def render(pid, gender, skin_i, hair_i, style, beard, laurel, earrings, shades, necklace, hat):
    skin, shadow = SKINS[skin_i]
    hair, hair_hi = HAIRS[hair_i]
    outfit, accent = PALETTE[pid]
    outfit_dark = shade(outfit)
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def rect(x0, y0, x1, y1, fill):
        d.rectangle([x0, y0, x1, y1], fill=fill)

    # ---- body: fun Roman-modern fit -----------------------------------
    rect(7, 36, 11, 47, outfit_dark)      # left arm
    rect(36, 36, 40, 47, outfit_dark)     # right arm
    rect(8, 44, 10, 46, skin)             # left hand
    rect(37, 44, 39, 46, skin)            # right hand
    d.polygon([(11, 36), (14, 32), (33, 32), (36, 36), (36, 47), (11, 47)], fill=outfit)
    rect(21, 34, 26, 47, IVORY)           # open shirt
    rect(21, 34, 26, 35, '#e8d8b4')       # collar shade
    d.polygon([(14, 32), (21, 34), (21, 42), (16, 35)], fill=outfit_dark)  # left lapel
    d.polygon([(33, 32), (26, 34), (26, 42), (31, 35)], fill=outfit_dark)  # right lapel
    rect(11, 45, 36, 47, outfit_dark)     # belt
    rect(23, 45, 24, 46, GOLD)            # buckle
    # Roman sash over the modern fit
    d.polygon([(12, 33), (18, 36), (23, 47), (18, 47), (11, 36)], fill=IVORY)
    d.line([(12, 33), (18, 36)], fill=GOLD)
    d.line([(18, 36), (23, 47)], fill='#e8d8b4')
    # shoulder clasp + chain
    rect(30, 33, 32, 35, GOLD)
    rect(31, 34, 31, 34, GOLD_DARK)
    if necklace:
        for x, y in [(22, 37), (23, 38), (24, 39), (25, 39), (26, 38), (27, 37)]:
            d.point((x, y), fill=GOLD)

    # ---- neck ---------------------------------------------------------
    rect(22, 27, 26, 32, skin)
    rect(22, 27, 26, 29, shadow)
    rect(25, 30, 26, 32, shadow)

    # ---- head ---------------------------------------------------------
    rect(17, 10, 30, 21, skin)      # skull
    rect(18, 22, 29, 25, skin)      # cheeks
    rect(20, 26, 27, 26, skin)      # chin
    rect(29, 12, 30, 24, shadow)    # shaded right edge
    rect(20, 25, 27, 25, shadow)    # jaw shade
    d.point((28, 22), fill=shadow)  # cheek contour
    rect(16, 17, 16, 21, skin)      # left ear
    rect(31, 17, 31, 21, shadow)    # right ear
    d.point((16, 19), fill=shadow)
    d.point((31, 19), fill=shadow)

    # ---- face ---------------------------------------------------------
    eye_y = 19
    if shades:
        rect(19, eye_y - 1, 22, eye_y + 1, INK)
        rect(25, eye_y - 1, 28, eye_y + 1, INK)
        rect(23, eye_y, 24, eye_y, INK)
        d.point((20, eye_y - 1), fill='#6b6b8a')
        d.point((26, eye_y - 1), fill='#6b6b8a')
        rect(19, eye_y + 2, 28, eye_y + 2, GOLD_DARK)
    else:
        for ex in (19, 25):
            rect(ex, eye_y, ex + 2, eye_y + 1, IVORY)
            rect(ex + 1, eye_y, ex + 1, eye_y + 1, INK)
            d.point((ex, eye_y), fill=shadow)
        if gender == 'f':
            d.point((18, eye_y), fill=INK)
            d.point((24, eye_y), fill=INK)
            d.point((28, eye_y), fill=INK)
            d.point((29, eye_y), fill=INK)
        d.point((21, eye_y + 2), fill=shadow)  # under-eye
        d.point((27, eye_y + 2), fill=shadow)
    # brows
    brow = hair if not (hair_i >= 4 and gender == 'm') else shadow
    d.line([(19, eye_y - 2), (22, eye_y - 2)], fill=brow)
    d.line([(25, eye_y - 2), (28, eye_y - 2)], fill=brow)
    if gender == 'f':
        d.line([(19, eye_y - 3), (22, eye_y - 3)], fill=brow)
        d.line([(25, eye_y - 3), (28, eye_y - 3)], fill=brow)
    # nose
    rect(23, 21, 24, 22, shadow)
    d.point((24, 22), fill=shadow)
    # lips
    if gender == 'f':
        rect(21, 24, 26, 24, LIP_F)
        rect(22, 25, 25, 25, '#a94f55')
    else:
        rect(22, 24, 25, 24, LIP_M)
    # blush
    if gender == 'f':
        d.point((18, 22), fill='#e08a8a')
        d.point((29, 22), fill='#e08a8a')

    # ---- hair ---------------------------------------------------------
    if style != 'bald':
        rect(17, 7, 30, 9, hair)          # top
        rect(17, 10, 17, 12, hair)        # left sideburn
        rect(30, 10, 30, 12, hair)        # right sideburn
        d.line([(19, 7), (26, 7)], fill=hair_hi)  # highlight
    if style == 'fade':
        rect(18, 6, 29, 7, hair)
        rect(17, 10, 17, 11, hair_hi)
        rect(30, 10, 30, 11, hair_hi)
    if style == 'buzz':
        rect(18, 7, 29, 8, hair)
        rect(17, 10, 17, 10, shadow)
        rect(30, 10, 30, 10, shadow)
    if style == 'curls':
        rect(16, 8, 31, 10, hair)
        for x, y in [(15, 8), (17, 5), (20, 4), (23, 3), (26, 4), (29, 5), (31, 8), (15, 11), (32, 11), (16, 13), (31, 14), (18, 6), (21, 5), (24, 4), (27, 5), (30, 7)]:
            d.ellipse([x, y, x + 2, y + 2], fill=hair)
        d.point((21, 5), fill=hair_hi)
        d.point((26, 5), fill=hair_hi)
        d.point((18, 7), fill=hair_hi)
    if style == 'long':
        rect(14, 10, 17, 30, hair)
        rect(30, 10, 33, 30, hair)
        rect(14, 10, 15, 26, hair_hi)
        rect(32, 10, 33, 24, hair)
        d.point((15, 16), fill=hair_hi)
        d.point((32, 14), fill=hair_hi)
    if style == 'bun':
        d.ellipse([21, 2, 26, 6], fill=hair)
        d.point((23, 3), fill=hair_hi)
        rect(17, 7, 30, 9, hair)
    if style == 'ponytail':
        rect(31, 10, 33, 12, hair)
        rect(32, 12, 34, 22, hair)
        d.point((33, 15), fill=hair_hi)
        rect(17, 7, 30, 9, hair)

    # ---- facial hair --------------------------------------------------
    if beard == 'beard':
        rect(18, 22, 29, 25, hair)
        rect(21, 24, 26, 24, skin)
        rect(22, 24, 25, 24, LIP_M)
        rect(20, 21, 27, 21, hair)
        d.point((19, 24), fill=hair_hi)
        d.point((28, 24), fill=hair_hi)
    if beard == 'mustache':
        rect(21, 23, 26, 23, hair)

    # ---- laurel -------------------------------------------------------
    if laurel:
        for x, y in [(16, 13), (15, 15), (16, 17), (31, 13), (32, 15), (31, 17), (17, 11), (30, 11)]:
            d.point((x, y), fill=GOLD)
            d.point((x + (1 if x < 24 else -1), y + 1), fill=GOLD_DARK)

    # ---- earrings -----------------------------------------------------
    if earrings:
        rect(16, 21, 16, 22, GOLD)
        rect(31, 21, 31, 22, GOLD)

    # ---- fun extras ---------------------------------------------------
    if hat == 'bucket':
        rect(14, 7, 33, 8, '#28633B')
        rect(18, 3, 29, 6, '#28633B')
        d.line([(18, 6), (28, 6)], fill='#365f48')
    if hat == 'headband':
        rect(17, 8, 30, 9, accent)
        d.point((23, 8), fill=GOLD)
    if hat == 'headphones':
        rect(15, 7, 32, 8, INK)
        rect(14, 9, 16, 18, INK)
        rect(31, 9, 33, 18, INK)
        rect(15, 12, 15, 15, GOLD)
        rect(32, 12, 32, 15, GOLD)

    return im.resize((N * S, N * S), Image.NEAREST)


if __name__ == '__main__':
    for row in CAST:
        portrait = render(*row)
        print(row[0], portrait.size)
        portrait.save(OUT / f'{row[0]}.png')
