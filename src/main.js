import './style.css';
import { initMusic, playMusic, stopMusic, rebuildPattern, loadSongStems, params, isPlaying } from './music.js';
import { createVisuals } from './visuals.js';
import { createCodeView, updateCodeView } from './loop-view.js';
import { createSequencer, loadSongRows } from './sequencer.js';
import { getLibrary, getCurrentSong, setCurrentSongId } from './stem-library.js';

// Init Strudel
initMusic();

// Init p5 visuals
createVisuals();

// Init code view
createCodeView();

// Init sequencer (always visible)
createSequencer();

// Init song selector
createSongSelector();

// Auto-play on load
const playStopBtn = document.getElementById('play-stop-btn');
playMusic().then(() => updateCodeView());

playStopBtn.addEventListener('click', () => {
  if (isPlaying()) {
    stopMusic();
    playStopBtn.textContent = 'play';
  } else {
    playMusic().then(() => updateCodeView());
    playStopBtn.textContent = 'stop';
  }
});

// Panel toggle
const panel = document.getElementById('panel');
document.getElementById('panel-toggle').addEventListener('click', () => {
  panel.classList.toggle('open');
});

// Code view toggle
const loopView = document.getElementById('loop-view');
document.getElementById('loop-toggle').addEventListener('click', () => {
  loopView.classList.toggle('open');
});

// Debounced rebuild
let rebuildTimer = null;
function scheduleRebuild() {
  clearTimeout(rebuildTimer);
  updateCodeView();
  rebuildTimer = setTimeout(() => {
    rebuildPattern();
  }, 300);
}

function bindSlider(id, paramKey, mapFn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    params[paramKey] = mapFn(Number(el.value));
    scheduleRebuild();
  });
}

bindSlider('speed', 'speed', (v) => 0.25 + (v / 100) * 1.75);

// Song selector
function createSongSelector() {
  const container = document.getElementById('song-selector');
  if (!container) return;

  const songs = getLibrary();
  const current = getCurrentSong();

  let html = '';
  for (const song of songs) {
    const active = song.id === current.id ? ' active' : '';
    html += `<button class="song-btn${active}" data-song-id="${song.id}">`;
    html += `<span class="song-title">${song.title}</span>`;
    html += `<span class="song-artist">${song.artist}</span>`;
    html += `</button>`;
  }

  container.innerHTML = html;

  container.querySelectorAll('.song-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.songId;
      if (id === getCurrentSong().id) return;

      const wasPlaying = isPlaying();
      if (wasPlaying) stopMusic();

      const song = setCurrentSongId(id);
      if (!song) return;

      // Update active button
      container.querySelectorAll('.song-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Load new stems and reset sequencer
      await loadSongStems(song);
      loadSongRows(song);
      updateCodeView();

      if (wasPlaying) {
        playMusic().then(() => updateCodeView());
      }
    });
  });
}
