"""Generate 96x96 pixel portraits for the 12 human SCUPH'r players.

Matches the tiny hand-made pixel portrait style already in
public/assets/olympus/characters (24x24 logical grid, 4x nearest scale).
Run: python scripts/make-player-portraits.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'olympus' / 'characters'
OUT.mkdir(parents=True, exist_ok=True)
N, S = 24, 4

SKINS = [('#f4cca4', '#d9a97e'), ('#e8b98a', '#c99465'), ('#c98d5f', '#a06b40'),
         ('#8d5a3b', '#6b3f27'), ('#f7d9b8', '#dfb991'), ('#b47a4e', '#8f5a33')]
HAIRS = ['#2b1b17', '#5a3423', '#c98a3b', '#1d1d2b', '#8a8fa8', '#3b2a2a', '#7a4a2b', '#d9c07a']

# id, gender, skin, hair, hair_style, beard, laurel
CAST = [
    ('cyrus-vale', 'm', 0, 0, 'short', 'none', True),
    ('marcus-ridge', 'm', 1, 1, 'crop', 'none', False),
    ('cleo-litterly', 'f', 2, 3, 'long', 'none', False),
    ('bruno-stone', 'm', 3, 0, 'short', 'beard', False),
    ('titus-ember', 'm', 4, 4, 'short', 'beard', False),
    ('cato-sunbeam', 'm', 0, 2, 'curly', 'none', True),
    ('duchess-hops', 'f', 5, 5, 'bun', 'none', False),
    ('felix-briar', 'm', 1, 6, 'curly', 'none', False),
    ('aurelia-dawn', 'f', 4, 7, 'ponytail', 'none', True),
    ('julius-quinn', 'm', 2, 3, 'crop', 'mustache', False),
    ('juno-hearth', 'f', 3, 1, 'long', 'none', False),
    ('livia-lark', 'f', 0, 6, 'ponytail', 'none', False),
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

INK = '#1a1220'
IVORY = '#fff1d2'


def render(pid, gender, skin_i, hair_i, style, beard, laurel):
    skin, shadow = SKINS[skin_i]
    hair = HAIRS[hair_i]
    outfit, accent = PALETTE[pid]
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # --- torso / toga -------------------------------------------------
    d.polygon([(2, 24), (3, 17), (7, 14), (16, 14), (20, 17), (21, 24)], fill=outfit)
    d.line([(3, 17), (7, 14)], fill=accent)
    d.line([(20, 17), (16, 14)], fill=accent)
    d.polygon([(10, 14), (12, 18), (14, 14)], fill=IVORY)
    d.line([(10, 14), (12, 18), (14, 14)], fill=accent)

    # --- neck ---------------------------------------------------------
    d.rectangle([11, 10, 13, 14], fill=skin)
    d.rectangle([11, 12, 13, 13], fill=shadow)

    # --- head ---------------------------------------------------------
    d.rectangle([8, 3, 16, 10], fill=skin)
    d.rectangle([7, 5, 7, 7], fill=skin)
    d.rectangle([17, 5, 17, 7], fill=skin)
    d.rectangle([15, 4, 16, 10], fill=shadow)
    d.rectangle([9, 11, 11, 11], fill=skin)

    # --- face ---------------------------------------------------------
    d.point((10, 6), fill=INK)
    d.point((14, 6), fill=INK)
    d.line([(9, 5), (10, 5)], fill=hair)
    d.line([(14, 5), (15, 5)], fill=hair)
    d.point((12, 7), fill=shadow)
    d.line([(11, 9), (12, 9)], fill='#8a4a44')
    if gender == 'f':
        d.point((9, 7), fill='#e08a8a')
        d.point((15, 7), fill='#e08a8a')

    # --- hair ---------------------------------------------------------
    if style != 'bald':
        d.rectangle([8, 2, 16, 2], fill=hair)
        d.rectangle([7, 3, 17, 3], fill=hair)
        d.rectangle([7, 4, 7, 5], fill=hair)
        d.rectangle([17, 4, 17, 5], fill=hair)
    if style in ('short', 'beard'):
        pass
    if style == 'crop':
        d.rectangle([8, 1, 16, 2], fill=hair)
    if style == 'curly':
        for x, y in [(6, 2), (8, 1), (11, 0), (14, 1), (16, 2), (18, 3), (6, 4), (18, 5)]:
            d.rectangle([x, y, x + 1, y + 1], fill=hair)
    if style == 'long':
        d.rectangle([6, 3, 6, 13], fill=hair)
        d.rectangle([18, 3, 18, 13], fill=hair)
        d.rectangle([7, 8, 7, 12], fill=hair)
        d.rectangle([17, 8, 17, 12], fill=hair)
    if style == 'bun':
        d.ellipse([10, 0, 14, 2], fill=hair)
    if style == 'ponytail':
        d.rectangle([18, 4, 19, 10], fill=hair)
        d.rectangle([19, 10, 20, 13], fill=hair)

    # --- facial hair --------------------------------------------------
    if beard == 'beard':
        d.rectangle([9, 9, 15, 11], fill=hair)
        d.rectangle([11, 9, 13, 9], fill=skin)
        d.line([(11, 8), (13, 8)], fill=hair)
    if beard == 'mustache':
        d.line([(11, 8), (13, 8)], fill=hair)

    # --- laurel -------------------------------------------------------
    if laurel:
        gold = '#FFC53D'
        for x, y in [(7, 2), (6, 3), (6, 4), (17, 2), (18, 3), (18, 4)]:
            d.point((x, y), fill=gold)

    return im.resize((N * S, N * S), Image.NEAREST)


for pid, gender, skin, hair, style, beard, laurel in CAST:
    portrait = render(pid, gender, skin, hair, style, beard, laurel)
    portrait.save(OUT / f'{pid}.png')
    print(pid, portrait.size)
