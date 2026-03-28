# Koto

AI music sequencer. An agent forages for audio, separates it into stems, loads them into a polyrhythmic step sequencer, composes a sparse initial pattern, and continuously mutates it. The machine sounds like it's thinking.

## Architecture

**Frontend** — Vanilla JS + Web Audio API. Custom 16-step sequencer where each of 4 tracks has an independent loop length, creating polyrhythmic drift. No framework; the UI is a grid, a playhead, and a caption.

**Backend** — Express server (Node.js) handles three concerns:
1. **Forage** — searches Freesound for source audio matching a mood brief, downloads the best result
2. **Stems** — separates audio into 4 stems via Demucs (falls back to FFmpeg EQ filtering, then raw duplication)
3. **Compose** — calls Claude Sonnet to generate/mutate sequencer patterns as structured JSON

**Audio pipeline** — Freesound preview MP3 → Demucs 4-stem separation → each stem sliced into 16 equal chunks → Web Audio `BufferSourceNode` per step with per-step rate, velocity, and per-track reverb routing.

**Agent loop** — Claude Sonnet receives the full sequencer state every 4 bars (64 steps) and returns a mutation (max 3 changes). Each response includes a one-sentence reasoning trace displayed beneath the grid.

### Why these choices

- **Vanilla JS** over a framework: the UI is 4 rows of squares. No state management needed.
- **Express backend** over client-only: Freesound API keys shouldn't live in the browser, Demucs requires Python, and Anthropic API calls need a server.
- **Synthetic impulse responses** over sampled IRs: generates reverb at runtime, zero assets to ship.
- **Freesound previews** (128kbps MP3) over full downloads: no OAuth2 flow needed, quality is sufficient for the prototype.

## Setup

```bash
cp .env.example .env
# Edit .env with your API keys

npm install
npm run dev
```

Opens Vite on :5173 (proxies /api to Express on :3333).

### Stem separation options

**Best quality** — Demucs (requires Python 3.11 venv):
```bash
python3.11 -m venv .venv
source .venv/bin/activate
pip install demucs
```

**Fallback** — FFmpeg EQ filtering (crude but functional):
```bash
brew install ffmpeg  # or apt install ffmpeg
```

**Last resort** — if neither is available, the source audio is duplicated across all 4 tracks. The sequencer still works; you just don't get real separation.

## Required env vars

| Variable | Source |
|---|---|
| `FREESOUND_API_KEY` | [freesound.org/apiv2/apply](https://freesound.org/apiv2/apply/) |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com/) |

## Known rough edges

- Freesound previews cap at 128kbps — Demucs quality ceiling is limited by source quality
- Agent occasionally returns slightly malformed JSON; basic cleanup in place but can fail on edge cases
- No manual grid editing — this is an observer experience, the agent drives everything
- Reverb is synthetic noise decay, not sampled impulse responses
- First forage takes 30–60s with Demucs, ~5s with FFmpeg fallback
- Step velocity maps to opacity in the grid — very soft hits (0.3) are barely visible by design
