import { getCurrentCode, buildCode } from './music.js';
import { getRows } from './sequencer.js';

let codeEl = null;

export function createCodeView() {
  const container = document.getElementById('loop-view');
  if (!container) return;

  container.innerHTML = '<pre id="code-display"><code></code></pre>';
  codeEl = container.querySelector('code');

  updateCodeView();
}

export function updateCodeView() {
  if (!codeEl) return;

  const art = buildAsciiArt();
  const code = getCurrentCode() || buildCode();

  const highlighted = code
    .replace(/"([^"]*?)"/g, '<span class="code-string">"$1"</span>')
    .replace(/(\/\/.*)/g, '<span class="code-comment">$1</span>')
    .replace(/\b(\d+\.?\d*)\b/g, '<span class="code-number">$1</span>')
    .replace(/\.(s|note|gain|lpf|hpf|room|rsize|delay|delaytime|delayfeedback|attack|release|speed|begin|end|crush|pan|dec|bank|shape|cut|clip|struct|loopAt)\(/g, '.<span class="code-fn">$1</span>(')
    .replace(/\b(stack|setcps|sine|perlin|rand)\b/g, '<span class="code-keyword">$1</span>');

  codeEl.innerHTML = art + '\n\n' + highlighted;
}

function buildAsciiArt() {
  const rows = getRows();
  if (!rows) return '';

  const hasAny = rows.some(r => r.steps.some(s => s));
  if (!hasAny) return '<span class="code-comment">// click cells in the sequencer to begin</span>';

  const chars = {
    full:    '█',
    top:     '▀',
    bottom:  '▄',
    light:   '░',
    med:     '▒',
    heavy:   '▓',
    dot:     '·',
    empty:   ' ',
    line:    '─',
    vline:   '│',
    corner:  '┌',
    cornerR: '┐',
    bottomL: '└',
    bottomR: '┘',
    cross:   '┼',
    teeD:    '┬',
    teeU:    '┴',
    teeR:    '├',
    teeL:    '┤',
  };

  let art = '';

  // Top border
  art += `<span class="art-border">  ${chars.corner}${chars.line.repeat(3)}${(chars.teeD + chars.line.repeat(3)).repeat(15)}${chars.cornerR}</span>\n`;

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const name = row.name.padStart(5).slice(-5);
    const active = row.steps.some(s => s);

    // Build the step visualization
    let line = '';
    for (let s = 0; s < row.steps.length; s++) {
      const on = row.steps[s];
      const beatMark = s % 4 === 0;

      if (on) {
        // Active step — different density based on gain
        const g = row.gain;
        let ch;
        if (g > 0.7) ch = chars.full;
        else if (g > 0.4) ch = chars.heavy;
        else if (g > 0.2) ch = chars.med;
        else ch = chars.light;

        line += `<span class="art-active">${chars.vline}${ch}${ch}${ch}</span>`;
      } else {
        const dot = beatMark ? chars.dot : chars.empty;
        line += `<span class="art-empty">${chars.vline}${dot}${chars.empty}${chars.empty}</span>`;
      }
    }

    const nameClass = active ? 'art-name-active' : 'art-name';
    art += `<span class="${nameClass}">${name}</span>${line}<span class="art-border">${chars.vline}</span>\n`;

    // Row separator
    if (r < rows.length - 1) {
      art += `<span class="art-border">  ${chars.teeR}${chars.line.repeat(3)}${(chars.cross + chars.line.repeat(3)).repeat(15)}${chars.teeL}</span>\n`;
    }
  }

  // Bottom border
  art += `<span class="art-border">  ${chars.bottomL}${chars.line.repeat(3)}${(chars.teeU + chars.line.repeat(3)).repeat(15)}${chars.bottomR}</span>\n`;

  // Pattern density meter
  const totalSteps = rows.reduce((sum, r) => sum + r.steps.filter(s => s).length, 0);
  const maxSteps = rows.length * rows[0].steps.length;
  const density = totalSteps / maxSteps;
  const barLen = 32;
  const filled = Math.round(density * barLen);
  const densityBar = chars.full.repeat(filled) + chars.light.repeat(barLen - filled);
  art += `\n<span class="code-comment">  density </span><span class="art-meter">[${densityBar}]</span> <span class="code-number">${Math.round(density * 100)}%</span>`;

  // Active layers
  const activeLayers = rows.filter(r => r.steps.some(s => s)).map(r => r.name);
  if (activeLayers.length > 0) {
    art += `\n<span class="code-comment">  layers  </span><span class="art-active">${activeLayers.join(' · ')}</span>`;
  }

  return art;
}
