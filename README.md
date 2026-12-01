# Illustration to Vector

A [Claude Code](https://claude.com/claude-code) skill for designers: hand Claude a **deck, PDF or
screenshot** with illustrations in it, and it gives you back **clean, layered, high-resolution SVGs**
ready for a website — even when the source images are tiny and cut into pieces.



> "These illustrations only live in the deck. Pull them out, rebuild the ones that are cut, and make them vectors so they're sharp on the site."

---

## What it does

| Step | What happens | You get |
|---|---|---|
| 1. Extract | Unzips the PPTX, maps each slide to its images, lists sizes | `media/`, `manifest.json` |
| 2. Reconstruct | Finds illustrations that were cut across neighbouring tiles by matching their edges, moves the stray pieces back to the drawing they belong to, deletes specks | Whole drawings + a stitch report |
| 3. Plates | Splits each drawing into a closed **paper** silhouette, **ink** posterised to a few flat greys, and **accent** snapped to your exact brand tones (gold kept separate) | Three clean images per drawing |
| 4. Trace | Adobe Illustrator traces each plate (one drawing per call, so it never times out) and stacks them as named layers | `paper` / `ink` / `accent` SVG |
| 5. QA | Renders every SVG on light, accent and dark backgrounds with zoomed crops next to the source | A sheet to read before delivering |

Why plates instead of a one-click trace: an automatic colour trace of an engraving invents stray
hues, turns gold into the brand colour, and leaves the white highlights see-through on coloured
backgrounds. Deciding the colours first fixes all three.

## Requirements

- macOS with **Adobe Illustrator** (used for tracing, driven by AppleScript)
- Node 18+ and Google Chrome. No npm packages.

## Install

**As a plugin (recommended):** in Claude Code run

```
/plugin marketplace add nicolleadduci/illustration-to-vector
/plugin install illustration-to-vector@illustration-to-vector
```

**As a personal skill:**

```bash
git clone https://github.com/nicolleadduci/illustration-to-vector.git
cp -R illustration-to-vector/skills/illustration-to-vector ~/.claude/skills/
```

Restart Claude Code. The skill loads when you describe a matching task, or call it with
`/illustration-to-vector`.

## Use it

```
/illustration-to-vector
Source: ./brief/illustration-directions.pptx — slides 1 and 2 only
Brand accent: #F84000, paper #FDF8F3
Deliver: one SVG per illustration into ./illustrations/SVG
```

## Scripts

| Script | Purpose |
|---|---|
| `extract.js` | PPTX → images + slide manifest |
| `stitch.js` | Rebuild illustrations cut across tiles (`--dry` to preview) |
| `plates.js` | Paper / ink / accent plates at 4× |
| `trace.sh` + `trace-one.jsx` | Illustrator trace, one drawing per call |
| `despeck.sh` + `despeck.jsx` | Remove tiny stray shapes, refit the artboard |
| `qa.js` | Contact sheet on light / accent / dark + zoomed crops |

## Limits

Tiny sources cap the detail: from a ~350 px image the finest hatching can't come back, so shading
becomes clean tonal bands. If the original artwork exists, use it. Engraved SVGs are 0.2–1.9 MB each.

## License

MIT
