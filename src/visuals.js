import { analysers, getAnalyzerData } from '@strudel/web';

export function createVisuals() {
  const canvas = document.createElement('canvas');
  const container = document.getElementById('canvas-container');
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let hLines = [];
  let vLines = [];
  let prevEnergy = 0;
  let glitchFrame = 0;
  let frame = 0;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function loop() {
    requestAnimationFrame(loop);
    frame++;

    const W = canvas.width;
    const H = canvas.height;

    // Slow fade
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, 0, W, H);

    // Audio
    let spectrum = null;
    let energy = 0, bassEnergy = 0, midEnergy = 0, highEnergy = 0;

    if (analysers[1]) {
      spectrum = getAnalyzerData('frequency', 1);
      if (spectrum) {
        const len = spectrum.length;
        for (let i = 0; i < len * 0.1; i++) bassEnergy += Math.pow(10, spectrum[i] / 20);
        bassEnergy /= (len * 0.1);
        for (let i = Math.floor(len * 0.3); i < len * 0.6; i++) midEnergy += Math.pow(10, spectrum[i] / 20);
        midEnergy /= (len * 0.3);
        for (let i = Math.floor(len * 0.7); i < len; i++) highEnergy += Math.pow(10, spectrum[i] / 20);
        highEnergy /= (len * 0.3);
        for (let i = 0; i < len; i++) energy += Math.pow(10, spectrum[i] / 20);
        energy /= len;
      }
    }

    bassEnergy = Math.min(bassEnergy * 8, 1);
    midEnergy = Math.min(midEnergy * 15, 1);
    highEnergy = Math.min(highEnergy * 20, 1);
    energy = Math.min(energy * 12, 1);

    const transient = energy - prevEnergy > 0.08;
    prevEnergy += (energy - prevEnergy) * 0.25;
    if (transient) glitchFrame = 12;
    if (glitchFrame > 0) glitchFrame--;

    // Spawn lines continuously
    if (frame % 3 === 0 && energy > 0.03) {
      if (hLines.length < 40) hLines.push(makeHLine(W, H, bassEnergy));
      if (vLines.length < 50) vLines.push(makeVLine(W, H, midEnergy));
    }

    // Burst on transients
    if (transient) {
      for (let i = 0; i < 4 + energy * 8; i++) {
        if (hLines.length < 60) hLines.push(makeHLine(W, H, bassEnergy));
        if (vLines.length < 80) vLines.push(makeVLine(W, H, midEnergy));
      }
    }

    // Draw horizontal lines
    for (let i = hLines.length - 1; i >= 0; i--) {
      const l = hLines[i];
      l.age++;
      l.y += l.vy + Math.sin(l.age * l.wobble) * l.wobbleAmt;
      l.x += l.vx;
      if (bassEnergy > 0.3) {
        l.y += (Math.random() - 0.5) * 4 * bassEnergy;
        l.x += (Math.random() - 0.5) * 3 * bassEnergy;
      }

      const life = 1 - l.age / l.life;
      if (life <= 0) { hLines.splice(i, 1); continue; }

      const alpha = life * l.brightness;
      const [r, g, b] = getColor(l.hue);
      drawGlowLine(ctx, l.x, l.y, l.x + l.w, l.y, r, g, b, alpha, l.thickness);

      // Break in line
      if (energy > 0.2 && Math.random() < 0.06) {
        const gx = l.x + Math.random() * l.w;
        ctx.fillStyle = 'black';
        ctx.fillRect(gx, l.y - 10, 20 + Math.random() * 40, 20);
      }
    }

    // Draw vertical lines
    for (let i = vLines.length - 1; i >= 0; i--) {
      const l = vLines[i];
      l.age++;
      l.x += l.vx + Math.sin(l.age * l.wobble) * l.wobbleAmt;
      l.y += l.vy;
      if (highEnergy > 0.3) l.x += (Math.random() - 0.5) * 3 * highEnergy;

      const life = 1 - l.age / l.life;
      if (life <= 0) { vLines.splice(i, 1); continue; }

      const alpha = life * l.brightness;
      const [r, g, b] = getColor(l.hue);
      drawGlowLine(ctx, l.x, l.y, l.x, l.y + l.h, r, g, b, alpha, l.thickness);
    }

    // Grid flash
    if (glitchFrame > 6) {
      const spacing = 25 + (1 - energy) * 30;
      ctx.strokeStyle = `rgba(255,255,255,${glitchFrame * 0.03})`;
      ctx.lineWidth = 0.5;
      for (let y = 0; y < H; y += spacing) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      for (let x = 0; x < W; x += spacing) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
    }

    // Chaotic scan lines
    if (energy > 0.1) {
      const count = Math.floor(energy * 6);
      for (let i = 0; i < count; i++) {
        const y = Math.random() * H;
        const w = Math.random() * W * 0.6;
        const x = Math.random() * (W - w);
        const hue = Math.floor(Math.random() * 3);
        const [r, g, b] = getColor(hue);
        drawGlowLine(ctx, x, y, x + w, y, r, g, b, 0.15 + energy * 0.2, 1);
      }
    }

    // Pixel displacement on bass
    if (bassEnergy > 0.4 && Math.random() < 0.3) {
      for (let i = 0; i < 3; i++) {
        const y = Math.floor(Math.random() * H);
        const h = Math.floor(2 + Math.random() * 12);
        const shift = Math.floor((Math.random() - 0.5) * 60 * bassEnergy);
        const strip = ctx.getImageData(0, y, W, h);
        ctx.putImageData(strip, shift, y);
      }
    }

    // Frequency bars from bottom
    if (spectrum && energy > 0.03) {
      const count = 64;
      const sw = W / count;
      for (let i = 0; i < count; i++) {
        const idx = Math.floor((i / count) * spectrum.length);
        const val = Math.min(Math.pow(10, spectrum[idx] / 20) * 10, 1);
        if (val < 0.03) continue;
        const h = val * H * 0.3;
        const hue = i < count * 0.3 ? 0 : (i < count * 0.6 ? 1 : 2);
        const [r, g, b] = getColor(hue);
        drawGlowLine(ctx, i * sw + sw / 2, H, i * sw + sw / 2, H - h, r, g, b, val * 0.5, 1);
      }
    }

    // Full-width flash on hard transients
    if (glitchFrame > 9) {
      const y = Math.random() * H;
      const hue = Math.floor(Math.random() * 3);
      const [r, g, b] = getColor(hue);
      drawGlowLine(ctx, 0, y, W, y, r, g, b, 0.4, 2);
    }
  }

  loop();
}

function makeHLine(W, H, intensity) {
  const wide = Math.random() < 0.3;
  return {
    y: Math.random() * H,
    x: wide ? 0 : Math.random() * W * 0.5,
    w: wide ? W : 100 + Math.random() * W * 0.6,
    brightness: 0.4 + intensity * 0.6,
    hue: Math.random() < 0.5 ? 0 : (Math.random() < 0.6 ? 1 : 2),
    thickness: 1 + Math.random() * 3,
    vy: (Math.random() - 0.5) * 2,
    vx: (Math.random() - 0.5) * 0.8,
    life: 80 + Math.random() * 200,
    age: 0,
    wobble: 0.01 + Math.random() * 0.04,
    wobbleAmt: Math.random() * 4,
  };
}

function makeVLine(W, H, intensity) {
  const tall = Math.random() < 0.3;
  return {
    x: Math.random() * W,
    y: tall ? 0 : Math.random() * H * 0.4,
    h: tall ? H : 80 + Math.random() * H * 0.5,
    brightness: 0.3 + intensity * 0.7,
    hue: Math.random() < 0.4 ? 0 : (Math.random() < 0.5 ? 1 : 2),
    thickness: 1 + Math.random() * 2,
    vx: (Math.random() - 0.5) * 1.5,
    vy: (Math.random() - 0.5) * 0.5,
    life: 60 + Math.random() * 180,
    age: 0,
    wobble: 0.01 + Math.random() * 0.04,
    wobbleAmt: Math.random() * 3,
  };
}

function getColor(hue) {
  if (hue === 1) return [80, 140, 255];   // blue
  if (hue === 2) return [255, 60, 60];    // red
  return [255, 255, 255];                   // white
}

function drawGlowLine(ctx, x1, y1, x2, y2, r, g, b, alpha, thickness) {
  ctx.save();
  ctx.shadowBlur = 20;
  ctx.shadowColor = `rgba(${r},${g},${b},${alpha * 0.8})`;
  ctx.strokeStyle = `rgba(${Math.min(r + 60, 255)},${Math.min(g + 60, 255)},${Math.min(b + 60, 255)},${alpha})`;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}
