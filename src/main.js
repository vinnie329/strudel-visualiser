import './style.css';
import { initMusic, playMusic, stopMusic, rebuildPattern, params, isPlaying } from './music.js';
import { createVisuals } from './visuals.js';
import { createCodeView, updateCodeView } from './loop-view.js';
import { createSequencer } from './sequencer.js';

// Init Strudel
initMusic();

// Init p5 visuals
createVisuals();

// Init code view
createCodeView();

// Init sequencer (always visible)
createSequencer();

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
