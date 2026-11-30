# Halsey handwriting font

Turns your handwriting into a real font (`.otf` for design apps and `.woff2` for the game). Your own handwriting belongs to you, so there are no license limits on shipping it.

## How it works

1. **Template.** `template.pdf` has 6 pages and 170 boxes:
   - lowercase letters three times each
   - capitals and digits twice each
   - common punctuation once each

   Each box has guide lines. Write on the solid blue baseline, keep small letters to the dotted line, and take capitals and tall letters to the top line.
2. **Write.** Open the PDF on the Kobo and fill one character per box with the stylus. Use a black pen at medium width. Write the repeats naturally rather than copying the first one. The differences are what make the font feel handwritten.
3. **Export.** Export the PDF *with your handwritten notes*. Kobo offers three routes:
   - **Google Drive (easiest for us).** Link Google Drive on the Kobo (Settings, then Google Drive; firmware 4.37 or newer, on Sage, Elipsa, Elipsa 2E and Libra Colour). Export the PDF there, and tell Claude the file name. Claude can read it through the Google Drive connector.
   - **Dropbox.** Export it there, then move the file into Google Drive, or upload it to the GitHub repo.
   - **USB cable.** Connect the Kobo to a computer and copy the exported PDF from the `KOBOeReader` drive (exported notebooks are in `Exported Notebooks`). Then upload it to Google Drive or to this repo on github.com (**Add file**, then **Upload files**, into `tools/handwriting-font/input/`).
4. **Build.** Claude runs:

   ```
   python3 build_font.py input/filled.pdf --name "Halsey Hand" --out dist
   ```

   It writes the font, a `specimen.png` and a `report.txt` that lists any empty or oversized boxes, so you can redo just those.

The builder also accepts a folder of page images or a `.zip`, which is how some Kobo cloud exports arrive. The black corner squares let it line pages up even when an export is scaled or cropped.

## Your existing notes

Free-form notebook pages are great reference for slant, size, connections and the letters you actually write. Slicing individual letters out of running notes is unreliable, though, so the template is what builds the font. Send a few pages of real notes as well; they help decide which of your variants feel most like you, and whether a connected (cursive) version is worth making.

## Files

| File | What it does |
|---|---|
| `template.pdf` | The page to write on (made by `make_template.py`) |
| `layout.py` | Box positions shared by the template and the builder |
| `build_font.py` | Reads a filled template and builds the font |
| `fake_fill.py` | Test helper that fills the template with a stand-in font |

Requirements: `pip install fonttools brotli potracer pymupdf reportlab pillow numpy`

## Building from existing notes (no template)

`from_notes.py` builds a font straight from notebook pages. This is how the first **Halsey Hand** was made, from the Tasks notebooks.

1. `python3 from_notes.py extract Tasks.pdf May.zip --work /tmp/hw` finds every separate pen mark and estimates its line's baseline and x-height. It writes `samples.pkl` and group sheets.
2. Pick examples. `notes-picks.json` maps each character to sample ids chosen by eye from numbered galleries of single-letter marks. Joined cursive letters are skipped; printed letters and capitals are plentiful.
3. `python3 from_notes.py build --work /tmp/hw --picks notes-picks.json --out dist` builds the font:
   - Each mark is thinned to its center line and redrawn with one even pen (`PEN_UNITS`), so thin gray-pen letters and bold ones match.
   - Each letter is sized by type (x-height, ascender, descender, capital) rather than the noisy guessed baseline.
   - Up to three variants per letter cycle through contextual alternates.
   - Missing punctuation (. , - ' " ; = * # %) is drawn with the same pen.

Still missing: &, @, $. K and Q are stand-ins (k and O). A filled template would replace the rough letters.

The current font is in `art/fonts/`.

## Building from written-out alphabets (Nov 30)

The current **Halsey Hand** comes from the alphabet pages in *Sketches for Halsey, NE* (pages 7 and 11): capitals and lowercase written in order, two or three times each.

1. `alphabets/segment.py` renders each page, finds the pen marks, sorts them into the written rows and joins the strokes of one letter (E, k, i). Each row's letters are labelled by position, so no picking by eye.
2. `alphabets/cut.py` keeps every row whose letter count matches what was written. Rows where two letters touch (f and g) or one letter came apart (D) are skipped, since every letter has another copy. It writes `samples.pkl` and `picks.json`.
3. `from_alphabet.py` builds the font. Letters are sized by type and redrawn with one even pen, up to three variants each. Digits and punctuation, which the alphabets don't have, are redrawn from the earlier notes font (`art/fonts/HalseyHand-notes.*`) with the same pen.

Real K and Q now. The lowercase a is written the way the owner writes it, close to a u.
