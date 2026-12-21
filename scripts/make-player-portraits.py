"""Generate 96x96 pixel portraits for the 12 human SCUPH'r players.

Roman theme, modern attitude: toga-draped streetwear, gold chains, laurel pins,
hoop earrings, undercuts and sleek buns. Drawn on a 48x48 logical grid and
nearest-scaled 2x to match the hand-made 96x96 cast portraits.

Run: python scripts/make-player-portraits.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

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

    def draw_head():
        if style == 'long':
            rect(13, 10, 34, 31, hair)
            rect(12, 19, 14, 33, hair)
            rect(33, 19, 35, 33, hair)
            rect(13, 14, 14, 21, hair_hi)
        if style == 'ponytail':
            rect(31, 9, 35, 13, accent)
            rect(34, 10, 37, 22, hair)
            rect(35, 13, 38, 26, hair)
            rect(36, 15, 36, 21, hair_hi)
        if style == 'bun':
            d.ellipse([19, 1, 28, 9], fill=hair)
            rect(21, 3, 24, 3, hair_hi)
            rect(19, 6, 28, 6, GOLD)
        rect(20, 25, 27, 32, shadow)
        rect(21, 29, 25, 32, skin)
        rect(16, 10, 31, 24, skin)
        rect(17, 24, 30, 25, skin)
        rect(19, 26, 28, 27, shadow)
        rect(19, 26, 27, 26, skin)
        rect(30, 12, 31, 23, shadow)
        rect(29, 22, 30, 24, shadow)
        rect(14, 17, 15, 21, skin)
        rect(32, 17, 33, 21, shadow)
        rect(15, 19, 15, 20, shadow)
        # A dark upper lash, paired highlights and a raised brow.
        for x in (18, 26):
            rect(x, 17, x+3, 19, IVORY)
            rect(x, 16, x+3, 16, INK)
            rect(x+1, 17, x+2, 19, INK)
            d.point((x+1, 17), fill='#ffffff')
            y = 13 if x == 18 and pid in ('cyrus-vale', 'felix-briar', 'julius-quinn') else 14
            rect(x, y, x+3, y, shade(hair))
            d.point((x-1 if x == 18 else x+4, y+1), fill=shade(hair))
        rect(24, 19, 24, 21, shadow)
        rect(23, 21, 24, 21, shadow)
        if beard == 'beard':
            for x in (16, 30):
                rect(x, 20, x+1, 24, hair)
            rect(17, 23, 30, 26, hair)
            rect(19, 26, 28, 28, hair)
            rect(20, 22, 27, 22, hair)
            rect(21, 23, 26, 24, skin)
            rect(21, 27, 24, 27, hair_hi)
        if beard == 'mustache':
            rect(20, 22, 27, 22, hair)
            rect(19, 23, 20, 23, hair)
            rect(27, 23, 28, 23, hair)
        rect(21, 24, 26, 24, '#542739')
        d.point((27, 23), fill='#542739')
        if pid in ('cyrus-vale', 'cato-sunbeam', 'bruno-stone'):
            rect(21, 23, 26, 23, IVORY)
            d.point((20, 23), fill='#542739')
        rect(15, 9, 32, 11, hair)
        rect(16, 7, 31, 10, hair)
        for x in (15, 31):
            rect(x, 10, x+1, 16, hair)
        if style=='fade':
            rect(17, 5, 29, 8, hair)
            rect(19, 4, 25, 6, hair)
            rect(17, 6, 23, 6, hair_hi)
            rect(25, 7, 29, 7, hair_hi)
            rect(17, 12, 19, 12, hair)
        if style=='buzz':
            rect(17, 8, 29, 8, hair_hi)
            rect(28, 10, 31, 10, shadow)
        if gender == 'f':
            rect(18, 5, 29, 8, hair)
            rect(19, 6, 24, 6, hair_hi)
            rect(17, 11, 20, 12, hair)
            rect(17, 15, 18, 16, INK)
            rect(29, 15, 30, 16, INK)
            rect(22, 25, 25, 25, LIP_F)
            for x in (17, 29):
                rect(x, 21, x+1, 21, LIP_F)
        if earrings:
            for x in (14,32):
                rect(x, 21, x+1, 23, GOLD)
                d.point((x,21),fill=IVORY)
        if style=='curls':
            for x,y in [(14,7),(16,5),(20,4),(23,3),(26,5),(29,7),(19,8),(25,8)]:
                d.ellipse([x,y,x+4,y+4],fill=hair)
                rect(x+1,y+1,x+2,y+1,hair_hi)
        if laurel:
            for x,y in [(14,13),(15,10),(17,8),(20,7)]:
                for left in (x,46-x):
                    rect(left,y,left+1,y+1,GOLD)
                    d.point((left,y+2),fill=GOLD_DARK)
        if shades:
            rect(15, 16, 32, 17, INK)
            for x in (17,25):
                rect(x, 16, x+5, 19, INK)
                rect(x+1, 20, x+4, 20, INK)
                d.line([(x+1,18),(x+3,16)],fill='#83d3eb')
        if hat=='headphones':
            rect(16,4,31,5,INK)
            for x in (13,31):
                rect(x+1,6,x+2,20,INK)
                rect(x,13,x+3,20,INK)
                rect(x+1,14,x+2,18,GOLD)
        if hat=='headband':
            rect(15,9,32,11,accent)
            rect(22,9,25,11,GOLD)
            rect(23,10,24,10,accent)
        if hat=='bucket':
            rect(16,4,31,8,accent)
            rect(15,7,32,10,accent)
            rect(14,9,33,9,outfit)
            rect(12,10,35,11,accent)
            rect(22,6,25,8,GOLD)
    draw_head()
    for x in (8,36):
        rect(x,40,x+3,42,accent)
    # Single logical pixel outline against sky, grass and gold cards.
    silhouette = Image.new('RGBA', im.size, INK)
    silhouette.putalpha(im.getchannel('A').filter(ImageFilter.MaxFilter(3)))
    im = Image.alpha_composite(silhouette, im)

    return im.resize((N * S, N * S), Image.NEAREST)


if __name__ == '__main__':
    for row in CAST:
        portrait = render(*row)
        print(row[0], portrait.size)
        portrait.save(OUT / f'{row[0]}.png')
