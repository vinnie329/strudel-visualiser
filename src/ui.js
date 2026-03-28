// Minimal grid renderer

const COLORS = {
  pulse:   '#4a9eff',
  bass:    '#ff6b4a',
  texture: '#b44aff',
  harmony: '#4affb4',
};

export function renderGrid(tracks, globalStep) {
  const grid = document.getElementById('grid');
  if (!grid) return;

  let html = '';

  for (const track of tracks) {
    const color = COLORS[track.name] || '#666';
    const playhead = globalStep % track.loopLength;

    html += '<div class="track">';
    html += `<div class="track-label"><span class="track-name">${track.name}</span><span class="track-loop">${track.loopLength}</span></div>`;
    html += '<div class="track-steps">';

    for (let i = 0; i < 16; i++) {
      const inLoop = i < track.loopLength;
      const step = inLoop ? track.steps[i] : null;
      const active = step?.active;
      const isHead = inLoop && playhead === i;

      let cls = 'step';
      if (!inLoop) cls += ' out';
      if (active) cls += ' active';
      if (isHead) cls += ' head';

      const bg = active ? `background:${color};opacity:${step.velocity}` : '';
      html += `<div class="${cls}" style="${bg}"></div>`;
    }

    html += '</div></div>';
  }

  grid.innerHTML = html;
}

export function setReasoning(text) {
  const el = document.getElementById('reasoning');
  if (el) el.textContent = text || '';
}

export function setBPM(bpm) {
  const el = document.getElementById('bpm');
  if (el) el.textContent = `${bpm} bpm`;
}

export function setStatus(text) {
  const el = document.getElementById('status');
  if (el) el.textContent = text || '';
}
