# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Interactive music production + visualization tool combining Strudel.js (TidalCycles-inspired live coding engine), p5-style canvas visuals, and stem-based audio sequencing. Users load multi-stem audio (drums, bass, vocals, other), create patterns via a step sequencer, and see reactive neon/glitch visuals driven by frequency analysis.

## Commands

```bash
npm run dev        # Vite dev server (default :5173, use --port to change)
npm run build      # Production build → dist/
npm run preview    # Preview production build
```

Stem extraction (requires `.venv` with demucs, plus yt-dlp and ffmpeg):
```bash
source .venv/bin/activate
./extract-stems.sh "<youtube-url>" <song-id> [loop-seconds]
# Outputs to public/stems/<song-id>/
```

The `.venv` uses Python 3.11 (PyTorch/demucs don't support 3.14).

## Architecture

**Data flow:** `main.js` orchestrates everything → `stem-library.js` defines songs → `music.js` registers samples with Strudel and evaluates patterns → `sequencer.js` manages step state and generates Strudel code → `visuals.js` reads FFT data from Strudel's analyser → `loop-view.js` renders ASCII art + syntax-highlighted code view.

### Module responsibilities

- **main.js** — Entry point. Initializes all modules, wires up UI events (play/stop, song selector, panel toggles, sliders). Song switching stops playback → swaps stems → resets sequencer → optionally resumes.
- **music.js** — Strudel.js wrapper. `initMusic()` loads global sample banks + current song stems. `buildCode()` assembles a `stack(...)` pattern from sequencer rows. `evaluate()` sends code to Strudel. `params.speed` controls `setcps()`.
- **sequencer.js** — 16-step sequencer. Each row = `{ name, sound, steps[], loopAt, gain }`. `buildSequencerCode()` converts active steps to Strudel `.struct()` patterns. Supports click-to-toggle and drag-to-paint.
- **stem-library.js** — Song registry. Each song has `id`, `stemPath`, `stems[]` (with `sampleKey` for Strudel registration), and optional `extras[]` (built-in samples). `buildSamplesConfig()` maps sample keys to file paths for `samples()`.
- **visuals.js** — Canvas 2D rendering at 60fps. Reads `getAnalyzerData('frequency', 1)` from Strudel's analyser. Extracts bass/mid/high energy bands. Draws glowing lines, frequency bars, grid flashes, scan lines, pixel displacement.
- **loop-view.js** — Code display panel. Renders sequencer state as Unicode box-drawing ASCII art plus syntax-highlighted Strudel code.

### Key Strudel integration pattern

```javascript
// Register samples: samples(config, baseUrl)
await samples({ wdrums: ['stems/waves/drums1.mp3', ...] }, window.location.origin + '/');

// Generated pattern from sequencer:
stack(
  s("wdrums:0*16").struct("1 ~ 1 ~ ...").loopAt(4).gain(0.50),
  // ...more stems
).punchcard().analyze(1)   // .analyze(1) feeds FFT to visuals
```

### Adding a new song

1. Extract stems: `./extract-stems.sh "<url>" <song-id>`
2. Add entry to `library` array in `stem-library.js` with unique `sampleKey` values per stem
3. Song selector UI auto-renders from the library array

### Stem file layout

```
public/stems/<song-id>/
  drums1.mp3 ... drums4.mp3
  bass1.mp3  ... bass4.mp3
  other1.mp3 ... other4.mp3
  vocals1.mp3... vocals4.mp3
```

Audio files are gitignored (`public/stems/**/*.{mp3,wav,flac,ogg}`).
