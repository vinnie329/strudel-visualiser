import p5 from 'p5';
import { analysers, getAnalyzerData } from '@strudel/web';

export function createVisuals() {
  const sketch = (p) => {
    let fragments = [];
    let glitchFrame = 0;
    let prevEnergy = 0;
    let gridPhase = 0;

    p.setup = () => {
      p.createCanvas(p.windowWidth, p.windowHeight);
      p.background(0);
      p.rectMode(p.CENTER);
      p.noSmooth();
    };

    p.windowResized = () => {
      p.resizeCanvas(p.windowWidth, p.windowHeight);
    };

    p.draw = () => {
      // Fast fade — shorter trails, snappier response
      p.fill(0, 25);
      p.noStroke();
      p.rect(p.width / 2, p.height / 2, p.width, p.height);

      // Audio analysis
      let waveform = null;
      let spectrum = null;
      let energy = 0;
      let bassEnergy = 0;
      let midEnergy = 0;
      let highEnergy = 0;

      if (analysers[1]) {
        waveform = getAnalyzerData('time', 1);
        spectrum = getAnalyzerData('frequency', 1);

        if (spectrum) {
          const len = spectrum.length;
          for (let i = 0; i < len * 0.1; i++) {
            bassEnergy += Math.pow(10, spectrum[i] / 20);
          }
          bassEnergy /= (len * 0.1);

          for (let i = Math.floor(len * 0.3); i < len * 0.6; i++) {
            midEnergy += Math.pow(10, spectrum[i] / 20);
          }
          midEnergy /= (len * 0.3);

          for (let i = Math.floor(len * 0.7); i < len; i++) {
            highEnergy += Math.pow(10, spectrum[i] / 20);
          }
          highEnergy /= (len * 0.3);

          for (let i = 0; i < len; i++) {
            energy += Math.pow(10, spectrum[i] / 20);
          }
          energy /= len;
        }
      }

      bassEnergy = p.constrain(bassEnergy * 8, 0, 1);
      midEnergy = p.constrain(midEnergy * 15, 0, 1);
      highEnergy = p.constrain(highEnergy * 20, 0, 1);
      energy = p.constrain(energy * 12, 0, 1);

      // Transient detection
      const transient = energy - prevEnergy > 0.1;
      prevEnergy = p.lerp(prevEnergy, energy, 0.3);

      if (transient) glitchFrame = 10;
      if (glitchFrame > 0) glitchFrame--;

      gridPhase += 0.005 + energy * 0.02;

      // --- Layer 1: Reactive grid ---
      drawGrid(p, energy, bassEnergy, gridPhase);

      // --- Layer 2: Horizontal scan/glitch lines ---
      drawScanLines(p, energy, bassEnergy, glitchFrame);

      // --- Layer 3: Waveform as stepped line ---
      if (waveform) {
        drawSteppedWaveform(p, waveform, energy);
      }

      // --- Layer 4: Frequency bars ---
      if (spectrum) {
        drawFrequencyBars(p, spectrum, midEnergy);
      }

      // --- Layer 5: Glitch rectangles ---
      drawGlitchRects(p, highEnergy, glitchFrame, transient);

      // --- Layer 6: Fragmented squares ---
      updateFragments(p, fragments, bassEnergy, energy, transient);

      // --- Layer 7: Vertical tear lines ---
      drawVerticalTears(p, midEnergy, energy);

      // --- Layer 8: Digital static blocks ---
      if (highEnergy > 0.2) {
        drawStaticBlocks(p, highEnergy);
      }

      // --- Layer 9: Pixel row displacement ---
      if (glitchFrame > 6) {
        drawPixelShift(p);
      }

      // Strudel's pianoroll + spectrum draw on their own overlay canvas
    };
  };

  new p5(sketch);
}

function drawGrid(p, energy, bassEnergy, phase) {
  if (energy < 0.03) return;

  const cellSize = 40 + (1 - energy) * 60;
  const alpha = 8 + energy * 25;
  const jitter = bassEnergy > 0.5 ? bassEnergy * 6 : 0;

  p.stroke(255, alpha);
  p.strokeWeight(0.5);

  // Vertical grid lines
  for (let x = (phase * 20) % cellSize; x < p.width; x += cellSize) {
    const xj = x + (jitter > 0 ? p.random(-jitter, jitter) : 0);
    p.line(xj, 0, xj, p.height);
  }

  // Horizontal grid lines
  for (let y = (phase * 15) % cellSize; y < p.height; y += cellSize) {
    const yj = y + (jitter > 0 ? p.random(-jitter, jitter) : 0);
    p.line(0, yj, p.width, yj);
  }

  // Highlight some cells on beat
  if (bassEnergy > 0.4) {
    const count = Math.floor(bassEnergy * 6);
    for (let i = 0; i < count; i++) {
      const gx = Math.floor(p.random(p.width / cellSize)) * cellSize + (phase * 20) % cellSize;
      const gy = Math.floor(p.random(p.height / cellSize)) * cellSize + (phase * 15) % cellSize;
      p.noFill();
      p.stroke(255, 30 + bassEnergy * 60);
      p.strokeWeight(1);
      p.rect(gx + cellSize / 2, gy + cellSize / 2, cellSize, cellSize);
    }
  }
}

function drawScanLines(p, energy, bassEnergy, glitchFrame) {
  const spacing = 4 + (1 - energy) * 6;
  const brightness = 12 + energy * 25;

  p.stroke(brightness);
  p.strokeWeight(0.5);

  for (let y = 0; y < p.height; y += spacing) {
    const glitchy = glitchFrame > 0 && p.random() < 0.15;
    const jitter = bassEnergy > 0.4 ? p.random(-4, 4) : 0;

    if (glitchy) {
      // Broken scan line with gap
      const gapStart = p.random(p.width);
      const gapWidth = p.random(30, 250);
      p.stroke(255, 40 + glitchFrame * 8);
      p.strokeWeight(p.random() < 0.3 ? 1.5 : 0.5);
      p.line(0, y + jitter, gapStart, y + jitter);
      p.line(gapStart + gapWidth, y + jitter * 0.5, p.width, y);
    } else if (p.random() < 0.02 * energy) {
      p.line(0, y, p.width, y + jitter);
    }
  }
}

function drawSteppedWaveform(p, waveform, energy) {
  if (energy < 0.02) return;

  const yCenter = p.height / 2;
  const step = 4;

  // Main waveform — drawn as horizontal+vertical segments (stepped)
  p.noFill();
  p.stroke(255, 40 + energy * 160);
  p.strokeWeight(1);

  let prevX = 0;
  let prevY = yCenter;

  for (let i = 0; i < waveform.length; i += step) {
    const x = p.map(i, 0, waveform.length, 0, p.width);
    const y = yCenter + waveform[i] * (60 + energy * 250);

    // Step: horizontal then vertical
    p.line(prevX, prevY, x, prevY);
    p.line(x, prevY, x, y);

    prevX = x;
    prevY = y;
  }

  // Ghost offset copy
  p.stroke(255, 10 + energy * 30);
  p.strokeWeight(0.5);
  const offset = 6 + energy * 10;
  prevX = 0;
  prevY = yCenter + offset;

  for (let i = 0; i < waveform.length; i += step * 2) {
    const x = p.map(i, 0, waveform.length, 0, p.width);
    const y = yCenter + offset + waveform[i] * (60 + energy * 250);
    p.line(prevX, prevY, x, prevY);
    p.line(x, prevY, x, y);
    prevX = x;
    prevY = y;
  }
}

function drawFrequencyBars(p, spectrum, midEnergy) {
  const barCount = 32;
  const barWidth = p.width / barCount;
  const maxH = p.height * 0.3;

  for (let i = 0; i < barCount; i++) {
    const idx = Math.floor((i / barCount) * spectrum.length);
    const val = Math.pow(10, spectrum[idx] / 20);
    const normalised = p.constrain(val * 10, 0, 1);
    const h = normalised * maxH;

    if (h < 2) continue;

    const alpha = 15 + normalised * 50;

    // Bottom bars
    p.noFill();
    p.stroke(255, alpha);
    p.strokeWeight(0.5);
    p.rect(i * barWidth + barWidth / 2, p.height - h / 2, barWidth - 2, h);

    // Top mirrored bars (dimmer)
    p.stroke(255, alpha * 0.4);
    p.rect(i * barWidth + barWidth / 2, h / 2, barWidth - 2, h);
  }
}

function drawGlitchRects(p, highEnergy, glitchFrame, transient) {
  const count = Math.floor(highEnergy * 15) + (glitchFrame > 0 ? glitchFrame : 0);
  if (count < 1) return;

  for (let i = 0; i < count; i++) {
    const x = p.random(p.width);
    const y = p.random(p.height);
    const w = p.random(5, 300) * highEnergy;
    const h = p.random(1, 6);

    if (p.random() < 0.5) {
      p.noFill();
      p.stroke(255, 25 + highEnergy * 100);
      p.strokeWeight(0.5);
      p.rect(x, y, w, h);
    } else {
      p.noStroke();
      p.fill(255, 15 + highEnergy * 50);
      p.rect(x, y, w, h);
    }
  }

  // Big flash squares on hard transients
  if (transient) {
    for (let i = 0; i < 3; i++) {
      const size = p.random(20, 80);
      const x = p.random(p.width);
      const y = p.random(p.height);
      p.noFill();
      p.stroke(255, 50);
      p.strokeWeight(1);
      p.rect(x, y, size, size);
    }
  }
}

function makeFragment(p) {
  const size = p.random(4, 80);
  return {
    x: p.random(p.width),
    y: p.random(p.height),
    w: size,
    h: p.random() < 0.5 ? size : p.random(1, 4), // square or bar
    vx: p.random(-1.5, 1.5),
    vy: p.random(-1, 1),
    life: p.random(30, 120),
    age: 0,
    style: Math.floor(p.random(3)),
  };
}

function updateFragments(p, fragments, bassEnergy, energy, transient) {
  // Spawn on transients
  if (transient && fragments.length < 60) {
    const count = 4 + Math.floor(bassEnergy * 10);
    for (let i = 0; i < count; i++) {
      fragments.push(makeFragment(p));
    }
  }

  for (let i = fragments.length - 1; i >= 0; i--) {
    const f = fragments[i];
    f.age++;
    f.x += f.vx;
    f.y += f.vy;

    const alpha = p.map(f.age, 0, f.life, 100, 0);
    if (alpha <= 0) {
      fragments.splice(i, 1);
      continue;
    }

    if (f.style === 0) {
      // Outline square
      p.noFill();
      p.stroke(255, alpha);
      p.strokeWeight(0.5);
      p.rect(f.x, f.y, f.w, f.h);
    } else if (f.style === 1) {
      // Filled bar
      p.noStroke();
      p.fill(255, alpha * 0.4);
      p.rect(f.x, f.y, f.w, Math.min(f.h, 2));
    } else {
      // Mini grid inside rect
      p.stroke(255, alpha * 0.5);
      p.strokeWeight(0.3);
      const step = 4;
      for (let lx = -f.w / 2; lx <= f.w / 2; lx += step) {
        p.line(f.x + lx, f.y - f.h / 2, f.x + lx, f.y + f.h / 2);
      }
      for (let ly = -f.h / 2; ly <= f.h / 2; ly += step) {
        p.line(f.x - f.w / 2, f.y + ly, f.x + f.w / 2, f.y + ly);
      }
    }
  }
}

function drawVerticalTears(p, midEnergy, energy) {
  if (energy < 0.08) return;

  const count = Math.floor(midEnergy * 12);
  for (let i = 0; i < count; i++) {
    const x = p.random(p.width);
    const h = p.random(30, p.height * 0.5) * energy;
    const y = p.random(p.height);

    p.stroke(255, 12 + midEnergy * 45);
    p.strokeWeight(p.random() < 0.2 ? 2 : 0.5);
    p.line(x, y, x, y + h);
  }
}

function drawStaticBlocks(p, highEnergy) {
  const count = Math.floor(highEnergy * 80);

  for (let i = 0; i < count; i++) {
    const x = p.random(p.width);
    const y = p.random(p.height);
    const s = p.random(1, 4);
    const b = p.random(120, 255);
    p.noStroke();
    p.fill(b, highEnergy * 35);
    p.rect(x, y, s, s);
  }
}

function drawPixelShift(p) {
  const stripCount = Math.floor(p.random(4, 12));

  for (let i = 0; i < stripCount; i++) {
    const y = Math.floor(p.random(p.height));
    const h = Math.floor(p.random(1, 20));
    const shift = Math.floor(p.random(-60, 60));

    const strip = p.get(0, y, p.width, h);
    p.image(strip, shift, y);
  }
}

// Parse CSS color string to p5 compatible format
function parseColor(p, colorStr) {
  if (!colorStr || colorStr === '#fff' || colorStr === 'white') return [255, 255, 255];
  if (colorStr === 'cyan') return [0, 255, 255];
  if (colorStr === 'magenta') return [255, 0, 255];
  if (colorStr === 'red') return [255, 50, 50];
  if (colorStr === 'yellow') return [255, 255, 0];
  if (colorStr === 'green') return [0, 255, 100];
  if (colorStr.startsWith('#')) {
    const hex = colorStr.slice(1);
    if (hex.length === 3) {
      return [parseInt(hex[0]+hex[0],16), parseInt(hex[1]+hex[1],16), parseInt(hex[2]+hex[2],16)];
    }
    return [parseInt(hex.slice(0,2),16), parseInt(hex.slice(2,4),16), parseInt(hex.slice(4,6),16)];
  }
  return [255, 255, 255];
}

function drawEventTriggers(p) {
  const events = window.__strudelEvents;
  if (!events || events.length === 0) return;

  const now = performance.now();

  for (let i = events.length - 1; i >= 0; i--) {
    const evt = events[i];
    const age = (now - evt.time) / 1000; // seconds since trigger
    const fadeTime = 0.4;

    if (age > fadeTime) continue;

    const alpha = p.map(age, 0, fadeTime, 200, 0);
    const [r, g, b] = parseColor(p, evt.color);
    const gain = evt.gain || 0.5;

    // Kick/bass: big horizontal flash bar
    if (evt.s && (evt.s.includes('bd') || evt.s === 'sine')) {
      const barH = 4 + gain * 20;
      const y = p.height / 2 + p.random(-100, 100);
      p.noStroke();
      p.fill(r, g, b, alpha * 0.4);
      p.rect(p.width / 2, y, p.width * (1 - age / fadeTime), barH);
    }

    // Hats/percussion: small squares scattered
    if (evt.s && (evt.s.includes('oh') || evt.s.includes('hh') || evt.s.includes('cp'))) {
      const size = 3 + gain * 12;
      const x = p.random(p.width);
      const y = p.random(p.height);
      p.noFill();
      p.stroke(r, g, b, alpha * 0.6);
      p.strokeWeight(0.5);
      p.rect(x, y, size, size);
    }

    // Notes: vertical line at pitch-mapped position
    if (evt.note !== undefined) {
      const noteNum = typeof evt.note === 'number' ? evt.note : 36;
      const x = p.map(noteNum % 24, 0, 24, p.width * 0.1, p.width * 0.9);
      const lineH = 30 + gain * 100;
      p.stroke(r, g, b, alpha * 0.7);
      p.strokeWeight(1 + gain);
      p.line(x, p.height / 2 - lineH / 2, x, p.height / 2 + lineH / 2);

      // Label
      if (age < 0.15) {
        p.noStroke();
        p.fill(r, g, b, alpha * 0.5);
        p.textSize(8);
        p.textAlign(p.CENTER);
        p.text(typeof evt.note === 'string' ? evt.note : `n${noteNum}`, x, p.height / 2 - lineH / 2 - 5);
      }
    }
  }
}
