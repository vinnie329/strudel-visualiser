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

  currentCode = `setcps(${(0.5 * p.speed).toFixed(3)})

stack(
  // Cascading melody — occasional double-hit and stutter
  n("<0 4 <2 3> 1>*3")
    .off(1/6, add(n(15)))
    .off(1/5, add(n(7)))
    .scale("d3:major")
    .s("sine")
    .dec(perlin.range(0.15, 0.5))
    .room(0.5)
    .jux(rev)
    .rarely(ply(2))
    .sometimesBy(0.1, x => x.crush(8)),

  // Sub bass — breathing filter and FM wobble
  n("<0 0 <2 3> 1>")
    .scale("d1:major")
    .s("sine")
    .dec(sine.range(0.3, 1.5).slow(8))
    .lpf(sine.range(40, 120).slow(12))
    .fm(2)
    .fmh(1)
    .fmdecay(sine.range(0.05, 0.3).slow(6))
    .gain(0.7)
    .every(7, hurry(2)),

  // Ghost melody — wider stereo, longer tail
  n("<0 4 <2 3> 1>*3")
    .off(1/4, add(n(12)))
    .scale("d5:major")
    .s("sine")
    .dec(0.1)
    .gain(perlin.range(0.08, 0.2))
    .delay(0.6)
    .delaytime("<0.333 0.25 0.333 0.5>")
    .delayfeedback(0.7)
    .room(0.9)
    .rsize(8)
    .pan(sine.range(0.1, 0.9).slow(5))
    .sometimesBy(0.08, x => x.speed(0.95)),

  // FM pluck arpeggios
  n("<4 2 <3 1> 0>*3")
    .off(1/3, add(n(5)))
    .scale("d4:major")
    .s("sine")
    .fm(6)
    .fmh("<3.01 5.01 2.01>")
    .fmdecay(perlin.range(0.02, 0.12))
    .dec(0.08)
    .gain(0.12)
    .lpf(perlin.range(800, 4000).slow(4))
    .every(5, rev)
    .delay(0.5)
    .delaytime(0.166)
    .delayfeedback(0.6)
    .room(0.7)
    .pan(perlin.range(0, 1).slow(3)),

  // Evolving pad drone, slow chord wash
  n("<[0,2,4] [0,3,4] [1,3,4] [0,2,3]>")
    .scale("d3:major")
    .s("sawtooth")
    .attack(1)
    .dec(3)
    .lpf(sine.range(300, 900).slow(16))
    .lpq(2)
    .gain(0.06)
    .room(0.95)
    .rsize(9)
    .pan(sine.range(0.3, 0.7).slow(10))
    .slow(4),

  // Cinematic drone — two detuned layers
  note("d1")
    .s("sawtooth")
    .attack(4)
    .dec(12)
    .lpf(sine.range(60, 200).slow(32))
    .lpq(3)
    .gain(0.04)
    .room(0.99)
    .rsize(10)
    .slow(16),

  note("d1")
    .add(note(0.08))
    .s("sawtooth")
    .attack(5)
    .dec(14)
    .lpf(sine.range(50, 180).slow(28))
    .lpq(2)
    .gain(0.035)
    .room(0.99)
    .rsize(10)
    .pan(sine.range(0.3, 0.7).slow(20))
    .slow(16),

  // High harmonic shimmer
  note("<d6 a5 f#6 e6>")
    .s("sine")
    .attack(3)
    .dec(8)
    .gain(sine.range(0, 0.02).slow(24))
    .room(0.99)
    .rsize(10)
    .delay(0.7)
    .delaytime(0.75)
    .delayfeedback(0.8)
    .lpf(sine.range(1000, 3000).slow(20))
    .pan(sine.range(0.2, 0.8).slow(14))
    .slow(8)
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
