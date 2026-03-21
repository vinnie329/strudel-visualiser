import './style.css';
import { initMusic, playMusic, stopMusic, rebuildPattern, params } from './music.js';
import { createCodeView, updateCodeView } from './loop-view.js';

// Init Strudel
initMusic();

// Init code view
createCodeView();

// Play / Stop
document.getElementById('play-btn').addEventListener('click', () => {
  playMusic().then(() => updateCodeView());
});

document.getElementById('stop-btn').addEventListener('click', () => {
  stopMusic();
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
  el.addEventListener('input', () => {
    params[paramKey] = mapFn(Number(el.value));
    scheduleRebuild();
  });
}

bindSlider('speed', 'speed', (v) => 0.25 + (v / 100) * 1.75);
