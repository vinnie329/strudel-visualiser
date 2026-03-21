import { initStrudel, evaluate, hush } from '@strudel/web';

let ready;
let currentCode = '';

export const params = {
  speed: 1,
};

export async function initMusic() {
  ready = (async () => {
    await initStrudel();
    await evaluate(`await samples('github:tidalcycles/dirt-samples')`, false);
    await evaluate(`await samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json')`, false);
    console.log('--- Samples loaded ---');
  })();
  return ready;
}

export function getCurrentCode() {
  return currentCode;
}

export function buildCode() {
  const p = params;

  currentCode = `setcps(${(0.8 * p.speed).toFixed(3)})

stack(
  // Pad — Waves: Bb - F - Cm - Eb (I-V-ii-IV)
  note("<[bb2,d3,f3] [f2,a2,c3] [c3,eb3,g3] [eb3,g3,bb3]>")
    .s("square")
    .attack(1.5)
    .dec(4)
    .lpf(sine.range(200, 600).slow(16))
    .lpq(3)
    .gain(0.045)
    .room(0.95)
    .rsize(9)
    .pan(sine.range(0.3, 0.7).slow(10))
    .slow(4),

  // Drone — sustained Bb
  note("bb0")
    .s("sawtooth")
    .attack(6)
    .dec(60)
    .clip(64)
    .lpf(sine.range(60, 200).slow(32))
    .lpq(3)
    .gain(0.04)
    .room(0.99)
    .rsize(10)
    .slow(64),

  note("bb0")
    .add(note(0.08))
    .s("sawtooth")
    .attack(8)
    .dec(60)
    .clip(64)
    .lpf(sine.range(50, 180).slow(28))
    .lpq(2)
    .gain(0.035)
    .room(0.99)
    .rsize(10)
    .pan(sine.range(0.3, 0.7).slow(20))
    .slow(64),

  // Glimmering bell tones — high FM harmonics that sparkle
  n("<4 ~ 2 ~ 6 ~ 3 ~>")
    .scale("<bb5:major f5:major c6:minor eb6:major>")
    .s("sine")
    .fm(perlin.range(8, 14).slow(6))
    .fmh("<7.01 11.01 5.01 13.01>")
    .fmdecay(0.015)
    .dec(0.06)
    .gain(perlin.range(0, 0.07))
    .room(0.99)
    .rsize(10)
    .delay(0.8)
    .delaytime("<0.375 0.5 0.25 0.666>")
    .delayfeedback(0.85)
    .lpf(perlin.range(3000, 12000).slow(5))
    .pan(rand),

  // Crystalline overtone choir — detuned sine cluster fading in/out
  note("[bb4,f5,d6]")
    .add(note(perlin.range(-0.15, 0.15)))
    .s("sine")
    .attack(2)
    .dec(6)
    .gain(sine.range(0, 0.025).slow(20))
    .room(0.99)
    .rsize(10)
    .delay(0.6)
    .delaytime(0.75)
    .delayfeedback(0.75)
    .pan(sine.range(0.2, 0.8).slow(11))
    .slow(6),

  // Ethereal whisper — breathy high noise filtered to pitch
  n("<0 2 4 6>")
    .scale("<bb6:major f6:major c7:minor eb7:major>")
    .s("sine")
    .fm(perlin.range(20, 40).slow(3))
    .fmh(perlin.range(0.99, 1.01))
    .fmdecay(0.003)
    .dec(0.02)
    .gain(perlin.range(0, 0.03))
    .room(0.99)
    .rsize(10)
    .lpf(perlin.range(2000, 8000).slow(7))
    .pan(perlin.range(0, 1).slow(2))
    .delay(0.7)
    .delaytime(perlin.range(0.2, 0.8).slow(9))
    .delayfeedback(0.7)
    .fast(2),

  // GLITCH — digital stutter bursts, rare and sharp
  n("<0 4 2 6>*4")
    .scale("<bb4:major f4:major c5:minor eb5:major>")
    .s("square")
    .dec(0.005)
    .gain(0)
    .sometimesBy(0.12, x => x.gain(perlin.range(0.04, 0.12)))
    .crush("<16 8 4 3>")
    .hpf(1000)
    .delay(0.9)
    .delaytime(0.0625)
    .delayfeedback(perlin.range(0.3, 0.8))
    .room(0.4)
    .pan(rand),

  // GLITCH — micro-tone pops, like data errors
  note("d4")
    .add(note(perlin.range(-24, 24)))
    .s("square")
    .dec(0.002)
    .gain(0)
    .sometimesBy(0.06, x => x.gain(0.08))
    .crush(perlin.range(2, 6))
    .hpf(2000)
    .fast(8)
    .delay(0.5)
    .delaytime(perlin.range(0.01, 0.05))
    .delayfeedback(0.6)
    .pan(rand),

  // GLITCH — slow crackle, like a vinyl surface under glass
  n("0")
    .scale("<bb2:major f2:major c3:minor eb3:major>")
    .s("sine")
    .fm(perlin.range(50, 200).slow(2))
    .fmh(perlin.range(0.5, 2))
    .fmdecay(0.001)
    .dec(0.003)
    .gain(perlin.range(0, 0.03))
    .hpf(3000)
    .fast(16)
    .pan(perlin.range(0, 1))
    .room(0.6),

  // SFX GLITCH — glitch kit fragments, rare and scattered
  s("glitch:2 ~ ~ glitch:5 ~ ~ ~ glitch:0")
    .gain(0)
    .sometimesBy(0.15, x => x.gain(perlin.range(0.03, 0.1)))
    .speed(perlin.range(0.5, 4))
    .hpf(1500)
    .room(0.8)
    .rsize(6)
    .delay(0.6)
    .delaytime(perlin.range(0.1, 0.4))
    .delayfeedback(0.5)
    .pan(rand),

  // SFX GLITCH — industrial micro-hits, like machines whispering
  s("industrial:0 ~ industrial:12 ~ ~ industrial:24 ~ ~")
    .gain(0)
    .sometimesBy(0.08, x => x.gain(0.05))
    .speed(perlin.range(1, 6))
    .begin(perlin.range(0, 0.5))
    .end(perlin.range(0.01, 0.15))
    .hpf(2000)
    .room(0.9)
    .rsize(8)
    .delay(0.7)
    .delaytime("<0.125 0.25 0.0625 0.333>")
    .delayfeedback(0.65)
    .pan(rand)
    .fast(2),

  // SFX GLITCH — speakspell robot voice ghosts
  s("~ ~ speakspell:3 ~ ~ ~ ~ speakspell:7")
    .gain(0)
    .sometimesBy(0.05, x => x.gain(0.04))
    .speed(perlin.range(0.3, 0.8))
    .lpf(perlin.range(500, 2000).slow(4))
    .room(0.99)
    .rsize(10)
    .delay(0.8)
    .delaytime(0.5)
    .delayfeedback(0.75)
    .pan(rand)
    .slow(2)
).punchcard()
.analyze(1)`;

  return currentCode;
}

export async function playMusic() {
  await ready;
  await rebuildPattern();
}

export async function rebuildPattern() {
  const code = buildCode();
  console.log('--- Evaluating pattern ---');
  console.log(code);
  try {
    await evaluate(code);
    console.log('--- Pattern started ---');
  } catch (e) {
    console.error('Strudel error:', e);
  }
}

export function stopMusic() {
  hush();
}
