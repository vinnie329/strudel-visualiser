import { rebuildPattern, isPlaying } from './music.js';
import { getCurrentSong, buildRowsFromSong } from './stem-library.js';

const STEPS = 16;

let rows = buildRowsFromSong(getCurrentSong());
let container = null;

export function getRows() {
  return rows;
}

/**
 * Replace the current rows with fresh ones for the given song.
 * Clears all step state and re-renders the sequencer.
 */
export function loadSongRows(song) {
  rows = buildRowsFromSong(song);
  render();
}

export function buildSequencerCode() {
  const parts = [];

  for (const row of rows) {
    const pattern = row.steps.map(s => s ? '1' : '~').join(' ');
    // Skip rows with no active steps
    if (!row.steps.some(s => s)) continue;

    let code = `  s("${row.sound}*${STEPS}")\n`;
    code += `    .struct("${pattern}")\n`;
    if (row.loopAt) {
      code += `    .loopAt(${row.loopAt})\n`;
    }
    code += `    .gain(${row.gain.toFixed(2)})`;
    parts.push(code);
  }

  if (parts.length === 0) return null;
  return parts.join(',\n\n');
}

export function createSequencer() {
  container = document.getElementById('sequencer');
  if (!container) return;
  render();
}

function render() {
  if (!container) return;

  let html = '<div class="seq-grid">';

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    html += '<div class="seq-row">';
    html += `<div class="seq-label">${row.name}</div>`;
    html += '<div class="seq-steps">';

    for (let s = 0; s < STEPS; s++) {
      const active = row.steps[s];
      const beat = s % 4 === 0 ? ' seq-beat' : '';
      html += `<div class="seq-step${active ? ' active' : ''}${beat}" data-row="${r}" data-step="${s}"></div>`;
    }

    html += '</div>';
    html += `<input type="range" class="seq-vol" data-row="${r}" min="0" max="100" value="${Math.round(row.gain * 100)}" title="gain">`;
    html += '</div>';
  }

  html += '</div>';
  container.innerHTML = html;

  // Click handlers for steps
  container.querySelectorAll('.seq-step').forEach(el => {
    el.addEventListener('click', () => {
      const r = parseInt(el.dataset.row);
      const s = parseInt(el.dataset.step);
      rows[r].steps[s] = !rows[r].steps[s];
      el.classList.toggle('active');
      if (isPlaying()) {
        rebuildPattern();
      }
    });
  });

  // Drag to paint
  let painting = null;
  container.addEventListener('mousedown', (e) => {
    const el = e.target.closest('.seq-step');
    if (!el) return;
    const r = parseInt(el.dataset.row);
    const s = parseInt(el.dataset.step);
    painting = !rows[r].steps[s];
  });
  container.addEventListener('mouseover', (e) => {
    if (painting === null) return;
    const el = e.target.closest('.seq-step');
    if (!el) return;
    const r = parseInt(el.dataset.row);
    const s = parseInt(el.dataset.step);
    rows[r].steps[s] = painting;
    el.classList.toggle('active', painting);
  });
  document.addEventListener('mouseup', () => {
    if (painting !== null) {
      painting = null;
      rebuildPattern();
    }
  });

  // Volume sliders
  container.querySelectorAll('.seq-vol').forEach(el => {
    el.addEventListener('input', () => {
      const r = parseInt(el.dataset.row);
      rows[r].gain = parseInt(el.value) / 100;
      rebuildPattern();
    });
  });
}
