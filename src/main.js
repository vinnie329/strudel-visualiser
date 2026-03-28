import './style.css';
import { SequencerEngine } from './engine.js';
import { compose, mutate } from './composer.js';
import { renderGrid, setReasoning, setBPM, setStatus } from './ui.js';

// ---- Local stem library ----

const LIBRARY = [
  {
    id: 'everything-in-its-right-place',
    name: 'Everything In Its Right Place',
    artist: 'Radiohead',
    path: '/stems/everything-in-its-right-place',
    chunks: 4,
  },
  {
    id: 'waves',
    name: 'Waves',
    artist: 'Kanye West',
    path: '/stems/waves',
    chunks: 4,
  },
  {
    id: 'nice',
    name: 'Someone Great',
    artist: 'LCD Soundsystem',
    path: '/stems/nice',
    chunks: 4,
  },
];

const STEM_TYPES = ['drums', 'bass', 'vocals', 'other'];

// ---- State ----

const engine = new SequencerEngine();
let initialized = false;
let currentSongIdx = -1;

// ---- Load stems ----

async function loadSong(song) {
  setStatus(`loading: ${song.name}`);

  if (!initialized) {
    await engine.init();
    initialized = true;
  }

  // For each stem type, load all chunks and concatenate
  const stemBuffers = {};

  for (const type of STEM_TYPES) {
    const buffers = [];
    for (let i = 1; i <= song.chunks; i++) {
      const url = `${song.path}/${type}${i}.mp3`;
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`${resp.status}`);
        const ab = await resp.arrayBuffer();
        const decoded = await engine.ctx.decodeAudioData(ab);
        buffers.push(decoded);
      } catch (e) {
        console.warn(`Failed to load ${url}:`, e.message);
      }
    }

    if (buffers.length > 0) {
      stemBuffers[type] = concatenateBuffers(engine.ctx, buffers);
    }
  }

  // Load concatenated buffers into engine
  await engine.loadBuffers(stemBuffers);

  // Generate initial pattern
  const pattern = compose();
  engine.applyPattern(pattern);
  setReasoning(pattern.reasoning);
  setBPM(pattern.bpm);
  renderGrid(engine.tracks, 0);
  setStatus(`${song.artist} — ${song.name}`);
}

function concatenateBuffers(ctx, buffers) {
  const totalLength = buffers.reduce((sum, b) => sum + b.length, 0);
  const channels = Math.min(...buffers.map(b => b.numberOfChannels));
  const rate = buffers[0].sampleRate;

  const result = ctx.createBuffer(channels, totalLength, rate);

  let offset = 0;
  for (const buf of buffers) {
    for (let ch = 0; ch < channels; ch++) {
      result.getChannelData(ch).set(buf.getChannelData(ch), offset);
    }
    offset += buf.length;
  }

  return result;
}

// ---- Forage (pick next song) ----

function forage() {
  engine.stop();
  document.getElementById('play-btn').textContent = 'play';

  currentSongIdx = (currentSongIdx + 1) % LIBRARY.length;
  const song = LIBRARY[currentSongIdx];

  loadSong(song).then(() => {
    engine.play();
    document.getElementById('play-btn').textContent = 'stop';
  });
}

// ---- Mutation loop ----

function doMutate() {
  const state = engine.getState();
  const next = mutate(state);
  engine.applyPattern(next);
  setReasoning(next.reasoning);
  setBPM(next.bpm);
}

// ---- Empty grid ----

function renderEmpty() {
  const names = ['pulse', 'bass', 'texture', 'harmony'];
  const grid = document.getElementById('grid');
  let html = '';
  for (const name of names) {
    html += '<div class="track">';
    html += `<div class="track-label"><span class="track-name">${name}</span><span class="track-loop">&mdash;</span></div>`;
    html += '<div class="track-steps">';
    for (let i = 0; i < 16; i++) html += '<div class="step"></div>';
    html += '</div></div>';
  }
  grid.innerHTML = html;
}

// ---- Wire up ----

engine.onStep = (step) => renderGrid(engine.tracks, step);
engine.onCycleComplete = () => doMutate();

document.getElementById('play-btn').addEventListener('click', () => {
  if (!initialized || engine.tracks.length === 0) return;
  if (engine.isPlaying) {
    engine.stop();
    document.getElementById('play-btn').textContent = 'play';
  } else {
    engine.play();
    document.getElementById('play-btn').textContent = 'stop';
  }
});

document.getElementById('forage-btn').addEventListener('click', () => forage());

// ---- Init ----
renderEmpty();
setStatus('click forage to begin');
