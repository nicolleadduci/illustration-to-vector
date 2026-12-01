---
name: illustration-to-vector
description: Turn raster illustrations that only exist inside a deck, PDF or screenshot into clean, editable, high-resolution SVGs. Extracts every image from a PPTX, reconstructs drawings that were cut across neighbouring tiles, removes specks, splits each drawing into three plates (closed paper silhouette, ink posterised to a few flat greys, accent colour snapped to exact brand tones with gold kept separate), traces them in Adobe Illustrator one at a time, exports layered SVGs (paper / ink / accent) and checks them on light, accent and dark backgrounds. Use when someone says "vectorize these illustrations", "make these SVG", "pull the illustrations out of the deck", "make them high res for the website", "reconstruct the cut ones", "trace this engraving", or hands over a PPT/PDF of artwork and wants web-ready vectors.
---

# Illustration to vector

Built from a real job: eight engraved illustrations that only existed as ~350 px images inside a
client deck, needed as crisp vectors for a website. The first auto-trace was rejected ("refine
the SVGs, you're a senior designer"); the method below is what passed.

**The idea:** don't ask Illustrator to guess. Decide the colours first (a few flat greys, exact
accent tones, a separate gold), give it three simple images to trace, and stack the results as
named layers.

## Requirements

- macOS with **Adobe Illustrator** (any recent version) — check `ls /Applications | grep -i illustrator`.
  Without it, stop after step 3 and say so; the plates are still useful to a designer.
- Node 18+ and Google Chrome (for the QA sheet). No npm installs — `scripts/png.js` is a built-in PNG reader/writer.
- Work in a scratch folder. Never write into the client's folders until the user approves the result.

## Steps

### 1. Extract
```bash
node scripts/extract.js deck.pptx work/x        # media + manifest.json (slide, order, size)
```
PDF: render pages (on macOS without poppler, use PDFKit via JXA) and crop. Screenshots/PNGs: use as is.
Look at a contact sheet of everything before going on — decks repeat images across slides; pick
only the slides the user asked for.

### 2. Reconstruct cut illustrations
Decks often place one generated sheet as several cropped tiles, so a dragon's jaw ends up in the
next image and a stray quill sits on the edge of another. Copy the tiles of ONE sheet into a
folder, then:
```bash
node scripts/stitch.js work/st work/tiles/*.png --dry     # read the report first
node scripts/stitch.js work/st work/tiles/*.png           # then for real
```
It scores every pair of edges (right↔left, bottom↔top) by how many opaque pixels line up, keeps each
edge's best partner, and moves the **shallow edge fragments** (components that never go deeper
than `--band` px) to the drawing they continue. A side whose shapes run deep into the drawing is the
owner and gives nothing. It refuses to move more than 12% of a tile, deletes tiny edge specks,
trims to 6 px. **Check a contact sheet of before/after** — a matched edge with no fragments is fine
(the report says "nothing to move").

### 3. Make the plates
```bash
node scripts/plates.js work/st/dragon.png work/plates --accent F84000 --accentMid D63400 --accentDark A02400
node scripts/plates.js work/st/hawk.png   work/plates --close 40     # drawing cropped at the image edge
```
- **paper**: the alpha, closed (distance-based) so the transparent "paper" inside the engraving gets
  a solid backing. `--close 12` for a clean outline; `40` when the drawing is cropped at the edge.
- **ink**: 3×3 median, then snapped to `--greys` (default 22,52,96,140,186,214). This is what makes the
  trace read as deliberate screen-print shading instead of noise.
- **accent**: pixels that are clearly the brand colour, snapped to three exact tones; pixels whose
  g/r > `--goldRatio` (0.5) are warm metal and go to the `--gold` tones instead.
Everything runs at 4× (`--scale`) with a bicubic, premultiplied upscale and a luminance unsharp.

### 4. Trace in Illustrator
```bash
bash scripts/trace.sh work/plates work/svg 253,248,243     # last arg = paper colour
```
One Illustrator call per illustration, each wrapped in `with timeout of 1800 seconds`. Paper is
traced black-and-white and recoloured; ink and accent use limited-colour mode. The three results are
grouped as layers `paper`, `ink`, `accent`, scaled to 50%, artboard fitted, exported with 2-decimal
coordinates and presentation attributes. Takes a few minutes per drawing — run it in the background.

### 5. Clean and check
```bash
bash scripts/despeck.sh work/svg/porcupine.svg work/svg/porcupine.svg   # if a stray shape remains
node scripts/qa.js work/svg work/st work/qa.png F84000 FDF8F3 232323
```
Read `qa.png`: each drawing on paper, accent and dark, plus a zoomed crop of the SVG beside the
source. Fix anything you see, re-run that one drawing, then deliver.

### 6. Deliver
Name files plainly (`Illustration-01-Greyhound.svg`), keep the source PNGs next to them in
`_Source PNG/`, and keep any previous round in `_v1 trace/` rather than overwriting.
Tell the user honestly what the source size limits (see below).

## Gotchas (each one cost a round)

- **See-through paper.** Engravings exported with a transparent background have transparent
  *highlights* too — white fur and shirts vanish on a coloured section. The closed paper layer fixes it.
- **Auto colour trace invents hues.** Straight "full colour" tracing of a grey engraving produced
  greens and purples in the shadows. Posterise first, give exact tones, trace with limited colour.
- **Gold read as orange.** A fountain pen's bands and a hawk's amber eye came out as brand orange.
  Split warm metal by g/r before snapping accent tones.
- **AppleEvent timeout (-1712).** Tracing all drawings in one `do javascript` call times out and
  leaves half-written files. One drawing per call, long timeout.
- **`var name` in ExtendScript** collides with Illustrator's app state — use another variable name.
- **Small sources cap the detail.** From ~350 px images the finest hatching can't come back; shading
  becomes clean tonal bands. Say so, and ask for the original artwork if it exists.
- **File size.** Expect 0.2–1.9 MB per SVG for engraved art. For the web, lazy-load them or export
  lighter versions (fewer greys, lower path fidelity).
- **Light rim on dark backgrounds.** The paper layer extends a hair past the ink; on charcoal it reads
  as a thin light outline. Acceptable as a print-sticker look; reduce `--close` if not wanted.
