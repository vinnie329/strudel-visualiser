import 'dotenv/config';
import express from 'express';
import { spawn } from 'child_process';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Anthropic from '@anthropic-ai/sdk';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());

const FREESOUND_KEY = process.env.FREESOUND_API_KEY;
const anthropic = new Anthropic();

const TMP_DIR = path.join(__dirname, 'tmp', 'forage');
await fs.mkdir(TMP_DIR, { recursive: true });

let currentStemsDir = null;
let currentSource = null;

// ---- Routes ----

app.post('/api/forage', async (req, res) => {
  try {
    const { mood } = req.body;
    if (!mood) return res.status(400).json({ error: 'mood required' });

    // 1. Search Freesound
    console.log(`[forage] searching: "${mood}"`);
    const query = encodeURIComponent(mood);
    const searchUrl = `https://freesound.org/apiv2/search/text/?query=${query}&filter=duration:[10 TO 300]&sort=rating_desc&fields=id,name,previews,duration,avg_rating,description,tags&page_size=5&token=${FREESOUND_KEY}`;

    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) throw new Error(`Freesound search: ${searchRes.status}`);
    const searchData = await searchRes.json();

    if (!searchData.results?.length) {
      return res.status(404).json({ error: 'No sounds found for that mood' });
    }

    const sound = searchData.results[0];
    console.log(`[forage] found: "${sound.name}" (${sound.duration.toFixed(1)}s)`);

    // 2. Download preview
    const previewUrl = sound.previews['preview-hq-mp3'];
    const sourcePath = path.join(TMP_DIR, 'source.mp3');

    const dlRes = await fetch(previewUrl);
    if (!dlRes.ok) throw new Error('Preview download failed');
    await fs.writeFile(sourcePath, Buffer.from(await dlRes.arrayBuffer()));
    console.log('[forage] downloaded');

    // 3. Separate stems
    console.log('[forage] separating stems...');
    const stemsDir = await separateStems(sourcePath);
    currentStemsDir = stemsDir;
    currentSource = {
      name: sound.name,
      description: (sound.description || '').slice(0, 200),
      duration: sound.duration,
      tags: (sound.tags || []).slice(0, 10),
    };

    // 4. List stems
    const files = await fs.readdir(stemsDir);
    const stems = files.filter(f => /\.(wav|mp3|flac|ogg)$/.test(f));
    console.log(`[forage] stems ready: ${stems.join(', ')}`);

    res.json({ source: currentSource, stems });
  } catch (err) {
    console.error('[forage] error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stems/:filename', (req, res) => {
  if (!currentStemsDir) return res.status(404).json({ error: 'No stems loaded' });
  const safe = path.basename(req.params.filename);
  const filePath = path.join(currentStemsDir, safe);
  if (!existsSync(filePath)) return res.status(404).json({ error: 'Stem not found' });
  res.sendFile(filePath);
});

app.post('/api/compose', async (req, res) => {
  try {
    const { mood, state, isInitial } = req.body;

    const system = `You are Koto, a compositional AI controlling a 4-track step sequencer.
Your aesthetic: sparse, considered, machine-like — Ryoji Ikeda, Alva Noto, Burial.
The machine sounds like it is thinking.

Principles:
- Silence is compositional. Empty steps are not failures.
- Evolve slowly. Restraint over density.
- Polyrhythmic drift between tracks creates texture — use DIFFERENT loop lengths.
- Place hits with intention. Every active step must justify itself.

Tracks:
1. "pulse" (drums) — rhythmic backbone, keep sparse, typically gated
2. "bass" — low-end foundation, rates approximate pentatonic intervals
3. "texture" (vocals) — atmospheric layer, sparse, reverb-heavy
4. "harmony" (other) — melodic/harmonic content, medium density

Per step: active (boolean), slice (0-15), rate (one of 0.5, 0.75, 1.0, 1.5, 2.0), velocity (one of 0.3, 0.6, 1.0)
Per track: loopLength (4-16), reverb ("dry"|"light"|"heavy"), gated (boolean)
Global: bpm (70-90)

Each track's steps array MUST have exactly loopLength entries.
Loop lengths MUST differ between tracks — this polyrhythmic drift is the core of the sound.

Respond with ONLY valid JSON. No markdown fences. No text outside the JSON object.`;

    let userMsg;

    if (isInitial) {
      userMsg = `Create an initial pattern.
Mood: "${mood}"
Source material: ${JSON.stringify(currentSource)}

Return JSON matching this schema exactly:
{
  "bpm": number (70-90),
  "tracks": [
    {
      "name": "pulse",
      "loopLength": number (4-16),
      "reverb": "dry" | "light" | "heavy",
      "gated": boolean,
      "steps": [{ "active": boolean, "slice": number (0-15), "rate": number, "velocity": number }, ...]
    },
    { "name": "bass", "loopLength": ..., "reverb": ..., "gated": ..., "steps": [...] },
    { "name": "texture", "loopLength": ..., "reverb": ..., "gated": ..., "steps": [...] },
    { "name": "harmony", "loopLength": ..., "reverb": ..., "gated": ..., "steps": [...] }
  ],
  "reasoning": "one sentence about your initial choices"
}

Default to EXTREME sparsity. Most steps inactive. 3-5 active steps per track maximum.
The pulse track should be the most active. Texture the most sparse.
Use different loop lengths: e.g. pulse=12, bass=16, texture=7, harmony=14.`;
    } else {
      userMsg = `Mutate this pattern. Change NO MORE than 3 things.
A "thing" is: toggling one step, changing one step's params, changing one track param, or changing BPM.

Current state:
${JSON.stringify(state, null, 2)}

Return the FULL updated state as JSON with a "reasoning" field explaining what changed and why.
Bias toward sparsity. Silence is compositional. Evolve slowly.`;
    }

    console.log(`[compose] ${isInitial ? 'initial' : 'mutate'} request`);

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system,
      messages: [{ role: 'user', content: userMsg }],
    });

    const text = response.content[0].text;
    const cleaned = text.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    const pattern = JSON.parse(cleaned);

    console.log(`[compose] done: "${pattern.reasoning}"`);
    res.json(pattern);
  } catch (err) {
    console.error('[compose] error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ---- Stem separation ----

async function separateStems(inputPath) {
  // Try Demucs first (best quality)
  const venvPython = path.join(__dirname, '.venv', 'bin', 'python');
  if (existsSync(venvPython)) {
    try {
      return await runDemucs(venvPython, inputPath);
    } catch (e) {
      console.warn('[stems] Demucs failed:', e.message);
    }
  }

  // Fallback: FFmpeg EQ-based separation
  try {
    return await runFFmpegSeparation(inputPath);
  } catch (e) {
    console.warn('[stems] FFmpeg failed:', e.message);
  }

  // Last resort: duplicate source for all tracks
  return await useRawSource(inputPath);
}

async function runDemucs(pythonPath, inputPath) {
  const outDir = path.join(TMP_DIR, 'separated');
  await fs.mkdir(outDir, { recursive: true });

  return new Promise((resolve, reject) => {
    const proc = spawn(pythonPath, [
      '-m', 'demucs', '--out', outDir, '-n', 'htdemucs', inputPath,
    ]);

    let stderr = '';
    proc.stderr.on('data', d => {
      const s = d.toString();
      stderr += s;
      process.stderr.write(`[demucs] ${s}`);
    });

    proc.on('close', code => {
      if (code === 0) {
        const basename = path.basename(inputPath, path.extname(inputPath));
        resolve(path.join(outDir, 'htdemucs', basename));
      } else {
        reject(new Error(stderr.slice(-500)));
      }
    });
  });
}

async function runFFmpegSeparation(inputPath) {
  const outDir = path.join(TMP_DIR, 'filtered');
  await fs.mkdir(outDir, { recursive: true });

  const filters = [
    ['drums.wav', 'highpass=f=4000'],
    ['bass.wav', 'lowpass=f=250'],
    ['vocals.wav', 'highpass=f=300,lowpass=f=3000'],
    ['other.wav', 'anull'],
  ];

  for (const [name, filter] of filters) {
    await new Promise((resolve, reject) => {
      const proc = spawn('ffmpeg', [
        '-y', '-i', inputPath, '-af', filter, '-ar', '44100', '-ac', '2',
        path.join(outDir, name),
      ]);
      let err = '';
      proc.stderr.on('data', d => (err += d));
      proc.on('close', code =>
        code === 0 ? resolve() : reject(new Error(err.slice(-200)))
      );
    });
  }

  return outDir;
}

async function useRawSource(inputPath) {
  const outDir = path.join(TMP_DIR, 'raw');
  await fs.mkdir(outDir, { recursive: true });
  for (const name of ['drums.mp3', 'bass.mp3', 'vocals.mp3', 'other.mp3']) {
    await fs.copyFile(inputPath, path.join(outDir, name));
  }
  return outDir;
}

// ---- Start ----

const PORT = 3333;
app.listen(PORT, () => console.log(`[koto] server on :${PORT}`));
