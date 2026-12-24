"""Adds Khmer letters to the fonts that stand in for Arial, Times, Calibri, Cambria and Courier.

LibreOffice loses parts of Khmer syllables when it has to borrow them from a second font, which it does
whenever a document uses one of those fonts. With the letters inside the font itself, nothing is borrowed.
Usage: add_khmer.py <fonts folder> <output folder>
"""

import sys
from pathlib import Path

from fontTools.merge import Merger, Options
from fontTools.subset import Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

FAMILIES = ("LiberationSans", "LiberationSerif", "LiberationMono", "Carlito", "Caladea")
STYLES = ("Regular", "Bold", "Italic", "BoldItalic")
KHMER = [*range(0x1780, 0x1800), *range(0x19E0, 0x1A00), 0x25CC]
LINE_HEIGHT = {
    "hhea": ("ascent", "descent", "lineGap"),
    "OS/2": ("sTypoAscender", "sTypoDescender", "sTypoLineGap", "usWinAscent", "usWinDescent"),
}

root, out = Path(sys.argv[1]), Path(sys.argv[2])
files = {f.stem: f for f in root.rglob("*.ttf")}
names = [f"{family}-{style}" for family in FAMILIES for style in STYLES] + ["DejaVuSans", "DejaVuSerif", "DejaVuSerif-Bold", "DejaVuSansMono", "DejaVuSansMono-Bold"]
for name in names:
    if name not in files:
        continue
    font = TTFont(files[name])
    serif = "Serif" in name or "Caladea" in name
    khmer = TTFont(files[f"Noto{'Serif' if serif else 'Sans'}Khmer-{'Bold' if 'Bold' in name else 'Regular'}"])
    subsetter = Subsetter()
    subsetter.options.layout_features = ["*"]
    subsetter.options.hinting = False
    subsetter.populate(unicodes=KHMER)
    subsetter.subset(khmer)
    scale_upem(khmer, font["head"].unitsPerEm)
    target = out / files[name].relative_to(root)  # same place, so it replaces the original
    target.parent.mkdir(parents=True, exist_ok=True)
    parts = [target.with_suffix(".1"), target.with_suffix(".2")]
    font.save(parts[0])
    khmer.save(parts[1])
    # Kerning tables and hints of the first font are kept where the merger can; layout tables are joined.
    merged = Merger(Options(drop_tables=["DSIG", "FFTM", "vhea", "vmtx", "MATH", "kern", "PfEd"])).merge([str(p) for p in parts])
    for table, fields in LINE_HEIGHT.items():  # otherwise every line would get as tall as a Khmer one
        for field in fields:
            setattr(merged[table], field, getattr(font[table], field))
    merged["OS/2"].ulUnicodeRange3 |= 1 << (80 - 64)  # says "I contain Khmer"
    merged.save(target)
    for part in parts:
        part.unlink()
    print(name, len(merged.getGlyphOrder()))
