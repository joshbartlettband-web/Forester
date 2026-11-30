"""Build Halsey Hand from written-out alphabets (no template), keeping digits and punctuation from an older build.

    python3 from_alphabet.py --work WORK --picks WORK/picks.json --keep ../../art/fonts/HalseyHand.otf --out dist

WORK/samples.pkl holds the letters, cut from alphabet pages written in order (A to Z, a to z) and labelled by
position; rows where two letters touch or one letter came apart are skipped, since every letter was written
two or three times. Characters the alphabets don't have (digits, punctuation) are drawn from the --keep font
and redrawn with the same even pen, so the whole font matches.
"""
import argparse, json, os, pickle, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
import from_notes
from from_notes import unpack, PEN_UNITS, BOXES

def kept(font_path, chars, have):
    from fontTools.ttLib import TTFont
    cmap = TTFont(font_path).getBestCmap()
    f = ImageFont.truetype(font_path, 400)
    out = []
    for ch in chars:
        if ch in have or ord(ch) not in cmap: continue
        im = Image.new('L', (700, 700), 0); ImageDraw.Draw(im).text((150, 480), ch, font=f, fill=255, anchor='ls')
        m = np.asarray(im) > 128
        if not m.any(): continue
        ys, xs = np.nonzero(m); m = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        out.append((ch, m, 480 - ys.min(), 1000 / 400))
    return out

def build(work, picks, keep, out_dir, family, specimen):
    from build_font import make_font
    from skimage.morphology import disk, skeletonize
    samples = pickle.load(open(os.path.join(work, 'samples.pkl'), 'rb'))
    chosen = {ch: [samples[i] for i in ids] for ch, ids in json.load(open(picks)).items()}
    items = []
    def add(ch, v, mask, base_row, upp):
        sk = skeletonize(ndimage.binary_closing(mask, iterations=1))
        r = max(1, int(round(PEN_UNITS / 2 / upp))); pad = r + 2
        items.append((ch, v, ndimage.binary_dilation(np.pad(sk, pad), structure=disk(r)), base_row + pad, upp))
    for ch, picks_ in sorted(chosen.items()):
        for v, s in enumerate(picks_[:3]):
            m = unpack(s); rows = np.nonzero(m.any(1))[0]
            bot, top = BOXES.get(ch) or BOXES['CAP']
            upp = (top - bot) / max(1, rows.max() - rows.min())
            add(ch, v, m, rows.max() + bot / upp, upp)
    for ch, m, base_row, upp in kept(keep, "0123456789.,:;!?'\"-()/&#%*+=", set(chosen)):
        add(ch, 0, m, base_row, upp)
    return make_font(items, family, out_dir, specimen, notes=[f'{len(chosen)} letters from the alphabets; digits and punctuation redrawn from {os.path.basename(keep)}'])

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--work', required=True); ap.add_argument('--picks', required=True); ap.add_argument('--keep', required=True)
    ap.add_argument('--out', default='dist'); ap.add_argument('--name', default='Halsey Hand')
    ap.add_argument('--specimen', default='Where the rows end, near Halsey.')
    a = ap.parse_args(); build(a.work, a.picks, a.keep, a.out, a.name, a.specimen)
